import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/Authentication/useAuth";
import { validatePhone } from "../../context/Authentication/authValidation";
import Car_Card from "./Car_Card";

/* Backend routes used (all need the bearer token):
   GET /centers                 approved centers
   GET /centers/:id             { center, branches } (active branches only)
   GET /reviews?center=:id      reviews of one center
   GET /services/active         service catalogue with prices
   GET /vehicles                my vehicles
   POST /bookings               create the booking
   All validation is JavaScript. No HTML validation attributes. */
const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

async function api(path, token, body) {
  let res;
  try {
    res = await fetch(API + path, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not reach the server. Please try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Request failed.");
  return data;
}

/* ---------- time helpers ---------- */
const toMin = (t) => {
  const [h, m] = String(t).split(":").map(Number);
  return h * 60 + (m || 0);
};
const pad = (n) => String(n).padStart(2, "0");
const fmt = (min) =>
  `${pad(Math.floor(min / 60) % 12 || 12)}:${pad(min % 60)} ${min >= 720 ? "PM" : "AM"}`;

// one slot per hour, the last one starts an hour before closing
function slotsOf(branch) {
  const slots = [];
  for (let t = toMin(branch.open); t + 60 <= toMin(branch.close); t += 60) {
    slots.push({ label: fmt(t), min: t });
  }
  return slots;
}

function openState(branch) {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const ok =
    branch.days.includes(DAYS[now.getDay()]) &&
    mins >= toMin(branch.open) &&
    mins < toMin(branch.close);
  return { ok, text: ok ? "Open now" : "Closed" };
}

// true when that day and time (minutes after midnight) is already behind us
const hasPassed = (date, min) =>
  new Date(`${date}T00:00`).getTime() + min * 60000 <= Date.now();

const toISO = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// today and the days after it
function nextDays(count) {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    return { iso: toISO(d), dow: DAYS[d.getDay()], num: d.getDate(), i };
  });
}

// "" when the day can be picked, otherwise the reason it can't
function dayStatus(d, branch, slots) {
  if (!branch.days.includes(d.dow)) return "Closed";
  const last = slots[slots.length - 1];
  return !last || hasPassed(d.iso, last.min) ? "Passed" : "";
}

/* ---------- booking validation ---------- */
function validate(f, branch, slots) {
  const e = {};
  const day = new Date(`${f.date}T00:00`);
  const slot = slots.find((s) => s.label === f.slot);

  if (!f.vehicle) e.vehicle = "Choose a vehicle.";
  if (f.services.length === 0) e.services = "Pick at least one service.";

  if (!f.date) e.date = "Pick a date.";
  else if (Number.isNaN(day.getTime())) e.date = "Enter a valid date.";
  else if (!branch.days.includes(DAYS[day.getDay()]))
    e.date = "The branch is closed on that day.";

  if (!f.slot) e.slot = "Pick a time.";
  else if (!e.date && slot && hasPassed(f.date, slot.min))
    e.slot = "That time has passed. Pick a later one.";

  const phone = validatePhone(f.phone);
  if (phone) e.phone = phone;
  if (f.problem.length > 200) e.problem = "Up to 200 characters.";
  return e;
}

/* ---------- small ui pieces ---------- */
const input =
  "w-full rounded-xl border border-[#243c63] bg-[#0F172A] px-3.5 py-2.5 text-sm font-semibold text-[#F0F9FF] outline-none [color-scheme:dark] focus:border-[#38BDF8]";
const choice = (on) =>
  `cursor-pointer rounded-xl border text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
    on
      ? "border-[#7dd3fc] bg-linear-to-r from-[#38BDF8] to-[#1D4ED8] text-white"
      : "border-[#243c63] bg-[#0F172A] text-[#F0F9FF] enabled:hover:border-[#38BDF8]"
  }`;

const fmtDate = (iso) =>
  new Date(`${iso}T00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

const Panel = ({ title, error, children }) => (
  <section className="rounded-2xl border border-[#243c63] bg-[#0F172A]/40 p-4">
    <h4 className="mb-3 text-base font-extrabold">{title}</h4>
    {children}
    {error && <p className="mt-2 text-xs font-bold text-red-400">{error}</p>}
  </section>
);

const Field = ({ label, error, children }) => (
  <div>
    <p className="mb-1.5 text-xs font-bold text-[#94A3B8]">{label}</p>
    {children}
    {error && <p className="mt-1 text-xs font-bold text-red-400">{error}</p>}
  </div>
);

/* =========================================================
   Booking form (modal; full screen on phones)
   ========================================================= */
function BookingModal({ card, vehicles, services, onClose, onBooked }) {
  const { token, user } = useAuth();
  const { center, branch } = card;

  const [f, setF] = useState({
    vehicle: vehicles[0]?._id || "",
    services: [],
    date: "",
    slot: "",
    phone: user?.phone || "",
    problem: "",
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  const [more, setMore] = useState(false);

  const set = (patch) => setF((c) => ({ ...c, ...patch }));
  const slots = slotsOf(branch);
  const chosen = services.filter((s) => f.services.includes(s._id));
  const total = chosen.reduce((sum, s) => sum + s.price, 0);
  const vehicle = vehicles.find((v) => v._id === f.vehicle);

  const toggle = (id) =>
    set({
      services: f.services.includes(id)
        ? f.services.filter((x) => x !== id)
        : [...f.services, id],
    });

  async function submit() {
    const found = validate(f, branch, slots);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    setServerError("");
    try {
      const { booking } = await api("/bookings", token, {
        center: center._id,
        branch: branch._id,
        vehicle: f.vehicle,
        services: f.services,
        appointmentDate: f.date,
        timeSlot: f.slot,
        contactPhone: f.phone.trim(),
        problemDescription: f.problem.trim(),
        estimatedTotal: total,
      });
      onBooked(booking, center);
    } catch (err) {
      setServerError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 sm:p-6">
      <div className="mx-auto min-h-full max-w-5xl bg-[#142037] p-4 sm:min-h-0 sm:rounded-2xl sm:border sm:border-[#243c63] sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-black">Book at {center.name}</h3>
            <p className="text-sm text-[#94A3B8]">
              {branch.name}, {branch.address}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cursor-pointer text-2xl text-[#94A3B8] hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* left: what and when */}
          <div className="space-y-5">
            <Panel title="Vehicle" error={errors.vehicle}>
              <div className="grid gap-3 sm:grid-cols-2">
                {vehicles.map((v) => (
                  <button
                    key={v._id}
                    type="button"
                    aria-pressed={f.vehicle === v._id}
                    onClick={() => set({ vehicle: v._id })}
                    className={`${choice(f.vehicle === v._id)} p-3 text-start`}
                  >
                    <span className="block font-extrabold">{v.name}</span>
                    <span className="block text-xs font-normal opacity-80">
                      {v.plate}, {Number(v.odometerKm).toLocaleString("en-US")}{" "}
                      km
                    </span>
                    <span className="block text-xs">
                      Oil change due in{" "}
                      {Number(v.oilKmRemaining ?? 0).toLocaleString("en-US")} km
                    </span>
                  </button>
                ))}
                <Link
                  to="/Owner/Dashboard"
                  className="rounded-xl border border-dashed border-[#35507f] p-3 text-[#38BDF8] hover:border-[#38BDF8]"
                >
                  <span className="block text-sm font-extrabold">
                    + Add new vehicle
                  </span>
                  <span className="block text-xs text-[#94A3B8]">
                    Go to the dashboard to add one
                  </span>
                </Link>
              </div>
            </Panel>

            <Panel title="Services" error={errors.services}>
              <div className="grid gap-2 sm:grid-cols-2">
                {services.map((s) => (
                  <button
                    key={s._id}
                    type="button"
                    aria-pressed={f.services.includes(s._id)}
                    onClick={() => toggle(s._id)}
                    className={`${choice(f.services.includes(s._id))} flex justify-between gap-3 px-4 py-3 text-start`}
                  >
                    <span>{s.name}</span>
                    <span className="shrink-0">{s.price} EGP</span>
                  </button>
                ))}
              </div>
              {services.length === 0 && (
                <p className="text-sm text-[#94A3B8]">
                  No services are available right now.
                </p>
              )}
            </Panel>

            <Panel title="Date and time" error={errors.date || errors.slot}>
              <p className="mb-2 text-xs text-[#94A3B8]">
                Open days come from the branch schedule.
              </p>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                {nextDays(more ? 14 : 7).map((d) => {
                  const status = dayStatus(d, branch, slots);
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      disabled={status !== ""}
                      aria-pressed={f.date === d.iso}
                      onClick={() => set({ date: d.iso, slot: "" })}
                      className={`${choice(f.date === d.iso)} flex flex-col items-center px-1 py-2 text-xs`}
                    >
                      <span>{d.i === 0 ? "Today" : d.dow}</span>
                      <span className="text-lg font-black">{d.num}</span>
                      <span className="h-3.5 text-[10px] font-semibold">
                        {status}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setMore(!more)}
                className="mt-2 cursor-pointer rounded-full border border-[#243c63] px-4 py-1 text-xs font-bold text-[#94A3B8] hover:text-white"
              >
                {more ? "Less" : "More"}
              </button>

              {f.date && (
                <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {slots.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      disabled={hasPassed(f.date, s.min)}
                      aria-pressed={f.slot === s.label}
                      onClick={() => set({ slot: s.label })}
                      className={`${choice(f.slot === s.label)} px-1 py-2.5`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          {/* right: contact details and summary, stays in view on desktop */}
          <aside className="space-y-4 lg:sticky lg:top-0 lg:self-start">
            <Panel title="Your details">
              <div className="space-y-3">
                <Field label="Mobile number" error={errors.phone}>
                  <input
                    value={f.phone}
                    onChange={(e) => set({ phone: e.target.value })}
                    inputMode="tel"
                    placeholder="01012345678"
                    className={input}
                  />
                </Field>
                <Field
                  label={`Problem, optional (${f.problem.length}/200)`}
                  error={errors.problem}
                >
                  <textarea
                    rows="3"
                    value={f.problem}
                    onChange={(e) => set({ problem: e.target.value })}
                    className={`${input} resize-y`}
                  />
                </Field>
              </div>
            </Panel>

            <Panel title="Summary">
              <div className="space-y-2 text-sm">
                <p>
                  <span className="text-[#94A3B8]">Vehicle: </span>
                  {vehicle
                    ? `${vehicle.name} (${vehicle.plate})`
                    : "Not selected"}
                </p>
                <p>
                  <span className="text-[#94A3B8]">When: </span>
                  {f.date && f.slot
                    ? `${fmtDate(f.date)}, ${f.slot}`
                    : "Not selected"}
                </p>
                <div className="border-t border-[#243c63] pt-2">
                  {chosen.length === 0 && (
                    <p className="text-[#94A3B8]">No services selected</p>
                  )}
                  {chosen.map((s) => (
                    <p key={s._id} className="flex justify-between gap-3">
                      <span>{s.name}</span>
                      <span>{s.price} EGP</span>
                    </p>
                  ))}
                </div>
                <p className="flex items-baseline justify-between border-t border-[#243c63] pt-2">
                  <span className="text-xs text-[#94A3B8]">
                    Estimated total
                  </span>
                  <span className="text-xl font-black text-[#22D3EE]">
                    {total} EGP
                  </span>
                </p>
              </div>

              {serverError && (
                <p className="mt-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm font-bold text-red-300">
                  {serverError}
                </p>
              )}
              <button
                type="button"
                onClick={submit}
                disabled={saving}
                className={`${choice(true)} mt-3 w-full px-6 py-3`}
              >
                {saving ? "Sending..." : "Confirm booking"}
              </button>
            </Panel>
          </aside>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   Page: loads the data, lists the cards, opens the booking form
   ========================================================= */
const Centers_and_Booking = () => {
  const { token } = useAuth();
  const [data, setData] = useState({ cards: [], services: [], vehicles: [] });
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [selected, setSelected] = useState(null);
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    (async () => {
      try {
        const [v, s, c] = await Promise.all([
          api("/vehicles", token),
          api("/services/active?limit=100", token),
          api("/centers", token),
        ]);

        // one card per active branch of every center
        const groups = await Promise.all(
          c.centers.map(async (center) => {
            const id = encodeURIComponent(center._id);
            const [detail, reviews] = await Promise.all([
              api(`/centers/${id}`, token),
              api(`/reviews?center=${id}`, token).catch(() => []),
            ]);
            const count = reviews.length;
            const sum = reviews.reduce((n, r) => n + r.rating, 0);
            return detail.branches.map((branch) => ({
              center,
              branch,
              open: openState(branch),
              schedule: `${branch.days.length === 7 ? "Daily" : branch.days.join(", ")}, ${fmt(toMin(branch.open))} to ${fmt(toMin(branch.close))}`,
              rating: count ? sum / count : null,
              count,
            }));
          }),
        );

        if (!cancelled) {
          setData({
            cards: groups.flat(),
            services: s.services,
            vehicles: v.vehicles,
          });
          setStatus("ready");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
          setStatus("error");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const { cards, services, vehicles } = data;
  const fromPrice = services.length
    ? Math.min(...services.map((s) => s.price))
    : 0;
  const text = search.trim().toLowerCase();
  const shown = cards.filter(
    (c) =>
      `${c.center.name} ${c.branch.name} ${c.branch.address}`
        .toLowerCase()
        .includes(text) &&
      (!openOnly || c.open.ok),
  );

  function handleBooked(booking, center) {
    setSelected(null);
    setBanner(
      `${booking.status === "confirmed" ? "Booking confirmed" : "Booking request sent"} at ${center.name}. Ref ${booking.referenceNumber}.`,
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="cb-root text-[#F0F9FF]">
      {banner && (
        <div className="mb-5 flex items-start justify-between gap-3 rounded-2xl border border-[#22D3EE]/40 bg-[#22D3EE]/10 p-4 text-sm font-bold text-[#22D3EE]">
          <span>
            {banner}{" "}
            <Link to="/Owner/Appointment" className="underline">
              View my appointments
            </Link>
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss"
            className="cursor-pointer text-[#94A3B8] hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      <h2 className="text-2xl font-black sm:text-3xl">
        Find and book a service center
      </h2>
      <p className="mb-5 mt-1 text-[#94A3B8]">
        Pick a branch that is open when you are free, then send your request.
      </p>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by center, branch or address"
          className={input}
        />
        <button
          type="button"
          aria-pressed={openOnly}
          onClick={() => setOpenOnly(!openOnly)}
          className={`${choice(openOnly)} shrink-0 px-5 py-2.5`}
        >
          Open now
        </button>
      </div>

      {status === "loading" && (
        <p className="py-12 text-center text-[#94A3B8]">
          Loading service centers...
        </p>
      )}
      {status === "error" && (
        <p className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-center text-red-300">
          Could not load the centers. {error}
        </p>
      )}
      {status === "ready" && shown.length === 0 && (
        <p className="py-12 text-center text-[#94A3B8]">No branches found.</p>
      )}

      <div className="space-y-4">
        {shown.map((c) => (
          <Car_Card
            key={c.branch._id}
            card={{ ...c, fromPrice }}
            onBook={setSelected}
          />
        ))}
      </div>

      {selected && (
        <BookingModal
          key={selected.branch._id}
          card={selected}
          vehicles={vehicles}
          services={services}
          onClose={() => setSelected(null)}
          onBooked={handleBooked}
        />
      )}
    </div>
  );
};

export default Centers_and_Booking;
