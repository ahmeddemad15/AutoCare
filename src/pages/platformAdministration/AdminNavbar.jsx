import { useState } from "react";
import { Link, NavLink } from "react-router-dom";

const NAV_BG = "#0b1524";

const AdminNavbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);

  const links = [
    { name: "How It Works", href: "/#how" },
    { name: "Services", href: "/#services" },
    { name: "Centers", href: "/#centers" },
    { name: "My Garage & Odometer", href: "/Owner" },
    { name: "Join as Center", href: "/register", accent: true },
    { name: "About Us", href: "/#about" },
  ];

  const linkClass = (link) => {
    const base =
      "text-[13.5px] font-medium whitespace-nowrap transition-colors duration-200";
    if (link.accent) return `${base} text-cyan-300 hover:text-cyan-200`;
    return `${base} text-slate-200 hover:text-white`;
  };

  return (
    <header
      className="w-full sticky top-0 z-50 border-b border-white/10"
      style={{ backgroundColor: NAV_BG }}
    >
      <nav className="mx-auto max-w-[1400px] px-5 lg:px-8 h-[72px] flex items-center justify-between gap-6">
        <NavLink to="/" className="flex items-center gap-3 shrink-0">
          <span className="font-extrabold text-[22px] tracking-tight text-white">
            AUTO<span className="text-blue-500">CARE</span>
          </span>
          <span className="hidden sm:inline-flex items-center rounded-full border border-white/20 px-2.5 py-[3px] text-[10px] font-semibold uppercase tracking-wider text-slate-300">
            Admin
          </span>
        </NavLink>

        <div className="hidden lg:flex items-center gap-7">
          {links.map((link) => (
            <a key={link.name} href={link.href} className={linkClass(link)}>
              {link.name}
            </a>
          ))}
        </div>

        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            className="flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-slate-100 border border-white/25 rounded-full hover:bg-white/5 transition"
            aria-label="اللغة"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18" />
            </svg>
            العربية
          </button>

          <button
            type="button"
            className="px-4 py-2 text-[13px] font-medium text-slate-100 border border-white/25 rounded-full hover:bg-white/5 transition"
            aria-label="Light Mode"
          >
            Light Mode
          </button>

          <Link
            to="/Owner"
            className="px-5 py-2 text-[13px] font-semibold text-white bg-blue-600 rounded-full hover:bg-blue-500 transition"
          >
            Open Garage
          </Link>

          <NavLink
            to="/"
            className="px-4 py-2 text-[13px] font-semibold text-slate-200 border border-white/15 rounded-full hover:bg-white/5 transition"
          >
            Logout
          </NavLink>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Menu"
          aria-expanded={menuOpen}
          className="lg:hidden text-white text-2xl focus:outline-none"
        >
          {menuOpen ? "✕" : "☰"}
        </button>
      </nav>

      {menuOpen && (
        <div
          className="lg:hidden border-t border-white/10 px-5 py-4 space-y-1"
          style={{ backgroundColor: NAV_BG }}
        >
          {links.map((link) => (
            <a
              key={link.name}
              href={link.href}
              onClick={() => setMenuOpen(false)}
              className={`block py-1.5 ${linkClass(link)}`}
            >
              {link.name}
            </a>
          ))}

          <div className="flex flex-wrap gap-2.5 pt-3">
            <button
              type="button"
              className="px-4 py-2 text-[13px] font-medium text-slate-100 border border-white/25 rounded-full"
            >
              العربية
            </button>
            <button
              type="button"
              className="px-4 py-2 text-[13px] font-medium text-slate-100 border border-white/25 rounded-full"
            >
              Light Mode
            </button>
            <Link
              to="/Owner"
              onClick={() => setMenuOpen(false)}
              className="px-5 py-2 text-[13px] font-semibold text-white bg-blue-600 rounded-full"
            >
              Open Garage
            </Link>
            <NavLink
              to="/"
              onClick={() => setMenuOpen(false)}
              className="px-4 py-2 text-[13px] font-semibold text-slate-200 border border-white/15 rounded-full"
            >
              Logout
            </NavLink>
          </div>
        </div>
      )}
    </header>
  );
};

export default AdminNavbar;
