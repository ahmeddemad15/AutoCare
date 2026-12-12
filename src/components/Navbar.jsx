import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";

// Full class strings so Tailwind can detect them (no dynamic class building).
const STAGGER = [
  "delay-[0ms]",
  "delay-[50ms]",
  "delay-[100ms]",
  "delay-[150ms]",
  "delay-[200ms]",
  "delay-[250ms]",
];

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

  const base =
    "text-[13.5px] font-medium whitespace-nowrap transition-all duration-300 motion-reduce:transition-none";

  // Desktop: underline that sweeps in from the left on hover.
  // The active page keeps the underline fully drawn.
  const desktopClass = (link) => {
    if (link.accent) {
      return `${base} rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3.5 py-1.5 text-cyan-300 hover:-translate-y-0.5 hover:border-cyan-300/70 hover:bg-cyan-300/20 hover:text-cyan-200 hover:shadow-[0_0_18px_-4px_rgba(103,232,249,0.6)] active:translate-y-0 active:scale-95`;
    }
    const underline =
      "relative py-1 after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:origin-left after:rounded-full after:bg-gradient-to-r after:from-blue-500 after:to-cyan-300 after:transition-transform after:duration-300 motion-reduce:after:transition-none hover:-translate-y-px";
    return isActive(link)
      ? `${base} ${underline} text-white after:scale-x-100`
      : `${base} ${underline} text-slate-300 hover:text-white after:scale-x-0 hover:after:scale-x-100`;
  };

  // Mobile: a bar slides in on the left and the row nudges right on hover.
  const mobileClass = (link) => {
    const row = `block border-l-2 py-2.5 pl-3 hover:pl-5 hover:bg-white/5 ${base}`;
    if (link.accent) {
      return `${row} border-cyan-300/40 text-cyan-300 hover:border-cyan-300 hover:text-cyan-200`;
    }
    return isActive(link)
      ? `${row} border-blue-500 bg-white/5 text-white`
      : `${row} border-transparent text-slate-300 hover:border-blue-500 hover:text-white`;
  };

  const NavItem = ({ link, mobile, index = 0 }) => {
    const content = link.name;

    if (!mobile) {
      return link.to ? (
        <Link to={link.to} className={desktopClass(link)}>
          {content}
        </Link>
      ) : (
        <a
          href={`/#${link.section}`}
          onClick={(e) => goToSection(e, link.section)}
          className={`cursor-pointer ${desktopClass(link)}`}
        >
          {content}
        </a>
      );
    }

    // Mobile items fade and slide in one after another when the menu opens.
    const reveal = `${
      isMenuOpen
        ? `translate-x-0 opacity-100 ${STAGGER[index] || ""}`
        : "-translate-x-3 opacity-0"
    }`;

    return link.to ? (
      <Link
        to={link.to}
        onClick={() => setIsMenuOpen(false)}
        className={`${mobileClass(link)} ${reveal}`}
      >
        {content}
      </Link>
    ) : (
      <a
        href={`/#${link.section}`}
        onClick={(e) => goToSection(e, link.section)}
        className={`cursor-pointer ${mobileClass(link)} ${reveal}`}
      >
        {content}
      </a>
    );
  };

  const loginButton =
    "group inline-flex items-center justify-center rounded-full bg-gradient-to-r from-blue-600 to-blue-500 px-5 py-2 text-[13px] font-semibold text-white shadow-lg shadow-blue-600/25 transition-all duration-300 hover:-translate-y-0.5 hover:from-blue-500 hover:to-cyan-500 hover:shadow-xl hover:shadow-blue-500/40 active:translate-y-0 active:scale-95 motion-reduce:transition-none";

  const bar =
    "absolute left-0 h-0.5 w-6 rounded-full bg-white transition-all duration-300 motion-reduce:transition-none";

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-[#0b1524]/90 backdrop-blur-md">
      {/* thin glow line along the bottom edge */}
      <div className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-blue-500/50 to-transparent" />

      <nav className="mx-auto flex h-[72px] max-w-[1400px] items-center justify-between gap-6 px-5 lg:px-8">
        {/* Logo: letters open up and a dot pings on hover */}
        <Link to="/" className="group flex shrink-0 items-center">
          <span className="text-[22px] font-extrabold tracking-tight text-white transition-all duration-300 group-hover:tracking-wide motion-reduce:transition-none">
            AUTO
            <span className="text-blue-500 transition-colors duration-300 group-hover:text-cyan-400">
              CARE
            </span>
          </span>
          <span className="relative ml-1 mt-2 flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-0 group-hover:animate-ping group-hover:opacity-75 motion-reduce:animate-none" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-blue-500 transition-colors duration-300 group-hover:bg-cyan-400" />
          </span>
        </Link>

        <div className="hidden items-center gap-8 lg:flex">
          {links.map((link) => (
            <NavItem key={link.name} link={link} />
          ))}
        </div>

        <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
          <Link to="/login" className={loginButton}>
            Log In
          </Link>
        </div>

        {/* Hamburger morphs into an X */}
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="relative h-10 w-10 rounded-lg transition-colors duration-200 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={isMenuOpen}
        >
          <span className="absolute left-2 top-2.5 block h-5 w-6">
            <span
              className={`${bar} top-0 ${isMenuOpen ? "translate-y-[9px] rotate-45" : ""}`}
            />
            <span
              className={`${bar} top-[9px] ${isMenuOpen ? "scale-x-0 opacity-0" : ""}`}
            />
            <span
              className={`${bar} top-[18px] ${isMenuOpen ? "-translate-y-[9px] -rotate-45" : ""}`}
            />
          </span>
        </button>
      </nav>

      {/* Mobile menu: always mounted so it can animate open and closed */}
      <div
        className={`grid border-t border-white/10 bg-[#0b1524] transition-all duration-300 motion-reduce:transition-none lg:hidden ${
          isMenuOpen
            ? "visible grid-rows-[1fr] opacity-100"
            : "invisible grid-rows-[0fr] border-transparent opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div className="space-y-1 px-5 py-4">
            {links.map((link, i) => (
              <NavItem key={link.name} link={link} mobile index={i} />
            ))}

            <div className="pt-3">
              <Link
                to="/login"
                onClick={() => setIsMenuOpen(false)}
                className={`${loginButton} w-full`}
              >
                Log In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
