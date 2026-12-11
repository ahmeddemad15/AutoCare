import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/Authentication/useAuth";

/* =========================================================
   API layer (same request shape as authApi.js)
   Backend routes used on this page:
     GET    /vehicles                       my cars (with oilKmUsed / oilKmRemaining)
     POST   /vehicles                       add a car
     PATCH  /vehicles/:id                   { odometerKm } or { oilChanged: true }
     DELETE /vehicles/:id                   remove a car (soft delete)
     GET    /reminders?status=pending       my open reminders
     POST   /reminders                      add a reminder
     PATCH  /reminders/:id/complete         mark a reminder done
     DELETE /reminders/:id                  delete a reminder
     GET    /bookings/my                    my bookings (for "next appointment")
     GET    /expenses/statistics            OPTIONAL: only shown when the backend
                                            has the expense routes mounted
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

/* ---------- theme strings (same as the rest of the Owner pages) ---------- */
const HEAD = "font-['Tajawal','Cairo',sans-serif]";
const card = "rounded-[26px] border border-[#243c63] bg-[#142037]";
const modalLabel = "block text-xs font-bold text-[#94A3B8] mb-1.5";
const modalControl =
  "w-full bg-[#0F172A] border border-[#243c63] focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl px-3.5 py-2.5 text-sm font-semibold [color-scheme:dark]";
const modalSelect = `${modalControl} cb-select cursor-pointer appearance-none pe-10`;
const errorText = "mt-1.5 text-xs font-bold text-red-400";
const ghostBtn =
  "cursor-pointer rounded-xl border border-[#243c63] bg-[#1e2f4d] px-4 py-2 text-sm font-bold text-[#94A3B8] transition hover:text-white disabled:cursor-not-allowed disabled:opacity-60";
const primaryBtn =
  "cursor-pointer rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#1D4ED8] px-5 py-2 text-sm font-extrabold text-white shadow-lg shadow-blue-700/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60";

const REMINDER_TYPES = [
  { value: "oil_change", label: "Oil change" },
  { value: "tires", label: "Tires" },
  { value: "brakes", label: "Brakes" },
  { value: "battery", label: "Battery" },
  { value: "inspection", label: "Inspection" },
  { value: "other", label: "Other" },
];

const OIL_WARNING_PERCENT = 85;
const VISIBLE_REMINDERS = 5;

/* ---------- small helpers ---------- */
const pad = (n) => String(n).padStart(2, "0");

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// whole days from today to a date ("2026-12-20" or a full ISO string)
function daysFromToday(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((Date.UTC(y, m - 1, d) - today) / 86400000);
}

// dates are stored at UTC midnight, so they are read back in UTC
function formatDate(iso, options = { month: "short", day: "numeric" }) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    ...options,
    timeZone: "UTC",
  });
}

// "10:00 AM" -> 600, used to sort appointments of the same day
function slotMinutes(slot) {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(
    String(slot ?? "").trim(),
  );
  if (!match) return 0;
  let hours = Number(match[1]) % 12;
  if ((match[3] || "").toUpperCase() === "PM") hours += 12;
  return hours * 60 + Number(match[2]);
}

function oilInfo(vehicle) {
  const used = Number(vehicle.oilKmUsed ?? 0);
  const remaining = Number(vehicle.oilKmRemaining ?? 0);
  const interval = used + remaining || 10000;
  const percent = Math.min(100, Math.round((used / interval) * 100));
  return { remaining, percent, hot: percent >= OIL_WARNING_PERCENT };
}

function reminderBadge(days) {
  if (days < 0) {
    return {
      text: `${-days} ${days === -1 ? "day" : "days"} overdue`,
      style: "bg-red-500/15 text-red-300 border border-red-500/40",
    };
  }
  if (days === 0) {
    return {
      text: "Due today",
      style: "bg-amber-500/15 text-amber-300 border border-amber-500/40",
    };
  }
  return {
    text: `In ${days} ${days === 1 ? "day" : "days"}`,
    style:
      days <= 14
        ? "bg-amber-500/15 text-amber-300 border border-amber-500/40"
        : "bg-sky-400/15 text-[#38BDF8] border border-sky-400/35",
  };
}

const money = (n) => `${Number(n || 0).toLocaleString("en-US")} EGP`;

/* =========================================================
   Generic modal
   ========================================================= */
function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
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

/* =========================================================
   Add vehicle  ->  POST /vehicles
   ========================================================= */
function AddVehicleModal({ token, onClose, onCreated }) {
  const [form, setForm] = useState({
    name: "",
    year: "",
    plate: "",
    odometerKm: "",
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  const change = (field, value) => setForm((c) => ({ ...c, [field]: value }));

  // same rules the backend vehicle model uses
  function validate() {
    const found = {};
    const name = form.name.trim();
    const year = Number(form.year);
    const maxYear = new Date().getFullYear() + 1;

    if (!name) found.name = "Enter the make and model.";
    else if (!/[A-Za-z]/.test(name))
      found.name = "Write the name in English letters.";
    else if (name.length > 100) found.name = "Up to 100 characters.";

    if (!Number.isInteger(year) || year < 1980 || year > maxYear) {
      found.year = `Enter a year between 1980 and ${maxYear}.`;
    }
    if (!form.plate.trim()) found.plate = "Enter the plate number.";
    else if (form.plate.trim().length > 20)
      found.plate = "Up to 20 characters.";

    const km = Number(form.odometerKm);
    if (form.odometerKm === "" || !Number.isFinite(km) || km < 0) {
      found.odometerKm = "Enter the current odometer in km.";
    }
    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setServerError("");
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const { vehicle } = await request("/vehicles", {
        method: "POST",
        token,
        body: {
          name: form.name.trim(),
          year: Number(form.year),
          plate: form.plate.trim(),
          odometerKm: Number(form.odometerKm),
        },
      });
      onCreated(vehicle);
    } catch (error) {
      setServerError(error.message);
      setSaving(false);
    }
  }

  return (
    <Modal title="🚘 Add a vehicle" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={modalLabel} htmlFor="veh-name">
              Make and model
            </label>
            <input
              id="veh-name"
              value={form.name}
              onChange={(e) => change("name", e.target.value)}
              maxLength={100}
              placeholder="Nissan Sunny"
              className={modalControl}
            />
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              English letters only, up to 100 characters.
            </p>
            {errors.name && <p className={errorText}>{errors.name}</p>}
          </div>
          <div>
            <label className={modalLabel} htmlFor="veh-year">
              Year
            </label>
            <input
              id="veh-year"
              type="number"
              value={form.year}
              onChange={(e) => change("year", e.target.value)}
              placeholder="2022"
              className={modalControl}
            />
            {errors.year && <p className={errorText}>{errors.year}</p>}
          </div>
          <div>
            <label className={modalLabel} htmlFor="veh-plate">
              Plate number
            </label>
            <input
              id="veh-plate"
              value={form.plate}
              onChange={(e) => change("plate", e.target.value)}
              maxLength={20}
              placeholder="ABC 1234"
              className={modalControl}
            />
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              One active car per plate on your account.
            </p>
            {errors.plate && <p className={errorText}>{errors.plate}</p>}
          </div>
          <div>
            <label className={modalLabel} htmlFor="veh-km">
              Odometer (km)
            </label>
            <input
              id="veh-km"
              type="number"
              min="0"
              value={form.odometerKm}
              onChange={(e) => change("odometerKm", e.target.value)}
              placeholder="45000"
              className={modalControl}
            />
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              The oil counter starts from this reading.
            </p>
            {errors.odometerKm && (
              <p className={errorText}>{errors.odometerKm}</p>
            )}
          </div>
        </div>

        {serverError && <p className={errorText}>{serverError}</p>}

        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className={ghostBtn}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={primaryBtn}>
            {saving ? "Saving..." : "Save vehicle"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* =========================================================
   Add reminder  ->  POST /reminders
   ========================================================= */
function AddReminderModal({ token, vehicles, onClose, onCreated }) {
  const [form, setForm] = useState({
    vehicleId: vehicles[0]?._id || "",
    title: "",
    type: "other",
    dueDate: "",
    notes: "",
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  const change = (field, value) => setForm((c) => ({ ...c, [field]: value }));

  function validate() {
    const found = {};
    if (!form.vehicleId) found.vehicleId = "Choose a vehicle.";
    const title = form.title.trim();
    if (!title) found.title = "Tell us what you need to remember.";
    else if (title.length > 100) found.title = "Up to 100 characters.";
    if (!form.dueDate) found.dueDate = "Pick a due date.";
    else if (form.dueDate < todayISO())
      found.dueDate = "Pick today or a later date.";
    if (form.notes.length > 500) found.notes = "Up to 500 characters.";
    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setServerError("");
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const body = {
        vehicleId: form.vehicleId,
        title: form.title.trim(),
        type: form.type,
        dueDate: form.dueDate,
      };
      if (form.notes.trim()) body.notes = form.notes.trim();

      const { reminder } = await request("/reminders", {
        method: "POST",
        token,
        body,
      });
      onCreated(reminder);
    } catch (error) {
      setServerError(error.message);
      setSaving(false);
    }
  }

  return (
    <Modal title="🔔 Add a reminder" onClose={onClose}>
      {vehicles.length === 0 ? (
        <div className="space-y-4">
          <p className="text-sm text-[#94A3B8]">
            Add a vehicle first, then you can set reminders for it.
          </p>
          <div className="flex justify-end">
            <button type="button" onClick={onClose} className={ghostBtn}>
              Close
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className={modalLabel} htmlFor="rem-vehicle">
              Vehicle
            </label>
            <select
              id="rem-vehicle"
              value={form.vehicleId}
              onChange={(e) => change("vehicleId", e.target.value)}
              className={modalSelect}
            >
              {vehicles.map((v) => (
                <option key={v._id} value={v._id}>
                  {v.name} ({v.plate})
                </option>
              ))}
            </select>
            {errors.vehicleId && (
              <p className={errorText}>{errors.vehicleId}</p>
            )}
          </div>

          <div>
            <label className={modalLabel} htmlFor="rem-title">
              What do you need to remember?
            </label>
            <input
              id="rem-title"
              value={form.title}
              onChange={(e) => change("title", e.target.value)}
              maxLength={100}
              placeholder="Brake check"
              className={modalControl}
            />
            {errors.title && <p className={errorText}>{errors.title}</p>}
          </div>

          <div>
            <span className={modalLabel}>Type</span>
            <div className="flex flex-wrap gap-2">
              {REMINDER_TYPES.map((t) => {
                const active = form.type === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => change("type", t.value)}
                    className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-extrabold transition ${
                      active
                        ? "border-[#7dd3fc] bg-gradient-to-r from-[#2879f5] to-[#29b6f6] text-white"
                        : "border-[#243c63] bg-[#0F172A]/60 text-[#94A3B8] hover:border-[#38BDF8] hover:text-[#F0F9FF]"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className={modalLabel} htmlFor="rem-date">
              Due date
            </label>
            <input
              id="rem-date"
              type="date"
              min={todayISO()}
              value={form.dueDate}
              onChange={(e) => change("dueDate", e.target.value)}
              className={modalControl}
            />
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              Pick today or a later date.
            </p>
            {errors.dueDate && <p className={errorText}>{errors.dueDate}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className={modalLabel} htmlFor="rem-notes">
                Notes (optional)
              </label>
              <span className="font-num text-[11px] text-[#94A3B8]">
                {form.notes.length}/500
              </span>
            </div>
            <textarea
              id="rem-notes"
              rows="3"
              maxLength={500}
              value={form.notes}
              onChange={(e) => change("notes", e.target.value)}
              placeholder="Front pads feel worn"
              className={`${modalControl} resize-none`}
            />
            {errors.notes && <p className={errorText}>{errors.notes}</p>}
          </div>

          {serverError && <p className={errorText}>{serverError}</p>}

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={onClose} className={ghostBtn}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={primaryBtn}>
              {saving ? "Saving..." : "Save reminder"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

/* =========================================================
   One vehicle in "Your vehicles"
   ========================================================= */
function VehicleRow({ vehicle, token, onUpdated, onRemoved, onBookOil }) {
  const [km, setKm] = useState(String(vehicle.odometerKm));
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);

  const { remaining, percent, hot } = oilInfo(vehicle);

  async function patch(kind, body) {
    setBusy(kind);
    setMessage("");
    try {
      const { vehicle: updated } = await request(`/vehicles/${vehicle._id}`, {
        method: "PATCH",
        token,
        body,
      });
      setKm(String(updated.odometerKm));
      onUpdated(updated);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy("");
    }
  }

  function updateOdometer() {
    const value = Number(km);
    if (km === "" || !Number.isFinite(value)) {
      setMessage("Enter the odometer in km.");
      return;
    }
    // the backend only lets the odometer go up
    if (value < vehicle.odometerKm) {
      setMessage(
        `Odometer must be at least ${Number(vehicle.odometerKm).toLocaleString("en-US")} km.`,
      );
      return;
    }
    patch("odometer", { odometerKm: value });
  }

  async function removeVehicle() {
    setBusy("remove");
    setMessage("");
    try {
      await request(`/vehicles/${vehicle._id}`, { method: "DELETE", token });
      onRemoved(vehicle._id);
    } catch (error) {
      setMessage(error.message);
      setBusy("");
    }
  }

  return (
    <div className="rounded-2xl border border-[#243c63] bg-[#0F172A]/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-baseline gap-2">
          <span aria-hidden="true" className="mr-0.5 self-center text-[17px]">
            🚘
          </span>
          <span className={`${HEAD} text-xl font-extrabold`}>
            {vehicle.name}
          </span>
          <span className="text-[15px] text-[#94A3B8]">{vehicle.plate}</span>
        </div>
        <span className="font-num text-[15px] font-semibold text-[#94A3B8]">
          {Number(vehicle.odometerKm).toLocaleString("en-US")} km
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
          className={`block h-full rounded-full ${
            hot ? "bg-red-500" : "bg-gradient-to-r from-[#1D4ED8] to-[#38BDF8]"
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          className={`text-[15px] font-bold ${hot ? "text-red-400" : "text-[#29b6f6]"}`}
        >
          {remaining === 0
            ? "⚠️ Oil change overdue"
            : hot
              ? `⚠️ Oil change due in ${remaining.toLocaleString("en-US")} km`
              : `Oil change due in ${remaining.toLocaleString("en-US")} km`}
        </span>
        <button
          type="button"
          onClick={() => onBookOil(vehicle._id)}
          className={hot ? primaryBtn : ghostBtn}
        >
          {hot ? "Book oil change" : "Book a service"}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <input
          type="number"
          min={vehicle.odometerKm}
          value={km}
          onChange={(e) => setKm(e.target.value)}
          aria-label={`${vehicle.name} odometer in km`}
          className={`${modalControl} font-num !w-36`}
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
          onClick={() => patch("oil", { oilChanged: true })}
          disabled={busy !== ""}
          className={ghostBtn}
        >
          {busy === "oil" ? "Saving..." : "Mark oil changed"}
        </button>

        {confirmRemove ? (
          <span className="ms-auto flex items-center gap-2 text-xs font-bold text-[#94A3B8]">
            Remove this car?
            <button
              type="button"
              onClick={removeVehicle}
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
   Page
   ========================================================= */
export default function Dashboard() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [vehicles, setVehicles] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [spent, setSpent] = useState(null); // { total, thisMonth } or null

  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [showAddReminder, setShowAddReminder] = useState(false);
  const [showAllReminders, setShowAllReminders] = useState(false);
  const [reminderBusy, setReminderBusy] = useState("");
  const [reminderError, setReminderError] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function load() {
      try {
        const [vehicleData, reminderData, bookingData] = await Promise.all([
          request("/vehicles", { token }),
          request("/reminders?status=pending&limit=100", { token }),
          request("/bookings/my", { token }),
        ]);
        if (cancelled) return;
        setVehicles(vehicleData.vehicles || []);
        setReminders(reminderData.reminders || []);
        setBookings(bookingData.bookings || []);
        setStatus("ready");
      } catch (error) {
        if (cancelled) return;
        setLoadError(error.message);
        setStatus("error");
        return;
      }

      // Optional card: only appears when the backend serves the expense routes
      try {
        const stats = await request("/expenses/statistics", { token });
        if (cancelled) return;
        const monthKey = new Date().toISOString().slice(0, 7);
        const thisMonth =
          (stats.monthly || []).find((m) => m.month === monthKey)?.total || 0;
        setSpent({ total: stats.totalAmount || 0, thisMonth });
      } catch {
        /* expenses are not available, so the card stays hidden */
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  /* ---------- derived data ---------- */
  const vehicleName = (id) =>
    vehicles.find((v) => v._id === id)?.name || "Removed vehicle";

  const nextBooking = bookings
    .filter(
      (b) =>
        ["pending", "confirmed"].includes(b.status) &&
        String(b.appointmentDate).slice(0, 10) >= todayISO(),
    )
    .sort(
      (a, b) =>
        String(a.appointmentDate).localeCompare(String(b.appointmentDate)) ||
        slotMinutes(a.timeSlot) - slotMinutes(b.timeSlot),
    )[0];

  const upcomingCount = bookings.filter(
    (b) =>
      ["pending", "confirmed"].includes(b.status) &&
      String(b.appointmentDate).slice(0, 10) >= todayISO(),
  ).length;

  const oilDue = vehicles.filter((v) => oilInfo(v).hot).length;
  const overdue = reminders.filter((r) => daysFromToday(r.dueDate) < 0).length;
  const attention = oilDue + overdue;

  const shownReminders = showAllReminders
    ? reminders
    : reminders.slice(0, VISIBLE_REMINDERS);

  /* ---------- handlers ---------- */
  const goBook = (vehicleId) =>
    navigate("/Owner/Centers_and_Booking", {
      state: vehicleId ? { vehicleId } : undefined,
    });

  const replaceVehicle = (updated) =>
    setVehicles((list) =>
      list.map((v) => (v._id === updated._id ? updated : v)),
    );

  const removeVehicle = (id) =>
    setVehicles((list) => list.filter((v) => v._id !== id));

  async function completeReminder(id) {
    setReminderBusy(id);
    setReminderError("");
    try {
      await request(`/reminders/${id}/complete`, { method: "PATCH", token });
      setReminders((list) => list.filter((r) => r._id !== id));
    } catch (error) {
      setReminderError(error.message);
    } finally {
      setReminderBusy("");
    }
  }

  async function deleteReminder(id) {
    setReminderBusy(id);
    setReminderError("");
    try {
      await request(`/reminders/${id}`, { method: "DELETE", token });
      setReminders((list) => list.filter((r) => r._id !== id));
    } catch (error) {
      setReminderError(error.message);
    } finally {
      setReminderBusy("");
    }
  }

  const addReminder = (reminder) => {
    setReminders((list) =>
      [...list, reminder].sort((a, b) =>
        String(a.dueDate).localeCompare(String(b.dueDate)),
      ),
    );
    setShowAddReminder(false);
  };

  const addVehicle = (vehicle) => {
    setVehicles((list) => [vehicle, ...list]);
    setShowAddVehicle(false);
  };

  const retry = () => {
    setStatus("loading");
    setLoadError("");
    setReloadKey((n) => n + 1);
  };

  /* ---------- render ---------- */
  if (status === "loading") {
    return (
      <div
        className={`${card} py-16 text-center text-sm font-semibold text-[#94A3B8]`}
      >
        Loading your dashboard...
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="rounded-[26px] border border-red-500/40 bg-red-500/10 py-12 text-center text-red-300">
        <p className="text-lg font-bold">Could not load your dashboard</p>
        <p className="mt-1 text-sm">{loadError}</p>
        <button type="button" onClick={retry} className={`${ghostBtn} mt-5`}>
          Try again
        </button>
      </div>
    );
  }

  const kpis = [
    {
      label: "Active garage",
      icon: "🚘",
      value: `${vehicles.length} ${vehicles.length === 1 ? "car" : "cars"}`,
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
        : "Book a service to get started",
      small: true,
    },
    ...(spent
      ? [
          {
            label: "Spent this month",
            icon: "🧾",
            value: money(spent.thisMonth),
            sub: `${money(spent.total)} in total`,
          },
        ]
      : []),
    {
      label: "Needs attention",
      icon: "🔔",
      value: `${attention} ${attention === 1 ? "item" : "items"}`,
      sub: `${oilDue} oil change, ${overdue} overdue reminder`,
      accent: attention > 0,
    },
  ];

  return (
    <>
      {/* toolbar */}
      <div className="mb-5 flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => setShowAddVehicle(true)}
          className={ghostBtn}
        >
          Add vehicle
        </button>
        <button type="button" onClick={() => goBook()} className={primaryBtn}>
          Book a service
        </button>
      </div>

      {/* KPI cards */}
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
                className={`${HEAD} mt-1 block font-black leading-tight ${
                  k.small ? "text-xl" : "text-[26px]"
                } ${k.accent ? "text-[#FBBF24]" : "text-[#22D3EE]"}`}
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

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* Vehicles */}
        <section className={`${card} px-7 pb-7 pt-8`}>
          <h2 className={`${HEAD} mb-6 text-2xl font-extrabold tracking-tight`}>
            Your vehicles
          </h2>

          {vehicles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#35507f] p-8 text-center">
              <p className="text-sm text-[#94A3B8]">
                You have no vehicles yet. Add your first car to track its oil
                changes and book services.
              </p>
              <button
                type="button"
                onClick={() => setShowAddVehicle(true)}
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
                  onUpdated={replaceVehicle}
                  onRemoved={removeVehicle}
                  onBookOil={goBook}
                />
              ))}
            </div>
          )}
        </section>

        <div className="space-y-6">
          {/* Reminders */}
          <section className={`${card} px-6 py-6`}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className={`${HEAD} text-2xl font-extrabold tracking-tight`}>
                Reminders
              </h2>
              <button
                type="button"
                onClick={() => setShowAddReminder(true)}
                className={ghostBtn}
              >
                Add reminder
              </button>
            </div>

            {reminders.length === 0 ? (
              <p className="text-sm text-[#94A3B8]">
                Nothing to remember right now. Add a reminder for oil, tires,
                brakes and more.
              </p>
            ) : (
              <ul className="divide-y divide-[#243c63]">
                {shownReminders.map((r) => {
                  const days = daysFromToday(r.dueDate);
                  const badge = reminderBadge(days);
                  return (
                    <li key={r._id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-extrabold">
                          {r.title}
                        </p>
                        <p className="truncate text-xs text-[#94A3B8]">
                          {vehicleName(r.vehicle)},{" "}
                          {days < 0 ? "was due" : "due"} {formatDate(r.dueDate)}
                        </p>
                      </div>
                      <span
                        className={`font-num shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${badge.style}`}
                      >
                        {badge.text}
                      </span>
                      <button
                        type="button"
                        onClick={() => completeReminder(r._id)}
                        disabled={reminderBusy === r._id}
                        className={ghostBtn}
                      >
                        Done
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteReminder(r._id)}
                        disabled={reminderBusy === r._id}
                        aria-label={`Delete reminder ${r.title}`}
                        className="cursor-pointer text-sm font-bold text-[#94A3B8] hover:text-red-400 disabled:opacity-60"
                      >
                        ✕
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {reminderError && <p className={errorText}>{reminderError}</p>}

            {reminders.length > VISIBLE_REMINDERS && (
              <button
                type="button"
                onClick={() => setShowAllReminders((v) => !v)}
                className="mt-3 cursor-pointer text-xs font-bold text-[#38BDF8] hover:underline"
              >
                {showAllReminders
                  ? "Show fewer"
                  : `Show all ${reminders.length} reminders`}
              </button>
            )}
          </section>

          {/* Next appointment */}
          <section className={`${card} px-6 py-6`}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className={`${HEAD} text-2xl font-extrabold tracking-tight`}>
                Next appointment
              </h2>
              {nextBooking && (
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider ${
                    nextBooking.status === "confirmed"
                      ? "bg-sky-400/15 text-[#38BDF8] border border-sky-400/35"
                      : "bg-amber-500/15 text-amber-300 border border-amber-500/40"
                  }`}
                >
                  {nextBooking.status}
                </span>
              )}
            </div>

            {nextBooking ? (
              <>
                <p className="text-lg font-extrabold">
                  {(nextBooking.services || []).map((s) => s.name).join(", ") ||
                    "Service visit"}
                  {nextBooking.vehicle?.name
                    ? `, ${nextBooking.vehicle.name}`
                    : ""}
                </p>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  {formatDate(nextBooking.appointmentDate, {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                  })}{" "}
                  at {nextBooking.timeSlot}
                  {nextBooking.center?.name
                    ? `, ${nextBooking.center.name}`
                    : ""}
                  {nextBooking.branch?.name
                    ? ` (${nextBooking.branch.name} branch)`
                    : ""}
                </p>
                {nextBooking.referenceNumber && (
                  <p className="font-num mt-1 text-xs text-[#94A3B8]">
                    Ref {nextBooking.referenceNumber}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-[#94A3B8]">
                You have no upcoming appointments.
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link
                to="/Owner/Appointment"
                className={`${ghostBtn} no-underline`}
              >
                All appointments
                {upcomingCount > 1 ? ` (${upcomingCount} upcoming)` : ""}
              </Link>
              {!nextBooking && (
                <button
                  type="button"
                  onClick={() => goBook()}
                  className={primaryBtn}
                >
                  Book a service
                </button>
              )}
            </div>
          </section>
        </div>
      </div>

      {showAddVehicle && (
        <AddVehicleModal
          token={token}
          onClose={() => setShowAddVehicle(false)}
          onCreated={addVehicle}
        />
      )}
      {showAddReminder && (
        <AddReminderModal
          token={token}
          vehicles={vehicles}
          onClose={() => setShowAddReminder(false)}
          onCreated={addReminder}
        />
      )}
    </>
  );
}
