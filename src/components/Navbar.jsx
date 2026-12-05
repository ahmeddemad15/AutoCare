import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";

const NAV_BG = "#0f172a";

const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // بيدور على السكشن بالـ id، وبعدين بالاسم عربي أو إنجليزي
  const ALIASES = {
    services: ["services", "خدمات", "الخدمات", "خدماتنا"],
    about: ["about", "من نحن", "عنا", "عن الشركة"],
    contact: ["contact", "تواصل", "اتصل", "كلمنا"],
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
        const top = el.getBoundingClientRect().top + window.scrollY - 88;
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
    { name: "Home", to: "/" },
    { name: "Services", section: "services" },
    { name: "About Us", section: "about" },
    { name: "Contact", section: "contact" },
    { name: "Owner", to: "/Owner" },
  ];

  const isActive = (link) =>
    link.to === "/"
      ? location.pathname === "/"
      : link.to
        ? location.pathname.startsWith(link.to)
        : false;

  const linkClass = (link) =>
    isActive(link)
      ? "relative text-white font-medium transition-colors duration-200 after:absolute after:-bottom-1.5 after:left-0 after:h-0.5 after:w-full after:bg-sky-400"
      : "text-slate-300 font-medium hover:text-white transition-colors duration-200";

  const DesktopLink = ({ link }) =>
    link.to ? (
      <Link to={link.to} className={linkClass(link)}>
        {link.name}
      </Link>
    ) : (
      <a
        href={`/#${link.section}`}
        onClick={(e) => goToSection(e, link.section)}
        className={`${linkClass(link)} cursor-pointer`}
      >
        {link.name}
      </a>
    );

  const MobileLink = ({ link }) =>
    link.to ? (
      <Link
        to={link.to}
        onClick={() => setIsMenuOpen(false)}
        className="block text-slate-200 font-medium hover:text-white transition"
      >
        {link.name}
      </Link>
    ) : (
      <a
        href={`/#${link.section}`}
        onClick={(e) => goToSection(e, link.section)}
        className="block text-slate-200 font-medium hover:text-white transition cursor-pointer"
      >
        {link.name}
      </a>
    );

  return (
    <header
      className="w-full sticky top-0 z-50 border-b border-white/10 shadow-lg shadow-black/30"
      style={{ backgroundColor: NAV_BG }}
    >
      <nav className="max-w-7xl mx-auto px-6 lg:px-10 h-20 flex items-center justify-between">
        <Link to="/" className="flex items-center">
          <span className="font-bold text-2xl tracking-tight text-white">
            AUTO<span className="text-sky-400">CARE</span>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          {links.map((link) => (
            <DesktopLink key={link.name} link={link} />
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3">
          <Link
            to="/login"
            className="px-5 py-2.5 text-slate-100 font-semibold border border-slate-600 rounded-lg hover:bg-white/5 transition duration-200"
          >
            Log In
          </Link>

          <Link
            to="/register"
            className="px-5 py-2.5 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-500 transition duration-200"
          >
            Get Started
          </Link>
        </div>

        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="md:hidden text-white text-2xl focus:outline-none"
          aria-label="Toggle navigation menu"
          aria-expanded={isMenuOpen}
        >
          {isMenuOpen ? "✕" : "☰"}
        </button>
      </nav>

      {isMenuOpen && (
        <div
          className="md:hidden border-t border-white/10 px-6 py-5 space-y-4"
          style={{ backgroundColor: NAV_BG }}
        >
          {links.map((link) => (
            <MobileLink key={link.name} link={link} />
          ))}

          <div className="flex flex-col gap-3 pt-3">
            <Link
              to="/login"
              onClick={() => setIsMenuOpen(false)}
              className="text-center w-full py-2.5 border border-slate-600 text-slate-100 rounded-lg font-semibold"
            >
              Log In
            </Link>

            <Link
              to="/register"
              onClick={() => setIsMenuOpen(false)}
              className="text-center w-full py-2.5 bg-blue-600 text-white rounded-lg font-semibold"
            >
              Get Started
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
