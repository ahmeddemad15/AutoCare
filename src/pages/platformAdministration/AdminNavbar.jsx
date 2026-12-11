import { NavLink } from "react-router-dom";
import { ArrowRightFromSquare } from "@gravity-ui/icons";
import { useAuth } from "../../context/Authentication/useAuth";

const NAV_BG = "#0a1422";

// Admin-only navigation: the sections of this page plus Logout. Nothing here
// points at a page that does not exist, and the public site navbar is untouched.
const SECTIONS = [
  { name: "Overview", href: "#overview" },
  { name: "Reports", href: "#reports" },
  { name: "Catalog", href: "#catalog" },
];

const linkClass =
  "whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white";

function AdminNavbar() {
  const { logout } = useAuth();

  return (
    <header
      className="sticky top-0 z-50 w-full border-b border-white/10"
      style={{ backgroundColor: NAV_BG }}
    >
      <nav className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <NavLink to="/" className="shrink-0">
            <span className="text-[20px] font-extrabold tracking-tight text-white">
              AUTO<span className="text-blue-500">CARE</span>
            </span>
          </NavLink>
          <span className="inline-flex shrink-0 items-center rounded-full border border-sky-400/40 bg-sky-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-300">
            Admin
          </span>
        </div>

        <div className="hidden items-center gap-1 md:flex">
          {SECTIONS.map((section) => (
            <a key={section.name} href={section.href} className={linkClass}>
              {section.name}
            </a>
          ))}
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/15 px-3 py-2 text-[13px] font-semibold text-slate-200 transition hover:border-white/30 hover:bg-white/5"
        >
          <ArrowRightFromSquare width={14} height={14} aria-hidden="true" />
          <span className="hidden sm:inline">Logout</span>
          <span className="sr-only sm:hidden">Logout</span>
        </button>
      </nav>

      <div className="mx-auto flex max-w-[1120px] items-center gap-1 overflow-x-auto px-4 pb-2 md:hidden">
        {SECTIONS.map((section) => (
          <a
            key={section.name}
            href={section.href}
            className="whitespace-nowrap rounded-full border border-[#223457] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-sky-400/40 hover:text-white"
          >
            {section.name}
          </a>
        ))}
      </div>
    </header>
  );
}

export default AdminNavbar;
