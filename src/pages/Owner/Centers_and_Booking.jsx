import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/Authentication/useAuth";
import Car_Card from "./Car_Card";

/* =========================================================
   API layer (same request shape as authApi.js)
   Backend routes used on this page:
     GET   /centers?search=          list of approved centers
     GET   /centers/:id              center + its active branches
     GET   /reviews?center=:id       reviews of one center
     GET   /services/active          service catalogue (with prices)
     GET   /vehicles                 my cars
     POST  /vehicles                 add a car
     POST  /bookings                 create the booking
   ========================================================= */
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000/api";

async function request(path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not reach the server. Please try again.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      data.message || `Request failed (${response.status}).`,
    );
    error.status = response.status;
    throw error;
  }
  return data;
}

/* ---------- shared Tailwind class strings (same theme as before) ---------- */
const controlBase =
  "w-full rounded-2xl border border-[#243c63] bg-[#0F172A] px-5 text-[15px] font-semibold text-[#F0F9FF] outline-none transition [color-scheme:dark] placeholder:font-normal placeholder:text-[#94A3B8] hover:border-[#35507f] focus:border-[#38BDF8] focus:shadow-[0_0_0_3px_rgba(56,189,248,0.22),0_0_18px_rgba(56,189,248,0.25)]";
const filterControl = `${controlBase} h-[62px]`;
const filterSelect = `${filterControl} cb-select cursor-pointer appearance-none pe-12`;

const modalLabel = "block text-xs font-bold text-[#94A3B8] mb-1.5";
const modalControl =
  "w-full bg-[#0F172A] border border-[#243c63] focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl px-3.5 py-2.5 text-sm font-semibold [color-scheme:dark]";
const modalSelect = `${modalControl} cb-select cursor-pointer appearance-none pe-10`;
const panel = "rounded-2xl border border-[#243c63] bg-[#0F172A]/40 p-4 md:p-5";
const panelTitle = "mb-3 text-base font-extrabold text-[#F0F9FF]";
const errorText = "mt-1.5 text-xs font-bold text-red-400";

const sortOptions = [
  { value: "rating", label: "⭐ Top Rated" },
  { value: "reviews", label: "Most Reviewed" },
  { value: "newest", label: "Newest" },
  { value: "name", label: "Name (A-Z)" },
];

/* ---------- small helpers ---------- */
const ICONS = ["drop", "sparkle", "snowflake"];
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PHONE_PATTERN = /^01[0125]\d{8}$/; // same rule as the register form
const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

// The backend has no picture for a center, so the card art is picked from its id
function iconFor(id) {
  const sum = [...String(id)].reduce(
    (total, ch) => total + ch.charCodeAt(0),
    0,
  );
  return ICONS[sum % ICONS.length];
}

function summarizeReviews(reviews) {
  if (!reviews.length) return { rating: null, count: 0 };
  const total = reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0);
  return { rating: total / reviews.length, count: reviews.length };
}

const pad = (n) => String(n).padStart(2, "0");

function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// "09:00" -> 540 (minutes since midnight), or null when it can't be read
function parseHM(value) {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value ?? "").trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

// 540 -> "09:00 AM"
function formatMinutes(total) {
  const hours24 = Math.floor(total / 60);
  const minutes = total % 60;
  const suffix = hours24 >= 12 ? "PM" : "AM";
  return `${pad(hours24 % 12 || 12)}:${pad(minutes)} ${suffix}`;
}

function formatHour(value) {
  const minutes = parseHM(value);
  return minutes === null ? String(value ?? "") : formatMinutes(minutes);
}

// One slot every hour; the last slot starts one hour before closing
function buildSlots(open, close) {
  const start = parseHM(open);
  const end = parseHM(close);
  if (start === null || end === null) return [];
  const slots = [];
  for (let at = start; at + 60 <= end; at += 60) {
    slots.push({ label: formatMinutes(at), minutes: at });
  }
  return slots;
}

// The next 14 days, starting today
function buildDays() {
  const base = new Date();
  return Array.from({ length: 14 }, (_, index) => {
    const date = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate() + index,
    );
    return {
      iso: toISODate(date),
      dow: DAY_NAMES[date.getDay()],
      day: date.getDate(),
      isToday: index === 0,
    };
  });
}

function formatLongDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

const money = (n) => `${Number(n || 0).toLocaleString("en-US")} EGP`;

function Stars({ value, size = "text-base" }) {
  const filled = Math.round(value);
  return (
    <span
      className={`${size} tracking-tight text-yellow-400`}
      aria-hidden="true"
    >
      {"★".repeat(filled)}
      <span className="text-[#35507f]">{"★".repeat(5 - filled)}</span>
    </span>
  );
}

/* =========================================================
   Reviews of the selected center (GET /reviews?center=)
   ========================================================= */
function ReviewsPanel({ reviews }) {
  const [showAll, setShowAll] = useState(false);
  const { rating, count } = summarizeReviews(reviews);

  if (count === 0) {
    return (
      <section className={panel}>
        <h4 className={panelTitle}>What drivers say about this center</h4>
        <p className="text-sm text-[#94A3B8]">
          No reviews yet. Be the first to review after your visit.
        </p>
      </section>
    );
  }

  const distribution = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    total: reviews.filter((r) => Math.round(r.rating) === stars).length,
  }));
  const shown = showAll ? reviews : reviews.slice(0, 2);

  return (
    <section className={panel}>
      <h4 className={panelTitle}>What drivers say about this center</h4>

      <div className="mb-4 flex flex-wrap items-center gap-6">
        <div>
          <p className="font-num text-4xl font-black text-[#F0F9FF]">
            {rating.toFixed(1)}
          </p>
          <Stars value={rating} />
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            {count} {count === 1 ? "review" : "reviews"}
          </p>
        </div>

        <div className="min-w-[180px] flex-1 space-y-1">
          {distribution.map((row) => (
            <div
              key={row.stars}
              className="flex items-center gap-2 text-xs text-[#94A3B8]"
            >
              <span className="w-10 shrink-0">{row.stars} stars</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#243c63]">
                <div
                  className="h-full rounded-full bg-yellow-400"
                  style={{ width: `${(row.total / count) * 100}%` }}
                />
              </div>
              <span className="font-num w-6 shrink-0 text-right">
                {row.total}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div
        className={`grid gap-3 sm:grid-cols-2 ${showAll ? "max-h-72 overflow-y-auto pe-1" : ""}`}
      >
        {shown.map((review) => (
          <div
            key={review._id}
            className="rounded-xl border border-[#243c63] bg-[#142037] p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#F0F9FF]">
                {review.user?.name || "Driver"}
              </span>
              <Stars value={review.rating} size="text-sm" />
            </div>
            {review.comment && (
              <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                {review.comment}
              </p>
            )}
          </div>
        ))}
      </div>

      {count > 2 && (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="mt-3 cursor-pointer rounded-xl border border-[#243c63] bg-[#1e2f4d] px-4 py-2 text-xs font-bold text-[#94A3B8] hover:text-white"
        >
          {showAll ? "Show fewer" : `See all ${count} reviews`}
        </button>
      )}
    </section>
  );
}

/* =========================================================
   Booking modal
   ========================================================= */
function BookingModal({
  center,
  reviews,
  initialVehicleId,
  onClose,
  onBooked,
}) {
  const { token, user } = useAuth();

  // data from the backend
  const [data, setData] = useState(null); // { branches, services, vehicles }
  const [loadError, setLoadError] = useState("");

  // form
  const [branchId, setBranchId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [serviceIds, setServiceIds] = useState([]);
  const [problem, setProblem] = useState("");
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("");
  const [phone, setPhone] = useState(user?.phone || "");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  // "add a new vehicle" mini form
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [newVehicle, setNewVehicle] = useState({
    name: "",
    year: "",
    plate: "",
    odometerKm: "",
  });
  const [vehicleErrors, setVehicleErrors] = useState({});
  const [vehicleServerError, setVehicleServerError] = useState("");
  const [savingVehicle, setSavingVehicle] = useState(false);

  // load branches, services and vehicles once
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [centerData, servicesData, vehiclesData] = await Promise.all([
          request(`/centers/${encodeURIComponent(center.id)}`, { token }),
          request("/services/active?limit=100", { token }),
          request("/vehicles", { token }),
        ]);
        if (cancelled) return;

        const branches = (centerData.branches || []).filter(
          (b) => b.active !== false,
        );
        const services = servicesData.services || [];
        const vehicles = vehiclesData.vehicles || [];

        setData({ branches, services, vehicles });
        if (branches.length === 1) setBranchId(branches[0]._id);

        const wanted = vehicles.find((v) => v._id === initialVehicleId);
        const firstVehicle = wanted || vehicles[0];
        if (firstVehicle) setVehicleId(firstVehicle._id);
        if (vehicles.length === 0) setAddingVehicle(true);
      } catch (error) {
        if (!cancelled) setLoadError(error.message);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [center.id, token, initialVehicleId]);

  // Escape closes the window
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const branches = data?.branches || [];
  const services = data?.services || [];
  const vehicles = data?.vehicles || [];

  const branch = branches.find((b) => b._id === branchId) || null;
  const vehicle = vehicles.find((v) => v._id === vehicleId) || null;
  const chosenServices = services.filter((s) => serviceIds.includes(s._id));
  const total = chosenServices.reduce(
    (sum, s) => sum + (Number(s.price) || 0),
    0,
  );

  const days = buildDays();
  const openDays = branch?.days || [];
  const slots = branch ? buildSlots(branch.open, branch.close) : [];
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todayIso = toISODate(now);

  function isSlotPast(item) {
    return date === todayIso && item.minutes <= nowMinutes;
  }

  /* ---------- handlers ---------- */
  function chooseBranch(id) {
    setBranchId(id);
    setDate("");
    setSlot("");
  }

  function chooseDate(iso) {
    setDate(iso);
    setSlot("");
  }

  function toggleService(id) {
    setServiceIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );
  }

  function changeNewVehicle(field, value) {
    setNewVehicle((current) => ({ ...current, [field]: value }));
  }

  // same rules the backend vehicle model uses
  function validateVehicle() {
    const errors = {};
    const name = newVehicle.name.trim();
    const year = Number(newVehicle.year);
    const maxYear = new Date().getFullYear() + 1;

    if (!name) errors.name = "Enter the make and model.";
    else if (!/[A-Za-z]/.test(name))
      errors.name = "Write the name in English letters.";
    else if (name.length > 100) errors.name = "Up to 100 characters.";

    if (!Number.isInteger(year) || year < 1980 || year > maxYear) {
      errors.year = `Enter a year between 1980 and ${maxYear}.`;
    }
    if (!newVehicle.plate.trim()) errors.plate = "Enter the plate number.";
    else if (newVehicle.plate.trim().length > 20)
      errors.plate = "Up to 20 characters.";

    const km = Number(newVehicle.odometerKm);
    if (newVehicle.odometerKm === "" || !Number.isFinite(km) || km < 0) {
      errors.odometerKm = "Enter the current odometer in km.";
    }
    return errors;
  }

  async function saveVehicle() {
    const errors = validateVehicle();
    setVehicleErrors(errors);
    setVehicleServerError("");
    if (Object.keys(errors).length > 0) return;

    setSavingVehicle(true);
    try {
      const { vehicle: created } = await request("/vehicles", {
        method: "POST",
        token,
        body: {
          name: newVehicle.name.trim(),
          year: Number(newVehicle.year),
          plate: newVehicle.plate.trim(),
          odometerKm: Number(newVehicle.odometerKm),
        },
      });
      setData((current) => ({
        ...current,
        vehicles: [created, ...current.vehicles],
      }));
      setVehicleId(created._id);
      setAddingVehicle(false);
      setNewVehicle({ name: "", year: "", plate: "", odometerKm: "" });
    } catch (error) {
      setVehicleServerError(error.message);
    } finally {
      setSavingVehicle(false);
    }
  }

  function validateBooking() {
    const errors = {};
    if (!branchId) errors.branch = "Choose a branch.";
    if (!vehicleId) errors.vehicle = "Choose or add a vehicle.";
    if (serviceIds.length === 0) errors.services = "Pick at least one service.";
    if (!date) errors.date = "Pick a day.";
    if (!slot) errors.slot = "Pick a time.";
    if (!PHONE_PATTERN.test(phone.trim())) {
      errors.phone = "Enter a valid Egyptian mobile number, like 01012345678.";
    }
    return errors;
  }

  const errors = submitted ? validateBooking() : {};

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    setServerError("");
    if (Object.keys(validateBooking()).length > 0) return;

    // the ids come from the backend, but double-check before sending them back
    const ids = [center.id, branchId, vehicleId, ...serviceIds];
    if (!ids.every((id) => OBJECT_ID_PATTERN.test(id))) {
      setServerError(
        "Something is wrong with the selected options. Reload and try again.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const { booking } = await request("/bookings", {
        method: "POST",
        token,
        body: {
          center: center.id,
          branch: branchId,
          vehicle: vehicleId,
          services: serviceIds,
          appointmentDate: date,
          timeSlot: slot,
          contactPhone: phone.trim(),
          problemDescription: problem.trim(),
          estimatedTotal: total,
        },
      });
      onBooked(booking, center);
    } catch (error) {
      setServerError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  /* ---------- render ---------- */
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#080d1a]/80 p-3 backdrop-blur-sm md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Book an appointment"
    >
      <div className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-[#243c63] bg-[#142037] p-5 text-[#F0F9FF] shadow-2xl md:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h3 className="text-xl font-black">📅 Book a service appointment</h3>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-[#243c63] bg-[#1e2f4d] px-4 py-2 text-sm font-bold text-[#94A3B8] hover:text-white"
          >
            Close
          </button>
        </div>

        {loadError && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
            {loadError}
          </div>
        )}

        {!data && !loadError && (
          <p className="py-16 text-center text-sm font-semibold text-[#94A3B8]">
            Loading branches, services and your vehicles...
          </p>
        )}

        {data && (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]"
          >
            {/* ---------------- left column ---------------- */}
            <div className="space-y-5">
              {/* center + branch */}
              <section className={panel}>
                <h4 className={panelTitle}>Center and branch</h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={modalLabel}>Service center</label>
                    <div className={`${modalControl} opacity-90`}>
                      {center.name}
                    </div>
                  </div>
                  <div>
                    <label className={modalLabel} htmlFor="bk-branch">
                      Branch
                    </label>
                    <select
                      id="bk-branch"
                      value={branchId}
                      onChange={(e) => chooseBranch(e.target.value)}
                      className={modalSelect}
                      disabled={branches.length === 0}
                    >
                      <option value="">Select a branch</option>
                      {branches.map((b) => (
                        <option key={b._id} value={b._id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                    {errors.branch && (
                      <p className={errorText}>{errors.branch}</p>
                    )}
                  </div>
                </div>

                {branches.length === 0 && (
                  <p className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-300">
                    This center has no active branch right now, so it can’t take
                    bookings yet.
                  </p>
                )}

                {branch && (
                  <div className="mt-3 rounded-xl border border-sky-400/25 bg-sky-400/10 p-3 text-xs leading-relaxed text-sky-200">
                    <p>
                      🕒 <strong>{formatHour(branch.open)}</strong> to{" "}
                      <strong>{formatHour(branch.close)}</strong>
                      <span className="text-sky-300/80">
                        {" "}
                        · {(branch.days || []).join(", ") || "No open days"}
                      </span>
                    </p>
                    <p className="mt-1">
                      📍 {branch.address}
                      {branch.phone ? ` · Phone ${branch.phone}` : ""}
                      {branch.manager ? ` · Manager: ${branch.manager}` : ""}
                    </p>
                  </div>
                )}
              </section>

              {/* reviews */}
              <ReviewsPanel reviews={reviews} />

              {/* vehicle */}
              <section className={panel}>
                <h4 className={panelTitle}>Vehicle</h4>

                {vehicles.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-3">
                    {vehicles.map((v) => {
                      const active = v._id === vehicleId;
                      return (
                        <button
                          key={v._id}
                          type="button"
                          onClick={() => setVehicleId(v._id)}
                          aria-pressed={active}
                          className={`cursor-pointer rounded-xl border p-3 text-start transition ${
                            active
                              ? "border-[#7dd3fc] bg-gradient-to-br from-[#2879f5] to-[#29b6f6] text-white"
                              : "border-[#243c63] bg-[#142037] text-[#F0F9FF] hover:border-[#38BDF8]"
                          }`}
                        >
                          <span className="block text-sm font-extrabold">
                            {v.name}
                          </span>
                          <span className="font-num block text-xs opacity-80">
                            {v.plate} ·{" "}
                            {Number(v.odometerKm).toLocaleString("en-US")} km
                          </span>
                        </button>
                      );
                    })}
                    {!addingVehicle && (
                      <button
                        type="button"
                        onClick={() => setAddingVehicle(true)}
                        className="cursor-pointer rounded-xl border border-dashed border-[#35507f] p-3 text-start text-[#38BDF8] hover:border-[#38BDF8]"
                      >
                        <span className="block text-sm font-extrabold">
                          + Add new vehicle
                        </span>
                        <span className="block text-xs text-[#94A3B8]">
                          Takes 20 seconds
                        </span>
                      </button>
                    )}
                  </div>
                )}
                {errors.vehicle && (
                  <p className={errorText}>{errors.vehicle}</p>
                )}

                {addingVehicle && (
                  <div className="mt-3 space-y-3 rounded-xl border border-dashed border-[#35507f] p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className={modalLabel}>Make and model</label>
                        <input
                          value={newVehicle.name}
                          onChange={(e) =>
                            changeNewVehicle("name", e.target.value)
                          }
                          maxLength={100}
                          placeholder="Nissan Sunny"
                          className={modalControl}
                        />
                        <p className="mt-1 text-[11px] text-[#94A3B8]">
                          English letters only, up to 100 characters.
                        </p>
                        {vehicleErrors.name && (
                          <p className={errorText}>{vehicleErrors.name}</p>
                        )}
                      </div>
                      <div>
                        <label className={modalLabel}>Year</label>
                        <input
                          type="number"
                          value={newVehicle.year}
                          onChange={(e) =>
                            changeNewVehicle("year", e.target.value)
                          }
                          placeholder="2022"
                          className={modalControl}
                        />
                        {vehicleErrors.year && (
                          <p className={errorText}>{vehicleErrors.year}</p>
                        )}
                      </div>
                      <div>
                        <label className={modalLabel}>Plate number</label>
                        <input
                          value={newVehicle.plate}
                          onChange={(e) =>
                            changeNewVehicle("plate", e.target.value)
                          }
                          maxLength={20}
                          placeholder="ABC 1234"
                          className={modalControl}
                        />
                        <p className="mt-1 text-[11px] text-[#94A3B8]">
                          One active car per plate on your account.
                        </p>
                        {vehicleErrors.plate && (
                          <p className={errorText}>{vehicleErrors.plate}</p>
                        )}
                      </div>
                      <div>
                        <label className={modalLabel}>Odometer (km)</label>
                        <input
                          type="number"
                          min="0"
                          value={newVehicle.odometerKm}
                          onChange={(e) =>
                            changeNewVehicle("odometerKm", e.target.value)
                          }
                          placeholder="45000"
                          className={modalControl}
                        />
                        {vehicleErrors.odometerKm && (
                          <p className={errorText}>
                            {vehicleErrors.odometerKm}
                          </p>
                        )}
                      </div>
                    </div>

                    {vehicleServerError && (
                      <p className={errorText}>{vehicleServerError}</p>
                    )}

                    <div className="flex justify-end gap-2.5">
                      {vehicles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingVehicle(false);
                            setVehicleErrors({});
                            setVehicleServerError("");
                          }}
                          className="cursor-pointer rounded-xl border border-[#243c63] bg-[#1e2f4d] px-4 py-2 text-sm font-bold text-[#94A3B8] hover:text-white"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={saveVehicle}
                        disabled={savingVehicle}
                        className="cursor-pointer rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#1D4ED8] px-5 py-2 text-sm font-extrabold text-white shadow-lg shadow-blue-700/30 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {savingVehicle ? "Saving..." : "Save vehicle"}
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* services */}
              <section className={panel}>
                <h4 className={panelTitle}>Services needed</h4>
                <p className="mb-3 text-xs text-[#94A3B8]">
                  Pick one or more. The price shown is an estimate.
                </p>

                {services.length === 0 ? (
                  <p className="text-sm text-[#94A3B8]">
                    No services are available right now.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {services.map((s) => {
                      const active = serviceIds.includes(s._id);
                      return (
                        <button
                          key={s._id}
                          type="button"
                          onClick={() => toggleService(s._id)}
                          aria-pressed={active}
                          className={`flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border px-4 py-3 text-start transition ${
                            active
                              ? "border-[#7dd3fc] bg-gradient-to-r from-[#2879f5] to-[#29b6f6] text-white"
                              : "border-[#243c63] bg-[#142037] hover:border-[#38BDF8]"
                          }`}
                        >
                          <span>
                            <span className="block text-sm font-extrabold">
                              {s.name}
                            </span>
                            <span
                              className={`block text-xs ${active ? "text-white/80" : "text-[#94A3B8]"}`}
                            >
                              <span className="capitalize">{s.category}</span>
                              {s.description ? `. ${s.description}` : ""}
                            </span>
                          </span>
                          <span className="font-num shrink-0 text-sm font-black">
                            {money(s.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {errors.services && (
                  <p className={errorText}>{errors.services}</p>
                )}

                <div className="mt-4">
                  <div className="flex items-center justify-between">
                    <label className={modalLabel} htmlFor="bk-problem">
                      Describe the problem (optional)
                    </label>
                    <span className="font-num text-[11px] text-[#94A3B8]">
                      {problem.length}/200
                    </span>
                  </div>
                  <textarea
                    id="bk-problem"
                    rows="3"
                    maxLength={200}
                    value={problem}
                    onChange={(e) => setProblem(e.target.value)}
                    placeholder="Anything we should know about your car?"
                    className={`${modalControl} resize-y`}
                  />
                </div>
              </section>

              {/* date + time */}
              <section className={panel}>
                <h4 className={panelTitle}>Date and time</h4>
                {!branch ? (
                  <p className="text-sm text-[#94A3B8]">
                    Choose a branch first.
                  </p>
                ) : (
                  <>
                    <p className="mb-3 text-xs text-[#94A3B8]">
                      Open days come from the branch schedule.
                    </p>
                    <div className="flex gap-2 overflow-x-auto pb-2">
                      {days.map((d) => {
                        const closed = !openDays.includes(d.dow);
                        const active = date === d.iso;
                        return (
                          <button
                            key={d.iso}
                            type="button"
                            disabled={closed}
                            onClick={() => chooseDate(d.iso)}
                            aria-pressed={active}
                            className={`font-num flex w-[68px] shrink-0 cursor-pointer flex-col items-center rounded-xl border px-2 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                              active
                                ? "border-[#7dd3fc] bg-gradient-to-b from-[#38BDF8] to-[#1D4ED8] text-white"
                                : "border-[#243c63] bg-[#142037] text-[#F0F9FF] enabled:hover:border-[#38BDF8]"
                            }`}
                          >
                            <span>{d.isToday ? "Today" : d.dow}</span>
                            <span className="text-lg font-black">{d.day}</span>
                            {closed && (
                              <span className="text-[10px] font-semibold">
                                Closed
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {errors.date && <p className={errorText}>{errors.date}</p>}

                    {date && (
                      <>
                        {slots.length === 0 ? (
                          <p className="mt-3 text-sm text-amber-300">
                            This branch has no bookable hours.
                          </p>
                        ) : (
                          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            {slots.map((item) => {
                              const past = isSlotPast(item);
                              const active = slot === item.label;
                              return (
                                <button
                                  key={item.label}
                                  type="button"
                                  disabled={past}
                                  onClick={() => setSlot(item.label)}
                                  aria-pressed={active}
                                  className={`font-num cursor-pointer rounded-xl border px-3 py-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                    active
                                      ? "border-[#7dd3fc] bg-gradient-to-b from-[#38BDF8] to-[#1D4ED8] text-white"
                                      : "border-[#243c63] bg-[#142037] text-[#F0F9FF] enabled:hover:border-[#38BDF8]"
                                  }`}
                                >
                                  {item.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        {errors.slot && (
                          <p className={errorText}>{errors.slot}</p>
                        )}
                        <p className="mt-3 text-[11px] text-[#94A3B8]">
                          Last slot starts at{" "}
                          {slots.length ? slots[slots.length - 1].label : "-"};
                          the branch closes at {formatHour(branch.close)}. If
                          the branch is full on this day, you’ll be told when
                          you confirm.
                        </p>
                      </>
                    )}
                  </>
                )}
              </section>

              {/* contact */}
              <section className={panel}>
                <h4 className={panelTitle}>Contact</h4>
                <label className={modalLabel} htmlFor="bk-phone">
                  Mobile number
                </label>
                <input
                  id="bk-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01012345678"
                  className={modalControl}
                />
                {errors.phone && <p className={errorText}>{errors.phone}</p>}
              </section>
            </div>

            {/* ---------------- summary column ---------------- */}
            <aside className="lg:sticky lg:top-0 lg:self-start">
              <div className="cb-summary space-y-3 rounded-2xl border border-[#38BDF8]/60 p-5">
                <h4 className="text-base font-extrabold">Booking summary</h4>

                <div>
                  <p className="text-sm font-bold leading-snug">
                    {center.name}
                  </p>
                  <p className="text-xs text-[#94A3B8]">
                    {branch ? `${branch.name} branch` : "No branch selected"}
                  </p>
                </div>

                <div className="border-t border-[#243c63] pt-3 text-xs">
                  <p className="text-[#94A3B8]">Vehicle</p>
                  <p className="font-bold">
                    {vehicle
                      ? `${vehicle.name} (${vehicle.plate})`
                      : "Not selected"}
                  </p>
                </div>

                <div className="text-xs">
                  <p className="text-[#94A3B8]">When</p>
                  <p className="font-bold">
                    {date && slot
                      ? `${formatLongDate(date)} at ${slot}`
                      : "Not selected"}
                  </p>
                </div>

                <div className="space-y-1 border-t border-[#243c63] pt-3 text-xs">
                  {chosenServices.length === 0 ? (
                    <p className="text-[#94A3B8]">No services selected</p>
                  ) : (
                    chosenServices.map((s) => (
                      <div key={s._id} className="flex justify-between gap-3">
                        <span>{s.name}</span>
                        <span className="font-num font-bold">
                          {money(s.price)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex items-baseline justify-between border-t border-[#243c63] pt-3">
                  <span className="text-xs font-bold text-[#94A3B8]">
                    Estimated total
                  </span>
                  <span className="font-num text-xl font-black text-[#22D3EE]">
                    {money(total)}
                  </span>
                </div>

                {serverError && (
                  <p className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs font-bold text-red-300">
                    {serverError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || branches.length === 0}
                  className="w-full cursor-pointer rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#1D4ED8] px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-blue-700/30 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? "Sending..." : "Confirm booking"}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full cursor-pointer rounded-xl border border-[#243c63] bg-[#1e2f4d] px-5 py-3 text-sm font-bold text-[#94A3B8] hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </aside>
          </form>
        )}
      </div>
    </div>
  );
}

/* =========================================================
   Page
   ========================================================= */
const Centers_Booking = () => {
  const { token } = useAuth();
  const location = useLocation();
  // The dashboard can send { vehicleId } so that car is already selected
  const initialVehicleId = location.state?.vehicleId || "";

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortBy] = useState("rating");
  const [selectedCenter, setSelectedCenter] = useState(null);
  const [banner, setBanner] = useState(null); // { text, ref }

  // result.key is the search it belongs to, so we know when a new search is loading
  const [result, setResult] = useState({
    key: null,
    centers: [],
    reviews: {},
    error: "",
  });
  const loading = result.key !== debouncedSearch;

  // wait a little after typing before asking the server
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function load() {
      try {
        const query = debouncedSearch
          ? `?search=${encodeURIComponent(debouncedSearch)}`
          : "";
        const { centers = [] } = await request(`/centers${query}`, { token });

        // ratings are not on the center, so read them from each center's reviews
        const lists = await Promise.all(
          centers.map((c) =>
            request(`/reviews?center=${encodeURIComponent(c._id)}`)
              .then((list) => (Array.isArray(list) ? list : []))
              .catch(() => []),
          ),
        );
        if (cancelled) return;

        const reviews = {};
        centers.forEach((c, index) => {
          reviews[c._id] = lists[index];
        });
        setResult({ key: debouncedSearch, centers, reviews, error: "" });
      } catch (error) {
        if (!cancelled) {
          setResult({
            key: debouncedSearch,
            centers: [],
            reviews: {},
            error: error.message,
          });
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, token]);

  // build the cards
  const items = result.centers.map((c) => {
    const { rating, count } = summarizeReviews(result.reviews[c._id] || []);
    return {
      id: c._id,
      name: c.name,
      address: c.address || "",
      description: c.description || "",
      hours: c.hours || "",
      phone: c.phone || "",
      createdAt: c.createdAt,
      rating,
      reviewsCount: count,
      icon: iconFor(c._id),
    };
  });

  const visibleCenters = [...items].sort((a, b) => {
    if (sortBy === "name") return a.name.localeCompare(b.name);
    if (sortBy === "reviews") return b.reviewsCount - a.reviewsCount;
    if (sortBy === "newest")
      return new Date(b.createdAt) - new Date(a.createdAt);
    return (b.rating ?? -1) - (a.rating ?? -1);
  });

  /* ---------- handlers ---------- */
  const handleBooked = (booking, center) => {
    setSelectedCenter(null);
    setBanner({
      text:
        booking.status === "confirmed"
          ? `Booking confirmed at ${center.name}.`
          : `Booking request sent to ${center.name}. The center will confirm your slot shortly.`,
      ref: booking.referenceNumber,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="cb-root min-h-screen bg-[#0F172A] text-[#F0F9FF] py-10 px-4 md:px-8">
      <div className="max-w-6xl mx-auto">
        {/* ---------- success banner ---------- */}
        {banner && (
          <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-[#22D3EE]/40 bg-[#22D3EE]/10 px-5 py-3.5 text-sm font-bold text-[#22D3EE]">
            <span>
              ✅ {banner.text}{" "}
              {banner.ref && (
                <span className="font-num">Ref {banner.ref}.</span>
              )}{" "}
              <Link
                to="/Owner/Appointment"
                className="underline hover:text-white"
              >
                View my appointments
              </Link>
            </span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss"
              className="text-lg font-bold text-[#94A3B8] hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* ---------- filter bar ---------- */}
        <div className="mb-8 grid gap-4 rounded-3xl border border-[#243c63] bg-[#142037] p-4 md:grid-cols-2 md:p-5">
          <label className="relative block">
            <span className="pointer-events-none absolute start-5 top-1/2 -translate-y-1/2 text-base">
              🔍
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by center name or address..."
              className={`${filterControl} ps-12`}
            />
          </label>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort by"
            className={filterSelect}
          >
            {sortOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        {/* ---------- cards ---------- */}
        {loading ? (
          <div className="rounded-3xl border border-[#243c63] bg-[#142037] py-16 text-center text-sm font-semibold text-[#94A3B8]">
            Loading service centers...
          </div>
        ) : result.error ? (
          <div className="rounded-3xl border border-red-500/40 bg-red-500/10 py-12 text-center text-red-300">
            <p className="text-lg font-bold">Could not load the centers</p>
            <p className="mt-1 text-sm">{result.error}</p>
          </div>
        ) : visibleCenters.length === 0 ? (
          <div className="rounded-3xl border border-[#243c63] bg-[#142037] py-16 text-center text-[#94A3B8]">
            <p className="text-lg font-bold text-[#F0F9FF]">No centers found</p>
            <p className="mt-1 text-sm">Try a different search.</p>
          </div>
        ) : (
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {visibleCenters.map((center) => (
              <Car_Card
                key={center.id}
                item={center}
                onBook={setSelectedCenter}
              />
            ))}
          </div>
        )}

        {/* ---------- booking modal ---------- */}
        {selectedCenter && (
          <BookingModal
            center={selectedCenter}
            reviews={result.reviews[selectedCenter.id] || []}
            initialVehicleId={initialVehicleId}
            onClose={() => setSelectedCenter(null)}
            onBooked={handleBooked}
          />
        )}
      </div>
    </div>
  );
};

export default Centers_Booking;
