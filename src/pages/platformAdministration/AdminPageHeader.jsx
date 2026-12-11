import { Shield } from "@gravity-ui/icons";

// Presentational: shield icon, title, subtitle. Props: title, subtitle.
function AdminPageHeader({ title, subtitle }) {
  return (
    <header>
      <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-100 sm:text-[28px]">
        <Shield
          width={26}
          height={26}
          className="shrink-0 text-sky-400"
          aria-hidden="true"
        />
        {title}
      </h1>
      <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>
    </header>
  );
}

export default AdminPageHeader;
