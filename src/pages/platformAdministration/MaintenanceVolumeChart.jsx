import { useEffect, useRef, useState } from "react";
import { ChartLine } from "@gravity-ui/icons";
import AdminPanel from "./AdminPanel";
// Dependency-free SVG line chart (the project has no chart library).
// Prop: data = [{ month, volume }]. The SVG is drawn at the real container
// width (measured with ResizeObserver) so text stays readable on mobile.
// The Y scale is computed from the data, so a real month of 3 bookings and a
// month of 900 both read correctly, and an empty month list shows a placeholder
// instead of made-up numbers.
const HEIGHT = 220; // keep in sync with the h-[220px] wrapper (180 on phones)
const PAD = { top: 12, right: 12, bottom: 26, left: 34 };
const Y_TARGET_TICKS = 4;

// Rounds the axis top up to a readable whole-number step (1, 2, 5 × a power of
// ten). Booking counts are integers, so the step is never below 1.
function niceScale(maxValue) {
  if (!Number.isFinite(maxValue) || maxValue <= 0) return { max: 1, step: 1 };
  const rough = maxValue / Y_TARGET_TICKS;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const residual = rough / magnitude;
  let niceResidual = 10;
  if (residual <= 1) niceResidual = 1;
  else if (residual <= 2) niceResidual = 2;
  else if (residual <= 5) niceResidual = 5;
  const step = Math.max(1, Math.round(niceResidual * magnitude));
  return { max: Math.ceil(maxValue / step) * step, step };
}

// Smooth curve through the points (Catmull-Rom converted to Bezier). Control
// points are kept inside [minY, maxY] so the curve never dips below zero.
function smoothPath(points, minY, maxY) {
  const clamp = (y) => Math.min(Math.max(y, minY), maxY);
  return points.reduce((path, p, i) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const p0 = points[i - 2] ?? points[i - 1];
    const p1 = points[i - 1];
    const p3 = points[i + 1] ?? p;
    const c1x = p1.x + (p.x - p0.x) / 6;
    const c1y = clamp(p1.y + (p.y - p0.y) / 6);
    const c2x = p.x - (p3.x - p1.x) / 6;
    const c2y = clamp(p.y - (p3.y - p1.y) / 6);
    return `${path} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p.x} ${p.y}`;
  }, "");
}

function MaintenanceVolumeChart({ data }) {
  const wrapperRef = useRef(null);
  const [width, setWidth] = useState(0);
  const series = data ?? [];
  const total = series.reduce((sum, d) => sum + (Number(d.volume) || 0), 0);

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(() => {
      setWidth(element.clientWidth);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const innerW = width - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const { max: yMax, step: yStep } = niceScale(
    series.reduce((max, d) => Math.max(max, Number(d.volume) || 0), 0),
  );
  const xFor = (i) =>
    PAD.left +
    (series.length <= 1 ? innerW / 2 : (i / (series.length - 1)) * innerW);
  const yFor = (v) => PAD.top + innerH - (v / yMax) * innerH;

  const points = series.map((d, i) => ({
    x: xFor(i),
    y: yFor(Number(d.volume) || 0),
  }));
  const baseY = PAD.top + innerH;
  const linePath = points.length ? smoothPath(points, PAD.top, baseY) : "";
  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1].x} ${baseY} L ${points[0].x} ${baseY} Z`
    : "";
  const ticks = [];
  for (let v = 0; v <= yMax + yStep / 2; v += yStep) ticks.push(Math.round(v));

  const subtitle =
    total === 0
      ? "No completed bookings yet"
      : `${total.toLocaleString("en-US")} completed in the last 6 months`;

  return (
    <AdminPanel
      title="Monthly Maintenance Volume"
      icon={<ChartLine width={16} height={16} />}
      subtitle={subtitle}
    >
      <div
        className="h-[220px] w-full overflow-hidden max-[480px]:h-[180px]"
        ref={wrapperRef}
      >
        {total === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#D7E2F0] dark:border-[#223457] px-4 text-center">
            <p className="text-sm font-semibold text-[#1F3A5F] dark:text-slate-300">
              Nothing to chart yet
            </p>
            <p className="max-w-[300px] text-xs text-[#5C748E] dark:text-slate-400">
              This line fills in as service centers mark bookings as completed.
            </p>
          </div>
        ) : (
          width > 0 && (
            <svg
              viewBox={`0 0 ${width} ${HEIGHT}`}
              preserveAspectRatio="xMidYMid meet"
              className="h-full w-full"
              role="img"
              aria-label="Line chart of monthly maintenance volume"
            >
              <defs>
                <linearGradient id="paVolumeFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {ticks.map((v) => (
                <g key={v}>
                  <line
                    x1={PAD.left}
                    x2={width - PAD.right}
                    y1={yFor(v)}
                    y2={yFor(v)}
                    className="stroke-[#0F2744]/10 dark:stroke-slate-400/10"
                  />
                  <text
                    x={PAD.left - 8}
                    y={yFor(v) + 3.5}
                    textAnchor="end"
                    className="fill-[#7C93AC] dark:fill-slate-500 text-[10px] tabular-nums"
                  >
                    {v.toLocaleString("en-US")}
                  </text>
                </g>
              ))}

              {series.map((d, i) => (
                <text
                  key={d.key ?? d.month}
                  x={xFor(i)}
                  y={HEIGHT - 6}
                  textAnchor="middle"
                  className="fill-[#7C93AC] dark:fill-slate-500 text-[10px]"
                >
                  {d.month}
                </text>
              ))}

              <path d={areaPath} fill="url(#paVolumeFill)" />
              <path
                d={linePath}
                className="fill-none stroke-[#0B6BCB] dark:stroke-sky-400"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {series.map((d, i) => (
                <circle
                  key={d.key ?? d.month}
                  cx={points[i].x}
                  cy={points[i].y}
                  r="3.5"
                  className="fill-[#0B6BCB] dark:fill-sky-400 stroke-white dark:stroke-[#10203d]"
                  strokeWidth="2"
                >
                  <title>{`${d.month}: ${(Number(d.volume) || 0).toLocaleString("en-US")} bookings`}</title>
                </circle>
              ))}
            </svg>
          )
        )}
      </div>
    </AdminPanel>
  );
}

export default MaintenanceVolumeChart;
