import { NavLink } from "react-router-dom";
import { ArrowRightFromSquare, Moon, Sun } from "@gravity-ui/icons";
import { useAuth } from "../../context/Authentication/useAuth";
import { useAdminTheme } from "./useAdminTheme";

// Admin-only navigation: the sections of this page, the light/dark switch and
// Logout. Nothing here points at a page that does not exist, and the public site
// navbar is untouched.
const SECTIONS = [
  { name: "Overview", href: "#overview" },
  { name: "Reports", href: "#reports" },
  { name: "Catalog", href: "#catalog" },
];

const linkClass =
  "whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-medium text-[#1F3A5F] transition-colors hover:bg-[#0F2744]/5 hover:text-[#0F2744] dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white";

function AdminNavbar() {
  const { logout } = useAuth();
  const { isDark, toggleTheme } = useAdminTheme();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#D7E2F0] bg-white transition-colors dark:border-white/10 dark:bg-[#0a1422]">
      <nav className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <NavLink to="/" className="shrink-0">
            <span className="text-[20px] font-extrabold tracking-tight text-[#0F2744] dark:text-white">
              AUTO<span className="text-blue-500">CARE</span>
            </span>
          </NavLink>
          <span className="inline-flex shrink-0 items-center rounded-full border border-[#0B6BCB]/30 bg-[#0B6BCB]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#0B6BCB] dark:border-sky-400/40 dark:bg-sky-400/10 dark:text-sky-300">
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

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="grid size-9 place-items-center rounded-xl border border-[#D7E2F0] bg-white text-[#5C748E] transition hover:border-[#B6CBE3] hover:text-[#0B6BCB] focus-visible:border-[#0B6BCB] focus-visible:outline-none dark:border-white/15 dark:bg-transparent dark:text-slate-300 dark:hover:border-white/30 dark:hover:text-white"
          >
            {isDark ? (
              <Moon width={16} height={16} aria-hidden="true" />
            ) : (
              <Sun width={16} height={16} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={logout}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#D7E2F0] px-3 py-2 text-[13px] font-semibold text-[#16304F] transition hover:border-[#B6CBE3] hover:bg-[#0F2744]/5 dark:border-white/15 dark:text-slate-200 dark:hover:border-white/30 dark:hover:bg-white/5"
          >
            <ArrowRightFromSquare width={14} height={14} aria-hidden="true" />
            <span className="hidden sm:inline">Logout</span>
            <span className="sr-only sm:hidden">Logout</span>
          </button>
        </div>
      </nav>

      <div className="mx-auto flex max-w-[1120px] items-center gap-1 overflow-x-auto px-4 pb-2 md:hidden">
        {SECTIONS.map((section) => (
          <a
            key={section.name}
            href={section.href}
            className="whitespace-nowrap rounded-full border border-[#D7E2F0] px-3 py-1.5 text-xs font-medium text-[#1F3A5F] transition-colors hover:border-[#0B6BCB]/40 hover:text-[#0F2744] dark:border-[#223457] dark:text-slate-300 dark:hover:border-sky-400/40 dark:hover:text-white"
          >
            {section.name}
          </a>
        ))}
      </div>
    </header>
  );
}

export default AdminNavbar;
