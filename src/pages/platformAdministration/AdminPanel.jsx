import { Card } from "@heroui/react";

// Shared panel shell (HeroUI Card) used by the chart, reports, requests and
// catalog panels so they all look the same.
// Props: title, icon (element), subtitle (optional text on the right),
// id (anchor target for the admin navbar), className, children.
function AdminPanel({ title, icon, subtitle, id, className = "", children }) {
  return (
    <Card
      id={id}
      className={`min-w-0 scroll-mt-28 rounded-2xl border border-[#D7E2F0] dark:border-[#223457] bg-white dark:bg-[#10203d] p-4 text-[#0F2744] dark:text-slate-100 shadow-none sm:p-5 ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2.5 text-[15px] font-bold">
          <span
            className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#0B6BCB]/10 dark:bg-sky-400/10 text-[#0B6BCB] dark:text-sky-400"
            aria-hidden="true"
          >
            {icon}
          </span>
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs font-medium text-[#5C748E] dark:text-slate-400">{subtitle}</p>
        )}
      </div>
      {children}
    </Card>
  );
}

export default AdminPanel;
