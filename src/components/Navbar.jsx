import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";

const NAV_BG = "#0b1524";

const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const ALIASES = {
    how: ["how it works", "how it work", "كيف", "إزاي", "بيشتغل"],
    services: ["services", "خدمات", "الخدمات", "خدماتنا"],
    centers: ["centers", "مراكز", "المراكز"],
    about: ["about", "من نحن", "عنا", "عن الشركة"],
  };

  const findSection = (key) => {
    const byId = document.getElementById(key);
    if (byId) return byId;

    const words = ALIASES[key] || [key];
    const nodes = Array.from(document.querySelectorAll("h1, h2, h3, h4"));

    for (const w of words) {
      const hit = nodes.find((n) =>
        n.textContent.trim().toLowerCase().includes(w.toLowerCase()),
      );
      if (hit) return hit.closest("section") || hit.parentElement;
    }
    return null;
  };

  const goToSection = (e, key) => {
    e.preventDefault();
    setIsMenuOpen(false);

    const run = () => {
      const el = findSection(key);
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top, behavior: "smooth" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };

    if (location.pathname !== "/") {
      navigate("/");
      setTimeout(run, 150);
    } else {
      run();
    }
  };

  const links = [
    { name: "How It Works", section: "how" },
    { name: "Services", section: "services" },
    { name: "Centers", section: "centers" },
    { name: "My Garage & Odometer", to: "/Owner" },
    { name: "Join as Center", to: "/register", accent: true },
    { name: "About Us", section: "about" },
  ];

  const isActive = (link) =>
    link.to ? location.pathname.startsWith(link.to) : false;

  const linkClass = (link) => {
    const base =
      "text-[13.5px] font-medium whitespace-nowrap transition-colors duration-200";
    if (link.accent) return `${base} text-cyan-300 hover:text-cyan-200`;
    if (isActive(link)) return `${base} text-white`;
    return `${base} text-slate-200 hover:text-white`;
  };

  const NavItem = ({ link, mobile }) =>
    link.to ? (
      <Link
        to={link.to}
        onClick={mobile ? () => setIsMenuOpen(false) : undefined}
        className={mobile ? `block py-1.5 ${linkClass(link)}` : linkClass(link)}
      >
        {link.name}
      </Link>
    ) : (
      <a
        href={`/#${link.section}`}
        onClick={(e) => goToSection(e, link.section)}
        className={
          mobile
            ? `block py-1.5 cursor-pointer ${linkClass(link)}`
            : `cursor-pointer ${linkClass(link)}`
        }
      >
        {link.name}
      </a>
    );

  return (
    <header
      className="w-full sticky top-0 z-50 border-b border-white/10"
      style={{ backgroundColor: NAV_BG }}
    >
      <nav className="mx-auto max-w-[1400px] px-5 lg:px-8 h-[72px] flex items-center justify-between gap-6">
        <Link to="/" className="flex items-center shrink-0">
          <span className="font-extrabold text-[22px] tracking-tight text-white">
            AUTO<span className="text-blue-500">CARE</span>
          </span>
        </Link>

        <div className="hidden lg:flex items-center gap-7">
          {links.map((link) => (
            <NavItem key={link.name} link={link} />
          ))}
        </div>

        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <Link
            to="/login"
            className="px-4 py-2 text-[13px] font-medium text-slate-100 border border-white/25 rounded-full hover:bg-white/5 transition"
          >
            Log In
          </Link>

          <Link
            to="/Owner"
            className="px-5 py-2 text-[13px] font-semibold text-white bg-blue-600 rounded-full hover:bg-blue-500 transition"
          >
            Open Garage
          </Link>
        </div>

        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="lg:hidden text-white text-2xl focus:outline-none"
          aria-label="Toggle navigation menu"
          aria-expanded={isMenuOpen}
        >
          {isMenuOpen ? "✕" : "☰"}
        </button>
      </nav>

      {isMenuOpen && (
        <div
          className="lg:hidden border-t border-white/10 px-5 py-4 space-y-1"
          style={{ backgroundColor: NAV_BG }}
        >
          {links.map((link) => (
            <NavItem key={link.name} link={link} mobile />
          ))}

          <div className="flex gap-2.5 pt-3">
            <Link
              to="/login"
              onClick={() => setIsMenuOpen(false)}
              className="flex-1 text-center py-2 text-[13px] font-medium text-slate-100 border border-white/25 rounded-full"
            >
              Log In
            </Link>
            <Link
              to="/Owner"
              onClick={() => setIsMenuOpen(false)}
              className="flex-1 text-center py-2 text-[13px] font-semibold text-white bg-blue-600 rounded-full"
            >
              Open Garage
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
