/* eslint-disable react-refresh/only-export-components --
   This file is the "centers list" half of the page: the card, its helpers and
   the shared look. Centers_and_Booking.jsx imports from it, never the reverse. */
import { useState } from "react";

/* =========================================================
   Car_Card.jsx: everything about LISTING service centers
   - Car_Card (default)  one card per branch
   - buildCards / useCardFilters / CentersToolbar / CentersGrid
   - shared look (pill, buttons, panel) and hour / rating helpers
   Booking itself (modal, validation, API calls) lives in Centers_and_Booking.jsx
   ========================================================= */

/* ---------- shared look ---------- */
export const pill = "rounded-full border px-3 py-1 text-xs font-extrabold";
export const GREEN = "border-emerald-400/40 bg-emerald-400/10 text-emerald-300";
export const RED = "border-red-400/40 bg-red-400/10 text-red-300";
export const SKY = "border-sky-400/40 bg-sky-400/10 text-[#7dd3fc]";
export const panel =
  "rounded-2xl border border-[#243c63] bg-[#0F172A]/40 p-4 md:p-5";
export const panelTitle = "mb-3 text-base font-extrabold text-[#F0F9FF]";
export const ghostBtn =
  "cursor-pointer rounded-xl border border-[#243c63] bg-[#1e2f4d] px-4 py-2.5 text-sm font-bold text-[#94A3B8] transition hover:text-white disabled:cursor-not-allowed disabled:opacity-60";
export const primaryBtn =
  "cursor-pointer rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#1D4ED8] px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-blue-700/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60";

const filterBase =
  "w-full h-[62px] rounded-2xl border border-[#243c63] bg-[#0F172A] px-5 text-[15px] font-semibold text-[#F0F9FF] outline-none transition [color-scheme:dark] placeholder:font-normal placeholder:text-[#94A3B8] hover:border-[#35507f] focus:border-[#38BDF8]";
const filterSelect = `${filterBase} cb-select cursor-pointer appearance-none pe-12`;

/* ---------- hour and rating helpers ---------- */
export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const pad = (n) => String(n).padStart(2, "0");

// "09:00" -> 540, or null when it can't be read
export function parseHM(value) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(value ?? "").trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}
// 540 -> "09:00 AM"
export const fmtMin = (t) =>
  `${pad(Math.floor(t / 60) % 12 || 12)}:${pad(t % 60)} ${t >= 720 ? "PM" : "AM"}`;
export const fmtHour = (v) =>
  parseHM(v) === null ? String(v ?? "") : fmtMin(parseHM(v));

// ["Mon",...,"Sat"] -> "Mon to Sat"
export function daysLabel(days = []) {
  if (days.length === 7) return "Daily";
  const idx = DAY_NAMES.map((d, i) => (days.includes(d) ? i : -1)).filter(
    (i) => i >= 0,
  );
  const run = idx.length > 2 && idx[idx.length - 1] - idx[0] === idx.length - 1;
  return run
    ? `${DAY_NAMES[idx[0]]} to ${DAY_NAMES[idx[idx.length - 1]]}`
    : days.join(", ");
}

export function openState(branch) {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const open = parseHM(branch.open);
  const close = parseHM(branch.close);
  const ok =
    (branch.days || []).includes(DAY_NAMES[now.getDay()]) &&
    open !== null &&
    close !== null &&
    mins >= open &&
    mins < close;
  return {
    ok,
    text: ok ? "Open now" : `Closed, opens ${fmtHour(branch.open)}`,
  };
}

export function summarize(reviews) {
  if (!reviews.length) return { rating: null, count: 0 };
  const total = reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0);
  return { rating: total / reviews.length, count: reviews.length };
}

export function Stars({ value, size = "text-base" }) {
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
   Full reviews panel (used inside the booking modal)
   ========================================================= */
export function ReviewsPanel({ reviews }) {
  const [showAll, setShowAll] = useState(false);
  const { rating, count } = summarize(reviews);

  return (
    <section className={panel}>
      <h4 className={panelTitle}>What drivers say about this center</h4>
      {count === 0 ? (
        <p className="text-sm text-[#94A3B8]">
          No reviews yet. Be the first to review after your visit.
        </p>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-6">
            <div>
              <p className="font-num text-4xl font-black">
                {rating.toFixed(1)}
              </p>
              <Stars value={rating} />
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                {count} {count === 1 ? "review" : "reviews"}
              </p>
            </div>
            <div className="min-w-[180px] flex-1 space-y-1">
              {[5, 4, 3, 2, 1].map((stars) => {
                const total = reviews.filter(
                  (r) => Math.round(r.rating) === stars,
                ).length;
                return (
                  <div
                    key={stars}
                    className="flex items-center gap-2 text-xs text-[#94A3B8]"
                  >
                    <span className="w-10 shrink-0">{stars} stars</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#243c63]">
                      <div
                        className="h-full rounded-full bg-yellow-400"
                        style={{ width: `${(total / count) * 100}%` }}
                      />
                    </div>
                    <span className="font-num w-6 shrink-0 text-right">
                      {total}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            className={`grid gap-3 sm:grid-cols-2 ${showAll ? "max-h-72 overflow-y-auto pe-1" : ""}`}
          >
            {(showAll ? reviews : reviews.slice(0, 2)).map((r) => (
              <div
                key={r._id}
                className="rounded-xl border border-[#243c63] bg-[#142037] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">
                    {r.user?.name || "Driver"}
                  </span>
                  <Stars value={r.rating} size="text-sm" />
                </div>
                {r.comment && (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                    {r.comment}
                  </p>
                )}
              </div>
            ))}
          </div>

          {count > 2 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className={`${ghostBtn} mt-3 !py-2 text-xs`}
            >
              {showAll ? "Show fewer" : `See all ${count} reviews`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

/* =========================================================
   The card
   ========================================================= */
const MAX_SERVICE_CHIPS = 3;
const MAX_CARD_REVIEWS = 3;
const HERO_ICONS = ["drop", "sparkle", "snowflake"];

const DECO = {
  drop: (
    <path
      d="M36 4 C52 22 62 36 62 48 A26 26 0 0 1 10 48 C10 36 20 22 36 4 Z"
      fill="#e8f4fd"
    />
  ),
  sparkle: (
    <path
      d="M36 2 C39 24 48 33 70 36 C48 39 39 48 36 70 C33 48 24 39 2 36 C24 33 33 24 36 2 Z"
      fill="#22d3ee"
    />
  ),
  snowflake: (
    <g stroke="#c7d7f0" strokeWidth="6" strokeLinecap="round">
      <line x1="36" y1="4" x2="36" y2="68" />
      <line x1="8" y1="20" x2="64" y2="52" />
      <line x1="8" y1="52" x2="64" y2="20" />
    </g>
  ),
};

// the same branch always gets the same hero, different branches vary
function heroIcon(seed = "") {
  const sum = [...seed].reduce((n, ch) => n + ch.charCodeAt(0), 0);
  return HERO_ICONS[sum % HERO_ICONS.length];
}

function startingPrice(services) {
  const prices = services
    .map((s) => Number(s.price))
    .filter((p) => Number.isFinite(p) && p > 0);
  return prices.length ? Math.min(...prices) : null;
}

function Hero({ icon }) {
  return (
    <div
      className={`cb-hero cb-hero--${icon} relative flex h-[200px] items-end justify-center`}
    >
      <svg
        className="absolute inset-e-5.5 top-[18px] h-[72px] w-[72px]"
        viewBox="0 0 72 72"
        aria-hidden="true"
      >
        {DECO[icon]}
      </svg>

      {icon === "sparkle" && (
        <svg
          className="absolute start-[70px] top-[34px] h-9 w-9"
          viewBox="0 0 72 72"
          aria-hidden="true"
        >
          <path
            d="M36 2 C39 24 48 33 70 36 C48 39 39 48 36 70 C33 48 24 39 2 36 C24 33 33 24 36 2 Z"
            fill="#3b9fd8"
          />
        </svg>
      )}

      <svg
        className="mb-[18px] h-auto w-[78%]"
        viewBox="0 0 420 170"
        aria-hidden="true"
      >
        <path
          d="M8 138 C14 112 60 98 100 90 L148 64 C172 52 236 50 256 60 L304 82 C344 92 380 108 390 138 L390 142 L8 142 Z"
          fill="#f1f7ff"
        />
        <path
          d="M100 88 L150 68 C172 62 222 62 238 66 L282 86 Z"
          fill="#9aa0ad"
        />
        <circle
          cx="82"
          cy="142"
          r="30"
          fill="#0b1020"
          stroke="#475569"
          strokeWidth="9"
        />
        <circle
          cx="316"
          cy="142"
          r="30"
          fill="#0b1020"
          stroke="#475569"
          strokeWidth="9"
        />
      </svg>
    </div>
  );
}

function RatingLine({ rating, count, area }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {rating === null ? (
        <span className="text-[#94A3B8]">No reviews yet</span>
      ) : (
        <>
          <span className="font-num font-bold text-[#38BDF8]">
            ★ {rating.toFixed(1)}
          </span>
          <span className="font-num italic text-[#94A3B8]">
            ({count} {count === 1 ? "review" : "reviews"})
          </span>
        </>
      )}
      <span className="text-[#94A3B8]">•</span>
      <span className="cb-area font-bold italic text-[#38BDF8]">{area}</span>
    </div>
  );
}

// the week at a glance: open days lit up, today outlined
function OpenDays({ days = [] }) {
  const today = DAY_NAMES[new Date().getDay()];
  return (
    <ul className="flex gap-1" aria-label="Open days">
      {DAY_NAMES.map((d) => {
        const open = days.includes(d);
        return (
          <li
            key={d}
            title={open ? `Open ${d}` : `Closed ${d}`}
            className={`font-num flex-1 rounded-md py-1 text-center text-[11px] font-bold ${
              open
                ? "bg-[#1e2f4d] text-[#22D3EE]"
                : "text-[#475569] line-through"
            } ${d === today ? "ring-1 ring-[#38BDF8]" : ""}`}
          >
            {d}
          </li>
        );
      })}
    </ul>
  );
}

function ServiceChips({ services }) {
  const extra = services.length - MAX_SERVICE_CHIPS;
  const chip =
    "rounded-lg bg-[#1e2f4d] px-3.5 py-1.5 text-[13px] font-semibold text-[#22D3EE]";

  if (services.length === 0) {
    return (
      <p className="text-xs text-[#94A3B8]">Services shown when booking.</p>
    );
  }
  return (
    <div className="mt-1 flex flex-wrap gap-2.5">
      {services.slice(0, MAX_SERVICE_CHIPS).map((s) => (
        <span key={s._id} className={chip}>
          {s.name}
        </span>
      ))}
      {extra > 0 && (
        <span className={`${chip} text-[#94A3B8]`}>+{extra} more</span>
      )}
    </div>
  );
}

// call and directions, only when the branch has the data
function QuickActions({ branch }) {
  const phone = String(branch.phone || "").replace(/[^\d+]/g, "");
  const query = encodeURIComponent(String(branch.address || ""));
  const link = "text-[#38BDF8] hover:underline";

  if (!phone && !branch.address) return null;
  return (
    <div className="flex gap-4 text-xs font-bold">
      {phone && (
        <a href={`tel:${phone}`} className={link}>
          Call
        </a>
      )}
      {branch.address && (
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${query}`}
          target="_blank"
          rel="noopener noreferrer"
          className={link}
        >
          Directions
        </a>
      )}
    </div>
  );
}

// the latest reviews, opened from the card's Reviews button
function ReviewsDrawer({ reviews }) {
  if (reviews.length === 0) {
    return (
      <p className="border-t border-[#243c63] pt-4 text-sm text-[#94A3B8]">
        No reviews yet.
      </p>
    );
  }
  return (
    <div className="space-y-3 border-t border-[#243c63] pt-4">
      {reviews.slice(0, MAX_CARD_REVIEWS).map((r) => (
        <div key={r._id}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold">
              {r.user?.name || "Driver"}
            </span>
            <Stars value={r.rating} size="text-sm" />
          </div>
          {r.comment && (
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
              {r.comment}
            </p>
          )}
        </div>
      ))}
      {reviews.length > MAX_CARD_REVIEWS && (
        <p className="text-xs text-[#94A3B8]">
          Showing {MAX_CARD_REVIEWS} of {reviews.length}. Open Book now to read
          them all.
        </p>
      )}
    </div>
  );
}

function PriceFrom({ price }) {
  if (price === null) {
    return <span className="text-sm text-[#94A3B8]">Prices at booking</span>;
  }
  return (
    <span className="font-num text-lg font-semibold">
      From <span className="font-bold text-[#38BDF8]">{price} EGP</span>
    </span>
  );
}

/* card = { center, branch, status, rating, count, schedule } */
const Car_Card = ({ card, services = [], onBook }) => {
  const { center, branch, status, rating, count, schedule } = card;
  const [showReviews, setShowReviews] = useState(false);

  return (
    <article className="flex flex-col overflow-hidden rounded-3xl border border-[#243c63] bg-[#142037] transition duration-200 hover:-translate-y-1 hover:border-[#38BDF8] hover:shadow-[0_12px_34px_rgba(56,189,248,0.18)]">
      <Hero icon={heroIcon(branch._id)} />

      <div className="flex flex-1 flex-col gap-3 px-6 pb-6 pt-5">
        <span className={`${pill} w-fit ${status.ok ? GREEN : RED}`}>
          {status.text}
        </span>

        <h3 className="text-[21px] font-bold leading-[1.3]">{center.name}</h3>

        <RatingLine rating={rating} count={count} area={branch.name} />

        <p className="text-sm leading-relaxed text-[#94A3B8]">
          {schedule}. {branch.address}. {branch.bays} bays.
        </p>

        <OpenDays days={branch.days} />
        <QuickActions branch={branch} />
        <ServiceChips services={services} />

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[#243c63] pt-4">
          <PriceFrom price={startingPrice(services)} />

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setShowReviews((v) => !v)}
              aria-expanded={showReviews}
              className="cursor-pointer rounded-[10px] border border-[#243c63] bg-[#1e2f4d] px-4 py-3 text-sm font-bold text-[#94A3B8] transition hover:text-white"
            >
              {showReviews ? "Hide reviews" : "Reviews"}
            </button>
            <button
              type="button"
              onClick={() => onBook(card)}
              className="font-num cursor-pointer rounded-[10px] bg-linear-to-br from-[#38BDF8] to-[#1D4ED8] px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-blue-700/30 transition hover:-translate-y-px hover:brightness-110 active:translate-y-0"
            >
              Book Now
            </button>
          </div>
        </div>

        {showReviews && <ReviewsDrawer reviews={center.reviews || []} />}
      </div>
    </article>
  );
};

export default Car_Card;

/* =========================================================
   The list: cards, filters, sorting, loading / empty states
   ========================================================= */
const SORTS = [
  ["rating", "Top rated"],
  ["reviews", "Most reviewed"],
  ["newest", "Newest"],
  ["name", "Name (A-Z)"],
];

const SORTERS = {
  rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
  reviews: (a, b) => b.count - a.count,
  newest: (a, b) => new Date(b.center.createdAt) - new Date(a.center.createdAt),
  name: (a, b) => a.center.name.localeCompare(b.center.name),
};

// one card per branch of every center
export function buildCards(centers) {
  return centers.flatMap((c) =>
    c.branches.map((b) => ({
      center: c,
      branch: b,
      status: openState(b),
      schedule: `${daysLabel(b.days)}, ${fmtHour(b.open)} to ${fmtHour(b.close)}`,
      ...summarize(c.reviews),
    })),
  );
}

export function useCardFilters(cards) {
  const [sortBy, setSortBy] = useState("rating");
  const [region, setRegion] = useState("all");
  const [openNow, setOpenNow] = useState(false);
  const [topRated, setTopRated] = useState(false);

  const regions = [...new Set(cards.map((c) => c.branch.name))];
  const shown = cards
    .filter(
      (c) =>
        (region === "all" || c.branch.name === region) &&
        (!openNow || c.status.ok) &&
        (!topRated || (c.rating ?? 0) >= 4.5),
    )
    .sort(SORTERS[sortBy] || SORTERS.rating);

  return {
    sortBy,
    setSortBy,
    region,
    setRegion,
    openNow,
    setOpenNow,
    topRated,
    setTopRated,
    regions,
    shown,
  };
}

const chip = (active) =>
  `cursor-pointer rounded-2xl border px-5 py-3 text-sm font-bold transition ${
    active
      ? "border-[#7dd3fc] bg-gradient-to-r from-[#38BDF8] to-[#1D4ED8] text-white"
      : "border-[#243c63] bg-[#0F172A] text-[#F0F9FF] hover:border-[#38BDF8]"
  }`;

export function CentersToolbar({
  search,
  onSearch,
  filters,
  vehicles,
  vehicleId,
  onVehicle,
  total,
}) {
  const f = filters;
  return (
    <div className="mb-8 space-y-4 rounded-3xl border border-[#243c63] bg-[#142037] p-4 md:p-5">
      <div className="grid gap-4 md:grid-cols-[1fr_220px_260px]">
        <input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search by center, branch or service"
          aria-label="Search"
          className={filterBase}
        />
        <select
          value={f.sortBy}
          onChange={(e) => f.setSortBy(e.target.value)}
          aria-label="Sort by"
          className={filterSelect}
        >
          {SORTS.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
        <select
          value={vehicleId}
          onChange={(e) => onVehicle(e.target.value)}
          aria-label="Booking for"
          className={filterSelect}
        >
          {vehicles.length === 0 && (
            <option value="">Booking for: no vehicle yet</option>
          )}
          {vehicles.map((v) => (
            <option key={v._id} value={v._id}>
              Booking for: {v.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => f.setRegion("all")}
          className={chip(f.region === "all")}
        >
          All regions
        </button>
        {f.regions.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => f.setRegion(r)}
            className={chip(f.region === r)}
          >
            {r}
          </button>
        ))}
        <button
          type="button"
          onClick={() => f.setOpenNow((v) => !v)}
          aria-pressed={f.openNow}
          className={chip(f.openNow)}
        >
          Open now
        </button>
        <button
          type="button"
          onClick={() => f.setTopRated((v) => !v)}
          aria-pressed={f.topRated}
          className={chip(f.topRated)}
        >
          4.5 stars and up
        </button>
        <span className="ms-auto text-sm text-[#94A3B8]">
          {f.shown.length} of {total} branches
        </span>
      </div>
    </div>
  );
}

function Notice({ tone = "plain", title, text }) {
  const box =
    tone === "error"
      ? "border-red-500/40 bg-red-500/10 text-red-300"
      : "border-[#243c63] bg-[#142037] text-[#94A3B8]";
  const heading = tone === "error" ? "" : "text-[#F0F9FF]";
  return (
    <div className={`rounded-3xl border py-14 text-center ${box}`}>
      <p className={`text-lg font-bold ${heading}`}>{title}</p>
      {text && <p className="mt-1 text-sm">{text}</p>}
    </div>
  );
}

export function CentersGrid({ loading, error, cards, services, onBook }) {
  if (loading) {
    return <Notice title="Loading service centers..." />;
  }
  if (error) {
    return (
      <Notice tone="error" title="Could not load the centers" text={error} />
    );
  }
  if (cards.length === 0) {
    return (
      <Notice
        title="No branches found"
        text="Try a different search or filter."
      />
    );
  }
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((card) => (
        <Car_Card
          key={card.branch._id}
          card={card}
          services={services}
          onBook={onBook}
        />
      ))}
    </div>
  );
}
