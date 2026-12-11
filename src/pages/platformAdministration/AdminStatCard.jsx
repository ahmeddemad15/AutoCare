import { Card } from "@heroui/react";

// One statistic card (HeroUI Card). Props: icon (element), label, value (number).
function AdminStatCard({ icon, label, value }) {
  return (
    <Card className="rounded-2xl border border-[#D7E2F0] dark:border-[#223457] bg-white dark:bg-[#10203d] p-4 text-[#0F2744] dark:text-slate-100 shadow-none">
      <div className="flex items-center gap-3">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#0B6BCB]/10 dark:bg-sky-400/10 text-[#0B6BCB] dark:text-sky-400"
          aria-hidden="true"
        >
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5C748E] dark:text-slate-400">
            {label}
          </p>
          <p className="mt-0.5 text-2xl leading-none font-bold tabular-nums">
            {value.toLocaleString("en-US")}
          </p>
        </div>
      </div>
    </Card>
  );
}

export default AdminStatCard;
