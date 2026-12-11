import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/Authentication/useAuth";
import {
  CentersGrid,
  CentersToolbar,
  DAY_NAMES,
  GREEN,
  RED,
  ReviewsPanel,
  SKY,
  buildCards,
  daysLabel,
  fmtHour,
  fmtMin,
  ghostBtn,
  openState,
  pad,
  panel,
  panelTitle,
  parseHM,
  pill,
  primaryBtn,
  useCardFilters,
} from "./Car_Card";

/* Backend routes used here:
   GET  /centers?search=       approved centers
   GET  /centers/:id           center (+ settings if exposed) and its active branches
   GET  /reviews?center=:id    reviews of one center
   GET  /services/active       service catalogue (with prices)
   GET  /vehicles, POST /vehicles
   POST /bookings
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
        ...(token && { Authorization: `Bearer ${token}` }),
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

/* ---------- form styles (the card / panel look is imported from Car_Card) ---------- */
const label = "mb-1.5 block text-xs font-bold text-[#94A3B8]";
const input =
  "w-full bg-[#0F172A] border border-[#243c63] focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl px-3.5 py-2.5 text-sm font-semibold [color-scheme:dark]";
const select = `${input} cb-select cursor-pointer appearance-none pe-10`;
const errorText = "mt-1.5 text-xs font-bold text-red-400";
const choice = (active) =>
  `cursor-pointer rounded-xl border transition disabled:cursor-not-allowed disabled:opacity-40 ${
    active
      ? "border-[#7dd3fc] bg-gradient-to-b from-[#38BDF8] to-[#1D4ED8] text-white"
      : "border-[#243c63] bg-[#142037] text-[#F0F9FF] enabled:hover:border-[#38BDF8]"
  }`;

const PHONE_PATTERN = /^01[0125]\d{8}$/; // same rule as the register form
const OIL_RECOMMEND_KM = 3000; // recommend an oil service when this close

/* ---------- helpers ---------- */
const money = (n) => `${Number(n || 0).toLocaleString("en-US")} EGP`;
const isNumber = (v) => String(v).trim() !== "" && Number.isFinite(Number(v));
const toISO = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (iso, minutes) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 0, minutes).getTime();
};

const fmtDay = (ms) =>
  new Date(ms).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
const fmtDateTime = (ms) => {
  const d = new Date(ms);
  return `${fmtDay(ms)} at ${fmtMin(d.getHours() * 60 + d.getMinutes())}`;
};

// one slot every hour; the last slot starts one hour before closing
function buildSlots(open, close) {
  const start = parseHM(open);
  const end = parseHM(close);
  const slots = [];
  if (start === null || end === null) return slots;
  for (let t = start; t + 60 <= end; t += 60)
    slots.push({ label: fmtMin(t), minutes: t });
  return slots;
}

function buildDays(count) {
  const base = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    return {
      iso: toISO(d),
      dow: DAY_NAMES[d.getDay()],
      day: d.getDate(),
      isToday: i === 0,
    };
  });
}

/* =========================================================
   Booking modal
   ========================================================= */
/* ---------- booking validation (pure, no component state) ---------- */
const BOOKING_RULES = [
  ["branch", (f) => !f.branchId, "Choose a branch."],
  ["vehicle", (f) => !f.vehicleId, "Choose or add a vehicle."],
  ["services", (f) => f.serviceIds.length === 0, "Pick at least one service."],
  ["problem", (f) => f.problem.length > 200, "Up to 200 characters."],
  ["date", (f) => !f.date, "Pick a day."],
  ["slot", (f) => !f.slot, "Pick a time."],
  [
    "phone",
    (f) => !PHONE_PATTERN.test(f.phone.trim()),
    "Enter a valid Egyptian mobile number, like 01012345678.",
  ],
];

function validateBooking(f) {
  return Object.fromEntries(
    BOOKING_RULES.filter(([, isBad]) => isBad(f)).map(([key, , msg]) => [
      key,
      msg,
    ]),
  );
}

function vehicleNameError(name) {
  if (!name) return "Enter the make and model.";
  if (!/[A-Za-z]/.test(name)) return "Write the name in English letters.";
  if (name.length > 100) return "Up to 100 characters.";
  return "";
}

function vehicleYearError(value) {
  const year = Number(value);
  const maxYear = new Date().getFullYear() + 1;
  const valid = Number.isInteger(year) && year >= 1980 && year <= maxYear;
  return valid ? "" : `Enter a year between 1980 and ${maxYear}.`;
}

function vehiclePlateError(plate) {
  if (!plate) return "Enter the plate number.";
  if (plate.length > 20) return "Up to 20 characters.";
  return "";
}

function vehicleOdometerError(value) {
  const valid = isNumber(value) && Number(value) >= 0;
  return valid ? "" : "Enter the current odometer in km.";
}

function validateNewVehicle(nv) {
  const checks = {
    name: vehicleNameError(nv.name.trim()),
    year: vehicleYearError(nv.year),
    plate: vehiclePlateError(nv.plate.trim()),
    odometerKm: vehicleOdometerError(nv.odometerKm),
  };
  return Object.fromEntries(Object.entries(checks).filter(([, msg]) => msg));
}

/* ---------- booking helpers ---------- */
function cancellationNote(settings, apptAt) {
  if (settings?.allowCancellation === false) {
    return "This center does not allow cancellation. ";
  }
  if (!apptAt) return "";
  const hours = settings?.cancellationDeadlineHours ?? 0;
  return `Free cancellation until ${fmtDateTime(apptAt - hours * 36e5)} (${hours} hours before). `;
}

// slots that start before "now + the center's notice period" can't be booked
const isTooSoon = (iso, minutes, noticeHours) =>
  at(iso, minutes) <= Date.now() + noticeHours * 36e5;
const wantsOil = (s) => /oil/i.test(`${s.name} ${s.category}`);
const closedDays = (branch) =>
  DAY_NAMES.filter((d) => !(branch.days || []).includes(d));

// "Closed", "Too soon" or "" for one day button
function dayStatus(d, branch, slots, tooEarly) {
  if (!(branch.days || []).includes(d.dow)) return "Closed";
  const last = slots[slots.length - 1];
  return !last || tooEarly(d.iso, last.minutes) ? "Too soon" : "";
}

/* =========================================================
   Booking modal pieces
   ========================================================= */
function BranchInfo({ branch }) {
  const state = openState(branch);
  const closed = closedDays(branch);
  return (
    <div className="mt-3 rounded-xl border border-sky-400/25 bg-sky-400/10 p-3 text-xs leading-relaxed text-sky-200">
      <p className="flex flex-wrap items-center gap-2">
        <span className={`${pill} ${state.ok ? GREEN : RED}`}>
          {state.text}
        </span>
        <span className="font-bold">
          {daysLabel(branch.days)}, {fmtHour(branch.open)} to{" "}
          {fmtHour(branch.close)}
        </span>
        {closed.length > 0 && (
          <span className="text-sky-300/80">Closed {closed.join(", ")}</span>
        )}
      </p>
      <p className="mt-1.5">
        {branch.address}.{branch.phone ? ` Phone ${branch.phone}.` : ""}
        {branch.manager ? ` Branch manager: ${branch.manager}.` : ""}
      </p>
    </div>
  );
}

function BranchSection({ center, branch, branchId, error, onChange }) {
  return (
    <section className={panel}>
      <h4 className={panelTitle}>Center and branch</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <span className={label}>Service center</span>
          <div className={input}>{center.name}</div>
        </div>
        <label className="block">
          <span className={label}>Branch</span>
          <select
            value={branchId}
            onChange={(e) => onChange(e.target.value)}
            disabled={center.branches.length === 0}
            className={select}
          >
            <option value="">Select a branch</option>
            {center.branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
          {error && <span className={`${errorText} block`}>{error}</span>}
        </label>
      </div>

      {center.branches.length === 0 && (
        <p className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-300">
          This center has no active branch right now, so it can’t take bookings
          yet.
        </p>
      )}

      {branch && <BranchInfo branch={branch} />}
    </section>
  );
}

function VehicleField({
  text,
  placeholder,
  hint,
  numeric,
  value,
  error,
  onChange,
}) {
  return (
    <label className="block">
      <span className={label}>{text}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode={numeric ? "numeric" : undefined}
        placeholder={placeholder}
        className={input}
      />
      {hint && (
        <span className="mt-1 block text-[11px] text-[#94A3B8]">{hint}</span>
      )}
      {error && <span className={`${errorText} block`}>{error}</span>}
    </label>
  );
}

const EMPTY_VEHICLE = { name: "", year: "", plate: "", odometerKm: "" };

function AddVehicleForm({ canCancel, onCreated, onCancel }) {
  const { token } = useAuth();
  const [nv, setNv] = useState(EMPTY_VEHICLE);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const field = (key, props) => (
    <VehicleField
      {...props}
      value={nv[key]}
      error={errors[key]}
      onChange={(v) => setNv((c) => ({ ...c, [key]: v }))}
    />
  );

  async function save() {
    const found = validateNewVehicle(nv);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const { vehicle } = await request("/vehicles", {
        method: "POST",
        token,
        body: {
          name: nv.name.trim(),
          year: Number(nv.year),
          plate: nv.plate.trim(),
          odometerKm: Number(nv.odometerKm),
        },
      });
      onCreated(vehicle);
    } catch (err) {
      setErrors({ server: err.message });
      setSaving(false);
    }
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl border border-dashed border-[#35507f] p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {field("name", {
          text: "Make and model",
          placeholder: "Nissan Sunny",
          hint: "English letters only, up to 100 characters.",
        })}
        {field("year", { text: "Year", placeholder: "2022", numeric: true })}
        {field("plate", {
          text: "Plate number",
          placeholder: "ABC 1234",
          hint: "One active car per plate on your account.",
        })}
        {field("odometerKm", {
          text: "Odometer (km)",
          placeholder: "45000",
          numeric: true,
        })}
      </div>
      {errors.server && <p className={errorText}>{errors.server}</p>}
      <div className="flex justify-end gap-2.5">
        {canCancel && (
          <button type="button" onClick={onCancel} className={ghostBtn}>
            Cancel
          </button>
        )}
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className={primaryBtn}
        >
          {saving ? "Saving..." : "Save vehicle"}
        </button>
      </div>
    </div>
  );
}

function VehicleChoice({ vehicle, active, onPick }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onPick}
      className={`${choice(active)} p-3 text-start`}
    >
      <span className="block text-sm font-extrabold">{vehicle.name}</span>
      <span className="font-num block text-xs opacity-80">
        {vehicle.plate}, {Number(vehicle.odometerKm).toLocaleString("en-US")} km
      </span>
      <span className="block text-xs font-bold opacity-90">
        Oil change due in{" "}
        {Number(vehicle.oilKmRemaining ?? 0).toLocaleString("en-US")} km
      </span>
    </button>
  );
}

function VehicleSection({ vehicles, selectedId, error, onSelect, onCreated }) {
  const [adding, setAdding] = useState(vehicles.length === 0);

  const created = (vehicle) => {
    onCreated(vehicle);
    setAdding(false);
  };

  return (
    <section className={panel}>
      <h4 className={panelTitle}>Vehicle</h4>
      {vehicles.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {vehicles.map((v) => (
            <VehicleChoice
              key={v._id}
              vehicle={v}
              active={v._id === selectedId}
              onPick={() => onSelect(v._id)}
            />
          ))}
          {!adding && (
            <button
              type="button"
              onClick={() => setAdding(true)}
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
      {error && <p className={errorText}>{error}</p>}

      {adding && (
        <AddVehicleForm
          canCancel={vehicles.length > 0}
          onCreated={created}
          onCancel={() => setAdding(false)}
        />
      )}
    </section>
  );
}

function ServiceChoice({ service, active, recommendedFor, onToggle }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onToggle}
      className={`${choice(active)} flex w-full items-center justify-between gap-4 px-4 py-3 text-start`}
    >
      <span>
        <span className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
          {service.name}
          {recommendedFor && (
            <span className={`${pill} ${SKY} !py-0.5 text-[11px]`}>
              Recommended for {recommendedFor}
            </span>
          )}
        </span>
        <span
          className={`block text-xs ${active ? "text-white/80" : "text-[#94A3B8]"}`}
        >
          <span className="capitalize">{service.category}</span>
          {service.description ? `. ${service.description}` : ""}
        </span>
      </span>
      <span className="font-num shrink-0 text-sm font-black">
        {money(service.price)}
      </span>
    </button>
  );
}

function ServicesSection({
  services,
  selectedIds,
  vehicle,
  oilSoon,
  problem,
  errors,
  onToggle,
  onProblem,
}) {
  return (
    <section className={panel}>
      <h4 className={panelTitle}>Services needed</h4>
      <p className="mb-3 text-xs text-[#94A3B8]">
        Pick one or more. The center confirms the final price after inspection.
      </p>

      {services.length === 0 ? (
        <p className="text-sm text-[#94A3B8]">
          No services are available right now.
        </p>
      ) : (
        <div className="space-y-2.5">
          {services.map((s) => (
            <ServiceChoice
              key={s._id}
              service={s}
              active={selectedIds.includes(s._id)}
              recommendedFor={oilSoon && wantsOil(s) ? vehicle.name : ""}
              onToggle={() => onToggle(s._id)}
            />
          ))}
        </div>
      )}
      {errors.services && <p className={errorText}>{errors.services}</p>}

      <label className="mt-4 block">
        <span className="flex items-center justify-between">
          <span className={label}>Describe the problem (optional)</span>
          <span className="font-num text-[11px] text-[#94A3B8]">
            {problem.length}/200
          </span>
        </span>
        <textarea
          rows="3"
          value={problem}
          onChange={(e) => onProblem(e.target.value)}
          placeholder="Anything we should know about your car?"
          className={`${input} resize-y`}
        />
        {errors.problem && (
          <span className={`${errorText} block`}>{errors.problem}</span>
        )}
      </label>
    </section>
  );
}

function DayButton({ day, status, selected, onPick }) {
  return (
    <button
      type="button"
      disabled={status !== ""}
      aria-pressed={selected}
      onClick={onPick}
      className={`${choice(selected)} font-num flex w-[68px] flex-col items-center px-2 py-2 text-xs font-bold`}
    >
      <span>{day.isToday ? "Today" : day.dow}</span>
      <span className="text-lg font-black">{day.day}</span>
      {status && <span className="text-[10px] font-semibold">{status}</span>}
    </button>
  );
}

function SlotPicker({ slots, branch, date, slot, error, tooEarly, onPick }) {
  const lastLabel = slots.length ? slots[slots.length - 1].label : "-";
  return (
    <>
      {slots.length === 0 ? (
        <p className="mt-3 text-sm text-amber-300">
          This branch has no bookable hours.
        </p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {slots.map((s) => (
            <button
              key={s.label}
              type="button"
              disabled={tooEarly(date, s.minutes)}
              aria-pressed={slot === s.label}
              onClick={() => onPick(s.label)}
              className={`${choice(slot === s.label)} font-num px-3 py-3 text-sm font-bold`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      {error && <p className={errorText}>{error}</p>}
      <p className="mt-3 text-[11px] text-[#94A3B8]">
        Last slot starts at {lastLabel}; the branch closes at{" "}
        {fmtHour(branch.close)}. If the branch is full on this day, you’ll be
        told when you confirm.
      </p>
    </>
  );
}

function DateTimeSection({
  branch,
  slots,
  days,
  notice,
  form,
  errors,
  moreDays,
  tooEarly,
  onPickDay,
  onPickSlot,
  onToggleMore,
}) {
  return (
    <section className={panel}>
      <h4 className={panelTitle}>Date and time</h4>
      {!branch ? (
        <p className="text-sm text-[#94A3B8]">Choose a branch first.</p>
      ) : (
        <>
          <p className="mb-3 text-xs text-[#94A3B8]">
            {notice > 0 ? `This center needs ${notice} hours notice. ` : ""}
            Open days come from the branch schedule.
          </p>
          <div className="flex flex-wrap gap-2">
            {days.map((d) => (
              <DayButton
                key={d.iso}
                day={d}
                status={dayStatus(d, branch, slots, tooEarly)}
                selected={form.date === d.iso}
                onPick={() => onPickDay(d.iso)}
              />
            ))}
            <button
              type="button"
              onClick={onToggleMore}
              className="w-[68px] cursor-pointer rounded-xl border border-[#243c63] bg-[#142037] text-xs font-bold text-[#94A3B8] hover:text-white"
            >
              {moreDays ? "Less" : "More"}
            </button>
          </div>
          {errors.date && <p className={errorText}>{errors.date}</p>}

          {form.date && (
            <SlotPicker
              slots={slots}
              branch={branch}
              date={form.date}
              slot={form.slot}
              error={errors.slot}
              tooEarly={tooEarly}
              onPick={onPickSlot}
            />
          )}
        </>
      )}
    </section>
  );
}

function ContactSection({ phone, error, onChange }) {
  return (
    <section className={panel}>
      <h4 className={panelTitle}>Contact</h4>
      <label className="block">
        <span className={label}>Mobile number</span>
        <input
          value={phone}
          onChange={(e) => onChange(e.target.value)}
          inputMode="tel"
          placeholder="01012345678"
          className={input}
        />
        {error && <span className={`${errorText} block`}>{error}</span>}
      </label>
    </section>
  );
}

function SummaryServices({ chosen }) {
  if (chosen.length === 0) {
    return <p className="text-[#94A3B8]">No services selected</p>;
  }
  return chosen.map((s) => (
    <div key={s._id} className="flex justify-between gap-3">
      <span>{s.name}</span>
      <span className="font-num font-bold">{money(s.price)}</span>
    </div>
  ));
}

function ConfirmationNote({ settings, cancelNote }) {
  const auto = settings.automaticConfirmation;
  return (
    <>
      <span
        className={`${pill} inline-block ${auto ? GREEN : "border-amber-500/40 bg-amber-500/10 text-amber-300"}`}
      >
        {auto ? "Confirmed instantly" : "The center confirms your slot"}
      </span>
      <p className="text-[11px] leading-relaxed text-[#94A3B8]">
        {cancelNote}
        Final price is confirmed after inspection.
      </p>
    </>
  );
}

function BookingSummary({
  center,
  branch,
  vehicle,
  apptAt,
  chosen,
  total,
  settings,
  cancelNote,
  serverError,
  submitting,
  onClose,
}) {
  return (
    <aside className="lg:sticky lg:top-0 lg:self-start">
      <div className="cb-summary space-y-3 rounded-2xl border border-[#38BDF8]/60 p-5">
        <h4 className="text-base font-extrabold">Booking summary</h4>
        <div>
          <p className="text-sm font-bold leading-snug">{center.name}</p>
          <p className="text-xs text-[#94A3B8]">
            {branch ? `${branch.name} branch` : "No branch selected"}
          </p>
        </div>
        <div className="border-t border-[#243c63] pt-3 text-xs">
          <p className="text-[#94A3B8]">Vehicle</p>
          <p className="font-bold">
            {vehicle ? `${vehicle.name} (${vehicle.plate})` : "Not selected"}
          </p>
        </div>
        <div className="text-xs">
          <p className="text-[#94A3B8]">When</p>
          <p className="font-bold">
            {apptAt ? fmtDateTime(apptAt) : "Not selected"}
          </p>
        </div>
        <div className="space-y-1 border-t border-[#243c63] pt-3 text-xs">
          <SummaryServices chosen={chosen} />
        </div>
        <div className="flex items-baseline justify-between border-t border-[#243c63] pt-3">
          <span className="text-xs font-bold text-[#94A3B8]">
            Estimated total
          </span>
          <span className="font-num text-xl font-black text-[#22D3EE]">
            {money(total)}
          </span>
        </div>

        {settings && (
          <ConfirmationNote settings={settings} cancelNote={cancelNote} />
        )}

        {serverError && (
          <p className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs font-bold text-red-300">
            {serverError}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting || center.branches.length === 0}
          className={`${primaryBtn} w-full !py-3`}
        >
          {submitting ? "Sending..." : "Confirm booking"}
        </button>
        <button
          type="button"
          onClick={onClose}
          className={`${ghostBtn} w-full !py-3`}
        >
          Cancel
        </button>
      </div>
    </aside>
  );
}

/* =========================================================
   Booking modal
   ========================================================= */
function BookingModal({
  card,
  vehicles,
  setVehicles,
  services,
  initialVehicleId,
  onClose,
  onBooked,
}) {
  const { token, user } = useAuth();
  const { center } = card;
  const settings = center.settings; // only there when the backend exposes it

  const [f, setF] = useState({
    branchId: card.branch._id,
    vehicleId: initialVehicleId || vehicles[0]?._id || "",
    serviceIds: [],
    problem: "",
    date: "",
    slot: "",
    phone: user?.phone || "",
  });
  const set = (patch) => setF((c) => ({ ...c, ...patch }));

  const [moreDays, setMoreDays] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  /* ---------- derived ---------- */
  const branch = center.branches.find((b) => b._id === f.branchId);
  const vehicle = vehicles.find((v) => v._id === f.vehicleId);
  const chosen = services.filter((s) => f.serviceIds.includes(s._id));
  const total = chosen.reduce((sum, s) => sum + (Number(s.price) || 0), 0);

  const slots = branch ? buildSlots(branch.open, branch.close) : [];
  const notice = settings?.advanceBookingHours ?? 0;
  const tooEarly = (iso, minutes) => isTooSoon(iso, minutes, notice);
  const days = buildDays(14).slice(0, moreDays ? 14 : 7);

  const slotMinutes = slots.find((s) => s.label === f.slot)?.minutes;
  const apptAt =
    f.date && slotMinutes !== undefined ? at(f.date, slotMinutes) : null;
  const oilSoon = vehicle && Number(vehicle.oilKmRemaining) <= OIL_RECOMMEND_KM;
  const errors = submitted ? validateBooking(f) : {};

  /* ---------- actions ---------- */
  async function submit(event) {
    event.preventDefault();
    setSubmitted(true);
    setServerError("");
    if (Object.keys(validateBooking(f)).length) return;

    setSubmitting(true);
    try {
      const { booking } = await request("/bookings", {
        method: "POST",
        token,
        body: {
          center: center._id,
          branch: f.branchId,
          vehicle: f.vehicleId,
          services: f.serviceIds,
          appointmentDate: f.date,
          timeSlot: f.slot,
          contactPhone: f.phone.trim(),
          problemDescription: f.problem.trim(),
          estimatedTotal: total,
        },
      });
      onBooked(booking, center);
    } catch (err) {
      setServerError(err.message);
      setSubmitting(false);
    }
  }

  const toggleService = (id) =>
    set({
      serviceIds: f.serviceIds.includes(id)
        ? f.serviceIds.filter((x) => x !== id)
        : [...f.serviceIds, id],
    });

  const vehicleCreated = (created) => {
    setVehicles((list) => [created, ...list]);
    set({ vehicleId: created._id });
  };

  /* ---------- render ---------- */
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#080d1a]/80 p-3 backdrop-blur-sm md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Book a service appointment"
    >
      <div className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-[#243c63] bg-[#142037] p-5 text-[#F0F9FF] shadow-2xl md:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h3 className="text-xl font-black">Book a service appointment</h3>
          <button type="button" onClick={onClose} className={ghostBtn}>
            Close
          </button>
        </div>

        <form
          onSubmit={submit}
          noValidate
          className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]"
        >
          <div className="space-y-5">
            <BranchSection
              center={center}
              branch={branch}
              branchId={f.branchId}
              error={errors.branch}
              onChange={(id) => set({ branchId: id, date: "", slot: "" })}
            />

            <ReviewsPanel reviews={center.reviews} />

            <VehicleSection
              vehicles={vehicles}
              selectedId={f.vehicleId}
              error={errors.vehicle}
              onSelect={(id) => set({ vehicleId: id })}
              onCreated={vehicleCreated}
            />

            <ServicesSection
              services={services}
              selectedIds={f.serviceIds}
              vehicle={vehicle}
              oilSoon={oilSoon}
              problem={f.problem}
              errors={errors}
              onToggle={toggleService}
              onProblem={(v) => set({ problem: v })}
            />

            <DateTimeSection
              branch={branch}
              slots={slots}
              days={days}
              notice={notice}
              form={f}
              errors={errors}
              moreDays={moreDays}
              tooEarly={tooEarly}
              onPickDay={(iso) => set({ date: iso, slot: "" })}
              onPickSlot={(label) => set({ slot: label })}
              onToggleMore={() => setMoreDays((v) => !v)}
            />

            <ContactSection
              phone={f.phone}
              error={errors.phone}
              onChange={(v) => set({ phone: v })}
            />
          </div>

          <BookingSummary
            center={center}
            branch={branch}
            vehicle={vehicle}
            apptAt={apptAt}
            chosen={chosen}
            total={total}
            settings={settings}
            cancelNote={cancellationNote(settings, apptAt)}
            serverError={serverError}
            submitting={submitting}
            onClose={onClose}
          />
        </form>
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

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");

  const [vehicles, setVehicles] = useState([]);
  const [services, setServices] = useState([]);
  const [pickedVehicle, setPickedVehicle] = useState(
    location.state?.vehicleId || "",
  );
  const [result, setResult] = useState({ key: null, centers: [], error: "" });
  const [selected, setSelected] = useState(null);
  const [banner, setBanner] = useState(null); // { text, ref }

  const loading = result.key !== query;
  const vehicleId = pickedVehicle || vehicles[0]?._id || "";

  // wait a little after typing before asking the server
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  // vehicles + service catalogue, once
  useEffect(() => {
    if (!token) return;
    request("/vehicles", { token })
      .then((d) => setVehicles(d.vehicles || []))
      .catch(() => {});
    request("/services/active?limit=100", { token })
      .then((d) => setServices(d.services || []))
      .catch(() => {});
  }, [token]);

  // centers with their branches and reviews
  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    void (async () => {
      try {
        const { centers = [] } = await request(
          `/centers${query ? `?search=${encodeURIComponent(query)}` : ""}`,
          { token },
        );
        const full = await Promise.all(
          centers.map(async (c) => {
            const [detail, reviews] = await Promise.all([
              request(`/centers/${encodeURIComponent(c._id)}`, { token }).catch(
                () => ({}),
              ),
              request(`/reviews?center=${encodeURIComponent(c._id)}`).catch(
                () => [],
              ),
            ]);
            return {
              ...c,
              settings: detail.center?.settings,
              branches: (detail.branches || []).filter(
                (b) => b.active !== false,
              ),
              reviews: Array.isArray(reviews) ? reviews : [],
            };
          }),
        );
        if (!cancelled) setResult({ key: query, centers: full, error: "" });
      } catch (e) {
        if (!cancelled)
          setResult({ key: query, centers: [], error: e.message });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [query, token]);

  /* ---------- cards: filtering and sorting live in Car_Card.jsx ---------- */
  const cards = buildCards(result.centers);
  const filters = useCardFilters(cards);

  const handleBooked = (booking, center) => {
    setSelected(null);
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
    <div className="cb-root min-h-screen bg-[#0F172A] px-4 py-10 text-[#F0F9FF] md:px-8">
      <div className="mx-auto max-w-6xl">
        {banner && (
          <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-[#22D3EE]/40 bg-[#22D3EE]/10 px-5 py-3.5 text-sm font-bold text-[#22D3EE]">
            <span>
              {banner.text}{" "}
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
              className="cursor-pointer text-lg font-bold text-[#94A3B8] hover:text-white"
            >
              ✕
            </button>
          </div>
        )}

        <h1 className="text-4xl font-black tracking-tight">
          Find and book a service center
        </h1>
        <p className="mb-6 mt-2 text-[#94A3B8]">
          Pick a branch that is open when you are free, then send your request.
        </p>

        <CentersToolbar
          search={search}
          onSearch={setSearch}
          filters={filters}
          vehicles={vehicles}
          vehicleId={vehicleId}
          onVehicle={setPickedVehicle}
          total={cards.length}
        />

        <CentersGrid
          loading={loading}
          error={result.error}
          cards={filters.shown}
          services={services}
          onBook={setSelected}
        />

        {selected && (
          <BookingModal
            card={selected}
            vehicles={vehicles}
            setVehicles={setVehicles}
            services={services}
            initialVehicleId={vehicleId}
            onClose={() => setSelected(null)}
            onBooked={handleBooked}
          />
        )}
      </div>
    </div>
  );
};

export default Centers_Booking;
