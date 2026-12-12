// One horizontal card per branch. Display only: the booking page builds the
// data and handles the booking.
const GREEN = "border-emerald-400/40 bg-emerald-400/10 text-emerald-300";
const RED = "border-red-400/40 bg-red-400/10 text-red-300";

const Car_Card = ({ card, onBook }) => {
  const { center, branch, open, schedule, rating, count, fromPrice } = card;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-[#243c63] bg-[#142037] transition hover:border-[#38BDF8] sm:flex-row">
      <div className="flex h-24 items-center justify-center bg-linear-to-br from-[#1e5a80] to-[#1D4ED8] text-5xl font-black text-white sm:h-auto sm:w-36 sm:shrink-0">
        {center.name?.[0]}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-bold">{center.name}</h3>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${open.ok ? GREEN : RED}`}
          >
            {open.text}
          </span>
        </div>
        <p className="text-sm text-[#38BDF8]">
          {rating ? `★ ${rating.toFixed(1)} (${count})` : "No reviews yet"} · 📍{" "}
          {branch.name}
        </p>
        <p className="text-sm text-[#94A3B8]">
          {schedule}. {branch.address}
        </p>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-[#243c63] p-4 sm:w-44 sm:flex-col sm:justify-center sm:border-s sm:border-t-0">
        <span className="text-sm font-bold">
          {fromPrice ? `From ${fromPrice} EGP` : "Prices at booking"}
        </span>
        <button
          type="button"
          onClick={() => onBook(card)}
          className="cursor-pointer rounded-xl bg-linear-to-r from-[#38BDF8] to-[#1D4ED8] px-5 py-2.5 text-sm font-extrabold text-white transition hover:brightness-110"
        >
          Book Now
        </button>
      </div>
    </article>
  );
};

export default Car_Card;
