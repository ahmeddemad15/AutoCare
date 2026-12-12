import React, { useEffect, useState } from "react";

// Keeps the tick marks and the colored arc to the bottom-left -> bottom-right
// sweep (240deg) of the dial.
const DIAL_MASK =
  "[mask-image:conic-gradient(from_-120deg,#000_0deg_240deg,transparent_240deg)] [-webkit-mask-image:conic-gradient(from_-120deg,#000_0deg_240deg,transparent_240deg)]";

const START = -120; // needle angle at 12:00 AM
const SWEEP = 240; // total sweep, reached at the end of the day

const Header = () => {
  const [now, setNow] = useState(() => new Date());
  const [ready, setReady] = useState(false);
  const [hovered, setHovered] = useState(false);

  // Needle sweeps in after first paint.
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 150);
    return () => clearTimeout(id);
  }, []);

  // Keep the clock current. The device clock is the only data source.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const today = now.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const [hm, period] = now
    .toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
    .split(/\s+/);
  const [hh, mm] = hm.split(":");

  // The needle shows how far through the day it is.
  const dayProgress = (hour * 60 + now.getMinutes()) / 1440;
  const restSweep = dayProgress * SWEEP;
  const needleAngle = ready
    ? Math.min(START + SWEEP, START + restSweep + (hovered ? 30 : 0))
    : START;

  return (
    <section className="mb-[22px] mt-14">
      <div
        className="relative flex items-center justify-between gap-8 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#14213d] via-[#0f1a30] to-[#0b1524] px-8 py-9 md:px-12"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* background: faded grid plus two soft glows */}
        <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] [background-size:32px_32px] [mask-image:linear-gradient(to_right,transparent,#000_70%)] [-webkit-mask-image:linear-gradient(to_right,transparent,#000_70%)]" />
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-blue-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-56 w-56 rounded-full bg-cyan-400/10 blur-3xl" />

        {/* text */}
        <div className="relative">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/5 py-1.5 pl-3 pr-4 text-[13px] text-slate-300 backdrop-blur-sm">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span className="font-semibold text-white">{greeting}</span>
            <span className="h-3.5 w-px bg-white/20" />
            <span>{today}</span>
          </div>

          <h1 className="mt-5 bg-gradient-to-r from-white via-sky-100 to-blue-300 bg-clip-text font-['Tajawal','Cairo',sans-serif] text-5xl font-bold leading-tight text-transparent">
            Driver Control Hub
          </h1>
          <p className="mt-2 max-w-xl text-[18px] font-normal text-[#94A3B8]">
            Manage vehicles, book workshop slots, and inspect immutable expense
            reports.
          </p>
        </div>

        {/* clock gauge */}
        <div className="relative hidden shrink-0 sm:block" aria-hidden="true">
          {/* slow-turning dashed ring around the dial */}
          <div className="absolute -inset-3 animate-[spin_40s_linear_infinite] rounded-full border border-dashed border-white/15 motion-reduce:animate-none" />

          <div className="relative h-52 w-52 rounded-full border border-white/10 bg-[#0b1524]/70 shadow-[0_0_60px_-10px_rgba(37,99,235,0.55)]">
            {/* colored arc up to the current time of day */}
            <div
              className={`absolute inset-4 rounded-full transition-opacity duration-[1200ms] motion-reduce:transition-none ${DIAL_MASK} ${
                ready ? "opacity-100" : "opacity-0"
              }`}
              style={{
                background: `conic-gradient(from ${START}deg, #2563eb 0deg, #22d3ee ${restSweep}deg, transparent ${restSweep}deg)`,
              }}
            />
            {/* tick marks */}
            <div
              className={`absolute inset-4 rounded-full [background:repeating-conic-gradient(from_-120deg,rgba(148,163,184,0.55)_0deg_1.2deg,transparent_1.2deg_12deg)] ${DIAL_MASK}`}
            />
            {/* inner face covers the middle so only the rim shows */}
            <div className="absolute inset-8 rounded-full bg-[#0f1a30] ring-1 ring-white/10" />

            {/* digital time */}
            <div className="absolute inset-x-0 bottom-[20%] text-center leading-none">
              <div className="flex items-end justify-center gap-0.5 text-xl font-semibold text-white">
                <span className="tabular-nums">{hh}</span>
                <span className="animate-pulse motion-reduce:animate-none">
                  :
                </span>
                <span className="tabular-nums">{mm}</span>
              </div>
              <div className="mt-1 text-[10px] font-medium text-slate-400">
                {period}
              </div>
            </div>

            {/* needle: the wrapper rotates around the dial center */}
            <div
              className="absolute inset-0 transition-transform duration-[1400ms] ease-out motion-reduce:transition-none"
              style={{ transform: `rotate(${needleAngle}deg)` }}
            >
              <div className="absolute left-1/2 top-6 h-[calc(50%-24px)] w-0.5 -translate-x-1/2 rounded-full bg-gradient-to-b from-cyan-300 to-blue-500 shadow-[0_0_10px_rgba(34,211,238,0.8)]" />
            </div>

            {/* hub cap */}
            <div className="absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-4 ring-blue-500/40" />
          </div>
        </div>
      </div>
    </section>
  );
};

export default Header;
