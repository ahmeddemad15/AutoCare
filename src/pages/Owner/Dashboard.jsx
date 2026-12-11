import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/Authentication/useAuth";

/* Backend routes used here:
   GET/POST /vehicles, PATCH/DELETE /vehicles/:id   ({ odometerKm } or { oilChanged: true })
   GET/POST /reminders, PATCH /reminders/:id/complete, DELETE /reminders/:id
   GET /bookings/my
   GET /expenses/statistics   (optional card)
   All validation is done in JavaScript. No HTML validation attributes are used. */

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

// Only known resources and plain word / ObjectId segments may reach fetch,
// so user input can never change the host or climb out of the API path.
const RESOURCES = new Set([
  "centers",
  "reviews",
  "services",
  "vehicles",
  "bookings",
  "reminders",
  "expenses",
]);
const SEGMENT = /^(?:[a-z-]+|[a-f\d]{24})$/i;

function safeUrl(path) {
  const cut = path.indexOf("?");
  const route = cut === -1 ? path : path.slice(0, cut);
  const query = cut === -1 ? "" : path.slice(cut + 1);
  const parts = route.split("/").filter(Boolean);
  if (!RESOURCES.has(parts[0]) || !parts.every((p) => SEGMENT.test(p))) {
    throw new Error("Invalid request path.");
  }
  const search = new URLSearchParams(query).toString();
  const encoded = parts.map((p) => encodeURIComponent(p)).join("/");
  return `${API}/${encoded}${search ? `?${search}` : ""}`;
}

async function request(path, { method = "GET", token, body } = {}) {
  let res;
  try {
    res = await fetch(safeUrl(path), {
      method,
      headers: {
        ...(body && { "Content-Type": "application/json" }),
        Authorization: `Bearer ${token}`,
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not reach the server. Please try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(data.message || `Request failed (${res.status}).`);
  return data;
}

/* ---------- styles ---------- */
const HEAD = "font-['Tajawal','Cairo',sans-serif]";
const card = "rounded-[26px] border border-[#243c63] bg-[#142037]";
const input =
  "w-full bg-[#0F172A] border border-[#243c63] focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl px-3.5 py-2.5 text-sm font-semibold [color-scheme:dark]";
const errorText = "mt-1.5 text-xs font-bold text-red-400";
const ghostBtn =
  "cursor-pointer rounded-xl border border-[#243c63] bg-[#1e2f4d] px-4 py-2 text-sm font-bold text-[#94A3B8] transition hover:text-white disabled:cursor-not-allowed disabled:opacity-60";
const primaryBtn =
  "cursor-pointer rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#1D4ED8] px-5 py-2 text-sm font-extrabold text-white shadow-lg shadow-blue-700/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60";
const pill =
  "font-num shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold border";
const AMBER = "bg-amber-500/15 text-amber-300 border-amber-500/40";
const SKY = "bg-sky-400/15 text-[#38BDF8] border-sky-400/35";
const RED = "bg-red-500/15 text-red-300 border-red-500/40";

const REMINDER_TYPES = [
  ["oil_change", "Oil change"],
  ["tires", "Tires"],
  ["brakes", "Brakes"],
  ["battery", "Battery"],
  ["inspection", "Inspection"],
  ["other", "Other"],
];
const OIL_WARNING_PERCENT = 85;
const VISIBLE_REMINDERS = 5;

/* ---------- helpers ---------- */
const todayISO = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time
const fmtKm = (n) => Number(n).toLocaleString("en-US");
const money = (n) => `${Number(n || 0).toLocaleString("en-US")} EGP`;
const isNumber = (v) => String(v).trim() !== "" && Number.isFinite(Number(v));

// dates are stored at UTC midnight, so read them back in UTC
const toUTC = (iso) => new Date(`${String(iso).slice(0, 10)}T00:00:00Z`);
const daysFromToday = (iso) =>
  Math.round((toUTC(iso) - toUTC(todayISO())) / 864e5);
const SHORT_DATE = { month: "short", day: "numeric" };
const formatDate = (iso, opts = SHORT_DATE) =>
  toUTC(iso).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });

// "10:00 AM" -> 600, used to sort appointments of the same day
function slotMinutes(slot) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(String(slot ?? "").trim());
  if (!m) return 0;
  const pm = (m[3] || "").toUpperCase() === "PM";
  return ((Number(m[1]) % 12) + (pm ? 12 : 0)) * 60 + Number(m[2]);
}

function oilInfo(v) {
  const used = Number(v.oilKmUsed ?? 0);
  const remaining = Number(v.oilKmRemaining ?? 0);
  const percent = Math.min(
    100,
    Math.round((used / (used + remaining || 10000)) * 100),
  );
  return { remaining, percent, hot: percent >= OIL_WARNING_PERCENT };
}

function reminderBadge(days) {
  if (days < 0)
    return {
      text: `${-days} ${days === -1 ? "day" : "days"} overdue`,
      style: RED,
    };
  if (days === 0) return { text: "Due today", style: AMBER };
  return {
    text: `In ${days} ${days === 1 ? "day" : "days"}`,
    style: days <= 14 ? AMBER : SKY,
  };
}

/* =========================================================
   Shared modal + form pieces
   ========================================================= */
function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080d1a]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#243c63] bg-[#142037] p-6 text-[#F0F9FF] shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-black">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cursor-pointer text-lg font-bold text-[#94A3B8] hover:text-white"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, hint, error, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-[#94A3B8]">
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1 block text-[11px] text-[#94A3B8]">{hint}</span>
      )}
      {error && <span className={`${errorText} block`}>{error}</span>}
    </label>
  );
}

// form state + JS validation + submit, shared by both modals
function useForm(initial, validate, submit) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target?.value ?? e }));

  async function onSubmit(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await submit(form);
    } catch (err) {
      setErrors({ server: err.message });
      setSaving(false);
    }
  }
  return { form, set, errors, saving, onSubmit };
}

function FormActions({ saving, saveText, onClose, error }) {
  return (
    <>
      {error && <p className={errorText}>{error}</p>}
      <div className="flex justify-end gap-2.5 pt-2">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button type="submit" disabled={saving} className={primaryBtn}>
          {saving ? "Saving..." : saveText}
        </button>
      </div>
    </>
  );
}

/* =========================================================
   Add vehicle  ->  POST /vehicles
   ========================================================= */
function AddVehicleModal({ token, onClose, onCreated }) {
  const { form, set, errors, saving, onSubmit } = useForm(
    { name: "", year: "", plate: "", odometerKm: "" },
    (f) => {
      const e = {};
      const name = f.name.trim();
      const plate = f.plate.trim();
      const maxYear = new Date().getFullYear() + 1;
      if (!name) e.name = "Enter the make and model.";
      else if (!/[A-Za-z]/.test(name))
        e.name = "Write the name in English letters.";
      else if (name.length > 100) e.name = "Up to 100 characters.";
      const year = Number(f.year);
      if (!Number.isInteger(year) || year < 1980 || year > maxYear)
        e.year = `Enter a year between 1980 and ${maxYear}.`;
      if (!plate) e.plate = "Enter the plate number.";
      else if (plate.length > 20) e.plate = "Up to 20 characters.";
      if (!isNumber(f.odometerKm) || Number(f.odometerKm) < 0)
        e.odometerKm = "Enter the current odometer in km.";
      return e;
    },
    async (f) => {
      const { vehicle } = await request("/vehicles", {
        method: "POST",
        token,
        body: {
          name: f.name.trim(),
          year: Number(f.year),
          plate: f.plate.trim(),
          odometerKm: Number(f.odometerKm),
        },
      });
      onCreated(vehicle);
    },
  );

  return (
    <Modal title="🚘 Add a vehicle" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Make and model"
            hint="English letters only, up to 100 characters."
            error={errors.name}
          >
            <input
              value={form.name}
              onChange={set("name")}
              placeholder="Nissan Sunny"
              className={input}
            />
          </Field>
          <Field label="Year" error={errors.year}>
            <input
              value={form.year}
              onChange={set("year")}
              inputMode="numeric"
              placeholder="2022"
              className={input}
            />
          </Field>
          <Field
            label="Plate number"
            hint="One active car per plate on your account."
            error={errors.plate}
          >
            <input
              value={form.plate}
              onChange={set("plate")}
              placeholder="ABC 1234"
              className={input}
            />
          </Field>
          <Field
            label="Odometer (km)"
            hint="The oil counter starts from this reading."
            error={errors.odometerKm}
          >
            <input
              value={form.odometerKm}
              onChange={set("odometerKm")}
              inputMode="numeric"
              placeholder="45000"
              className={input}
            />
          </Field>
        </div>
        <FormActions
          saving={saving}
          saveText="Save vehicle"
          onClose={onClose}
          error={errors.server}
        />
      </form>
    </Modal>
  );
}

/* =========================================================
   Add reminder  ->  POST /reminders
   ========================================================= */
function AddReminderModal({ token, vehicles, onClose, onCreated }) {
  const { form, set, errors, saving, onSubmit } = useForm(
    {
      vehicleId: vehicles[0]?._id || "",
      title: "",
      type: "other",
      dueDate: "",
      notes: "",
    },
    (f) => {
      const e = {};
      const title = f.title.trim();
      if (!f.vehicleId) e.vehicleId = "Choose a vehicle.";
      if (!title) e.title = "Tell us what you need to remember.";
      else if (title.length > 100) e.title = "Up to 100 characters.";
      if (!f.dueDate) e.dueDate = "Pick a due date.";
      else if (f.dueDate < todayISO())
        e.dueDate = "Pick today or a later date.";
      if (f.notes.length > 500) e.notes = "Up to 500 characters.";
      return e;
    },
    async (f) => {
      const body = {
        vehicleId: f.vehicleId,
        title: f.title.trim(),
        type: f.type,
        dueDate: f.dueDate,
      };
      if (f.notes.trim()) body.notes = f.notes.trim();
      const { reminder } = await request("/reminders", {
        method: "POST",
        token,
        body,
      });
      onCreated(reminder);
    },
  );

  if (vehicles.length === 0) {
    return (
      <Modal title="🔔 Add a reminder" onClose={onClose}>
        <p className="mb-4 text-sm text-[#94A3B8]">
          Add a vehicle first, then you can set reminders for it.
        </p>
        <div className="flex justify-end">
          <button type="button" onClick={onClose} className={ghostBtn}>
            Close
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="🔔 Add a reminder" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Vehicle" error={errors.vehicleId}>
          <select
            value={form.vehicleId}
            onChange={set("vehicleId")}
            className={`${input} cursor-pointer`}
          >
            {vehicles.map((v) => (
              <option key={v._id} value={v._id}>
                {v.name} ({v.plate})
              </option>
            ))}
          </select>
        </Field>

        <Field label="What do you need to remember?" error={errors.title}>
          <input
            value={form.title}
            onChange={set("title")}
            placeholder="Brake check"
            className={input}
          />
        </Field>

        <div>
          <span className="mb-1.5 block text-xs font-bold text-[#94A3B8]">
            Type
          </span>
          <div className="flex flex-wrap gap-2">
            {REMINDER_TYPES.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={form.type === value}
                onClick={() => set("type")(value)}
                className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-extrabold transition ${
                  form.type === value
                    ? "border-[#7dd3fc] bg-gradient-to-r from-[#2879f5] to-[#29b6f6] text-white"
                    : "border-[#243c63] bg-[#0F172A]/60 text-[#94A3B8] hover:border-[#38BDF8] hover:text-[#F0F9FF]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <Field
          label="Due date"
          hint="Pick today or a later date."
          error={errors.dueDate}
        >
          <input
            type="date"
            value={form.dueDate}
            onChange={set("dueDate")}
            className={input}
          />
        </Field>

        <Field
          label={`Notes (optional) ${form.notes.length}/500`}
          error={errors.notes}
        >
          <textarea
            rows="3"
            value={form.notes}
            onChange={set("notes")}
            placeholder="Front pads feel worn"
            className={`${input} resize-none`}
          />
        </Field>

        <FormActions
          saving={saving}
          saveText="Save reminder"
          onClose={onClose}
          error={errors.server}
        />
      </form>
    </Modal>
  );
}

/* =========================================================
   One vehicle: oil bar, odometer update, mark oil changed, remove
   ========================================================= */
function VehicleRow({ vehicle, token, onUpdated, onRemoved }) {
  const [km, setKm] = useState(String(vehicle.odometerKm));
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const { remaining, percent, hot } = oilInfo(vehicle);

  async function run(kind, options, onOk) {
    setBusy(kind);
    setMessage("");
    try {
      onOk(await request(`/vehicles/${vehicle._id}`, { token, ...options }));
    } catch (e) {
      setMessage(e.message);
      setBusy("");
    }
  }

  const done = ({ vehicle: v }) => {
    setKm(String(v.odometerKm));
    onUpdated(v);
    setBusy("");
  };

  function updateOdometer() {
    if (!isNumber(km)) return setMessage("Enter the odometer in km.");
    // the backend only lets the odometer go up
    if (Number(km) < vehicle.odometerKm)
      return setMessage(
        `Odometer must be at least ${fmtKm(vehicle.odometerKm)} km.`,
      );
    void run(
      "odometer",
      { method: "PATCH", body: { odometerKm: Number(km) } },
      done,
    );
  }

  return (
    <div className="rounded-2xl border border-[#243c63] bg-[#0F172A]/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-baseline gap-2">
          <span aria-hidden="true" className="self-center text-[17px]">
            🚘
          </span>
          <span className={`${HEAD} text-xl font-extrabold`}>
            {vehicle.name}
          </span>
          <span className="text-[15px] text-[#94A3B8]">{vehicle.plate}</span>
        </div>
        <span className="font-num text-[15px] font-semibold text-[#94A3B8]">
          {fmtKm(vehicle.odometerKm)} km
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${vehicle.name} oil life used`}
        className="mb-4 mt-5 h-[9px] overflow-hidden rounded-full bg-[#2a4271]"
      >
        <i
          className={`block h-full rounded-full ${hot ? "bg-red-500" : "bg-gradient-to-r from-[#1D4ED8] to-[#38BDF8]"}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <p
        className={`text-[15px] font-bold ${hot ? "text-red-400" : "text-[#29b6f6]"}`}
      >
        {remaining === 0
          ? "⚠️ Oil change overdue"
          : `${hot ? "⚠️ " : ""}Oil change due in ${fmtKm(remaining)} km`}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <input
          value={km}
          onChange={(e) => setKm(e.target.value)}
          inputMode="numeric"
          aria-label={`${vehicle.name} odometer in km`}
          className={`${input} font-num !w-36`}
        />
        <button
          type="button"
          onClick={updateOdometer}
          disabled={busy !== ""}
          className={ghostBtn}
        >
          {busy === "odometer" ? "Saving..." : "Update odometer"}
        </button>
        <button
          type="button"
          onClick={() =>
            run("oil", { method: "PATCH", body: { oilChanged: true } }, done)
          }
          disabled={busy !== ""}
          className={ghostBtn}
        >
          {busy === "oil" ? "Saving..." : "Mark oil changed"}
        </button>

        {confirmRemove ? (
          <span className="ms-auto flex items-center gap-2 text-xs font-bold text-[#94A3B8]">
            <span>Remove this car?</span>
            <button
              type="button"
              onClick={() =>
                run("remove", { method: "DELETE" }, () =>
                  onRemoved(vehicle._id),
                )
              }
              disabled={busy !== ""}
              className="cursor-pointer rounded-lg border border-red-500/50 bg-red-500/15 px-3 py-1.5 text-red-300 hover:bg-red-500/25 disabled:opacity-60"
            >
              {busy === "remove" ? "Removing..." : "Yes, remove"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmRemove(false)}
              className="cursor-pointer rounded-lg border border-[#243c63] px-3 py-1.5 hover:text-white"
            >
              No
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmRemove(true)}
            className="ms-auto cursor-pointer text-xs font-bold text-[#94A3B8] hover:text-red-400"
          >
            Remove car
          </button>
        )}
      </div>

      {message && <p className={errorText}>{message}</p>}
    </div>
  );
}

/* =========================================================
   Page data
   ========================================================= */
async function loadCore(token) {
  const [v, r, b] = await Promise.all([
    request("/vehicles", { token }),
    request("/reminders?status=pending&limit=100", { token }),
    request("/bookings/my", { token }),
  ]);
  return {
    vehicles: v.vehicles || [],
    reminders: r.reminders || [],
    bookings: b.bookings || [],
  };
}

// optional card: stays hidden if the backend has no expense routes
async function loadSpent(token) {
  const s = await request("/expenses/statistics", { token });
  const month = new Date().toISOString().slice(0, 7);
  const thisMonth =
    (s.monthly || []).find((m) => m.month === month)?.total || 0;
  return { total: s.totalAmount || 0, thisMonth };
}

function useDashboardData(token) {
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [vehicles, setVehicles] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [spent, setSpent] = useState(null); // { total, thisMonth } or null

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function load() {
      try {
        const core = await loadCore(token);
        if (cancelled) return;
        setVehicles(core.vehicles);
        setReminders(core.reminders);
        setBookings(core.bookings);
        setStatus("ready");
      } catch (e) {
        if (!cancelled) {
          setLoadError(e.message);
          setStatus("error");
        }
        return;
      }

      try {
        const s = await loadSpent(token);
        if (!cancelled) setSpent(s);
      } catch {
        /* ignore */
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  const retry = () => {
    setStatus("loading");
    setLoadError("");
    setReloadKey((n) => n + 1);
  };

  return {
    status,
    loadError,
    retry,
    vehicles,
    setVehicles,
    reminders,
    setReminders,
    bookings,
    spent,
  };
}

function upcomingBookings(bookings) {
  const today = todayISO();
  return bookings
    .filter(
      (b) =>
        ["pending", "confirmed"].includes(b.status) &&
        String(b.appointmentDate).slice(0, 10) >= today,
    )
    .sort(
      (a, b) =>
        String(a.appointmentDate).localeCompare(String(b.appointmentDate)) ||
        slotMinutes(a.timeSlot) - slotMinutes(b.timeSlot),
    );
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function buildKpis({ vehicles, nextBooking, spent, oilDue, overdue }) {
  const attention = oilDue + overdue;

  const kpis = [
    {
      label: "Active garage",
      icon: "🚘",
      value: plural(vehicles.length, "car", "cars"),
      sub: vehicles.map((v) => v.name).join(", ") || "No cars yet",
    },
    {
      label: "Next appointment",
      icon: "📅",
      value: nextBooking
        ? `${formatDate(nextBooking.appointmentDate, { weekday: "short", month: "short", day: "numeric" })}, ${nextBooking.timeSlot}`
        : "None booked",
      sub: nextBooking
        ? nextBooking.center?.name || ""
        : "No upcoming appointments",
      small: true,
    },
  ];

  if (spent) {
    kpis.push({
      label: "Spent this month",
      icon: "🧾",
      value: money(spent.thisMonth),
      sub: `${money(spent.total)} in total`,
    });
  }

  kpis.push({
    label: "Needs attention",
    icon: "🔔",
    value: plural(attention, "item", "items"),
    sub: `${oilDue} oil change, ${overdue} overdue reminder`,
    accent: attention > 0,
  });

  return kpis;
}

/* =========================================================
   Page pieces
   ========================================================= */
function LoadingState() {
  return (
    <div
      className={`${card} py-16 text-center text-sm font-semibold text-[#94A3B8]`}
    >
      Loading your dashboard...
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-[26px] border border-red-500/40 bg-red-500/10 py-12 text-center text-red-300">
      <p className="text-lg font-bold">Could not load your dashboard</p>
      <p className="mt-1 text-sm">{message}</p>
      <button type="button" onClick={onRetry} className={`${ghostBtn} mt-5`}>
        Try again
      </button>
    </div>
  );
}

function KpiCards({ kpis }) {
  return (
    <section
      aria-label="Summary"
      className="mb-[35px] grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(230px,1fr))]"
    >
      {kpis.map((k) => (
        <div
          key={k.label}
          className="flex items-center gap-5 rounded-[22px] border border-[#243c63] bg-[#142037] px-6 py-7 transition duration-200 hover:-translate-y-0.5 hover:border-[#38BDF8]"
        >
          <div
            aria-hidden="true"
            className="grid h-[60px] w-[60px] flex-none place-items-center rounded-2xl border border-[rgba(56,189,248,0.25)] bg-[rgba(56,189,248,0.12)] text-[28px]"
          >
            {k.icon}
          </div>
          <div className="min-w-0">
            <small className="block text-sm font-bold text-[#94A3B8]">
              {k.label}
            </small>
            <b
              className={`${HEAD} mt-1 block font-black leading-tight ${k.small ? "text-xl" : "text-[26px]"} ${k.accent ? "text-[#FBBF24]" : "text-[#22D3EE]"}`}
            >
              {k.value}
            </b>
            <span className="mt-0.5 block truncate text-xs text-[#94A3B8]">
              {k.sub}
            </span>
          </div>
        </div>
      ))}
    </section>
  );
}

function VehiclesPanel({
  vehicles,
  token,
  onAdd,
  onBook,
  onUpdated,
  onRemoved,
}) {
  return (
    <section className={`${card} px-7 pb-7 pt-8`}>
      <div className="mb-6 flex items-center justify-between gap-3">
        <h2 className={`${HEAD} text-2xl font-extrabold tracking-tight`}>
          Your vehicles
        </h2>
        <button type="button" onClick={onBook} className={primaryBtn}>
          Book a service
        </button>
      </div>
      {vehicles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#35507f] p-8 text-center">
          <p className="text-sm text-[#94A3B8]">
            You have no vehicles yet. Add your first car to track its oil
            changes and book services.
          </p>
          <button
            type="button"
            onClick={onAdd}
            className={`${primaryBtn} mt-4`}
          >
            Add vehicle
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {vehicles.map((v) => (
            <VehicleRow
              key={v._id}
              vehicle={v}
              token={token}
              onUpdated={onUpdated}
              onRemoved={onRemoved}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function ReminderItem({ reminder, vehicleName, busy, onDone, onDelete }) {
  const days = daysFromToday(reminder.dueDate);
  const badge = reminderBadge(days);
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-extrabold">{reminder.title}</p>
        <p className="truncate text-xs text-[#94A3B8]">
          {vehicleName}, {days < 0 ? "was due" : "due"}{" "}
          {formatDate(reminder.dueDate)}
        </p>
      </div>
      <span className={`${pill} ${badge.style}`}>{badge.text}</span>
      <button
        type="button"
        onClick={onDone}
        disabled={busy}
        className={ghostBtn}
      >
        Done
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={busy}
        aria-label={`Delete reminder ${reminder.title}`}
        className="cursor-pointer text-sm font-bold text-[#94A3B8] hover:text-red-400 disabled:opacity-60"
      >
        ✕
      </button>
    </li>
  );
}

function RemindersPanel({ reminders, setReminders, vehicles, token, onAdd }) {
  const [showAll, setShowAll] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const shown = showAll ? reminders : reminders.slice(0, VISIBLE_REMINDERS);
  const vehicleName = (id) =>
    vehicles.find((v) => v._id === id)?.name || "Removed vehicle";

  async function act(id, path, method) {
    setBusyId(id);
    setError("");
    try {
      await request(`/reminders/${id}${path}`, { method, token });
      setReminders((l) => l.filter((r) => r._id !== id));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className={`${card} px-6 py-6`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className={`${HEAD} text-2xl font-extrabold tracking-tight`}>
          Reminders
        </h2>
        <button type="button" onClick={onAdd} className={ghostBtn}>
          Add reminder
        </button>
      </div>

      {reminders.length === 0 ? (
        <p className="text-sm text-[#94A3B8]">
          Nothing to remember right now. Add a reminder for oil, tires, brakes
          and more.
        </p>
      ) : (
        <ul className="divide-y divide-[#243c63]">
          {shown.map((r) => (
            <ReminderItem
              key={r._id}
              reminder={r}
              vehicleName={vehicleName(r.vehicle)}
              busy={busyId === r._id}
              onDone={() => act(r._id, "/complete", "PATCH")}
              onDelete={() => act(r._id, "", "DELETE")}
            />
          ))}
        </ul>
      )}

      {error && <p className={errorText}>{error}</p>}

      {reminders.length > VISIBLE_REMINDERS && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-3 cursor-pointer text-xs font-bold text-[#38BDF8] hover:underline"
        >
          {showAll ? "Show fewer" : `Show all ${reminders.length} reminders`}
        </button>
      )}
    </section>
  );
}

function bookingTitle(b) {
  const services =
    (b.services || []).map((s) => s.name).join(", ") || "Service visit";
  return b.vehicle?.name ? `${services}, ${b.vehicle.name}` : services;
}

function bookingWhen(b) {
  const day = formatDate(b.appointmentDate, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const center = b.center?.name ? `, ${b.center.name}` : "";
  const branch = b.branch?.name ? ` (${b.branch.name} branch)` : "";
  return `${day} at ${b.timeSlot}${center}${branch}`;
}

function NextBookingDetails({ booking }) {
  return (
    <>
      <p className="text-lg font-extrabold">{bookingTitle(booking)}</p>
      <p className="mt-1 text-sm text-[#94A3B8]">{bookingWhen(booking)}</p>
      {booking.referenceNumber && (
        <p className="font-num mt-1 text-xs text-[#94A3B8]">
          Ref {booking.referenceNumber}
        </p>
      )}
    </>
  );
}

function NextAppointmentPanel({ nextBooking, upcomingCount }) {
  return (
    <section className={`${card} px-6 py-6`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className={`${HEAD} text-2xl font-extrabold tracking-tight`}>
          Next appointment
        </h2>
        {nextBooking && (
          <span
            className={`${pill} uppercase tracking-wider ${nextBooking.status === "confirmed" ? SKY : AMBER}`}
          >
            {nextBooking.status}
          </span>
        )}
      </div>

      {nextBooking ? (
        <NextBookingDetails booking={nextBooking} />
      ) : (
        <p className="text-sm text-[#94A3B8]">
          You have no upcoming appointments.
        </p>
      )}

      <div className="mt-4">
        <Link
          to="/Owner/Appointment"
          className={`${ghostBtn} inline-block no-underline`}
        >
          All appointments
          {upcomingCount > 1 ? ` (${upcomingCount} upcoming)` : ""}
        </Link>
      </div>
    </section>
  );
}

/* =========================================================
   Page
   ========================================================= */
export default function Dashboard() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const data = useDashboardData(token);
  const { vehicles, setVehicles, reminders, setReminders } = data;
  const [modal, setModal] = useState(""); // "vehicle" | "reminder" | ""

  if (data.status === "loading") return <LoadingState />;
  if (data.status === "error") {
    return <ErrorState message={data.loadError} onRetry={data.retry} />;
  }

  const upcoming = upcomingBookings(data.bookings);
  const nextBooking = upcoming[0];
  const oilDue = vehicles.filter((v) => oilInfo(v).hot).length;
  const overdue = reminders.filter((r) => daysFromToday(r.dueDate) < 0).length;
  const kpis = buildKpis({
    vehicles,
    nextBooking,
    spent: data.spent,
    oilDue,
    overdue,
  });

  const closeModal = () => setModal("");
  const replaceVehicle = (u) =>
    setVehicles((l) => l.map((v) => (v._id === u._id ? u : v)));
  const removeVehicle = (id) =>
    setVehicles((l) => l.filter((v) => v._id !== id));
  const addVehicle = (v) => {
    setVehicles((l) => [v, ...l]);
    closeModal();
  };
  const addReminder = (r) => {
    setReminders((l) =>
      [...l, r].sort((a, b) =>
        String(a.dueDate).localeCompare(String(b.dueDate)),
      ),
    );
    closeModal();
  };

  return (
    <>
      <div className="mb-5 flex justify-end">
        <button
          type="button"
          onClick={() => setModal("vehicle")}
          className={ghostBtn}
        >
          Add vehicle
        </button>
      </div>

      <KpiCards kpis={kpis} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <VehiclesPanel
          vehicles={vehicles}
          token={token}
          onAdd={() => setModal("vehicle")}
          onBook={() => navigate("/Owner/Centers_and_Booking")}
          onUpdated={replaceVehicle}
          onRemoved={removeVehicle}
        />
        <div className="space-y-6">
          <RemindersPanel
            reminders={reminders}
            setReminders={setReminders}
            vehicles={vehicles}
            token={token}
            onAdd={() => setModal("reminder")}
          />
          <NextAppointmentPanel
            nextBooking={nextBooking}
            upcomingCount={upcoming.length}
          />
        </div>
      </div>

      {modal === "vehicle" && (
        <AddVehicleModal
          token={token}
          onClose={closeModal}
          onCreated={addVehicle}
        />
      )}
      {modal === "reminder" && (
        <AddReminderModal
          token={token}
          vehicles={vehicles}
          onClose={closeModal}
          onCreated={addReminder}
        />
      )}
    </>
  );
}
