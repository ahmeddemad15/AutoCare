import { useEffect, useMemo, useState } from "react";
import { ADMIN_THEME_STORAGE_KEY, AdminThemeContext } from "./AdminThemeContext";

// Light/dark switch for the admin dashboard.
// The choice lives in localStorage so it survives a refresh, and dark stays the
// default. The wrapper sets the `dark` class, which is what HeroUI reads, and the
// admin components carry `dark:` variants for their own colours.
function readStoredTheme() {
  try {
    return localStorage.getItem(ADMIN_THEME_STORAGE_KEY) === "light"
      ? "light"
      : "dark";
  } catch {
    return "dark";
  }
}

export default function AdminThemeProvider({ children }) {
  const [theme, setTheme] = useState(readStoredTheme);
  const isDark = theme === "dark";

  useEffect(() => {
    try {
      localStorage.setItem(ADMIN_THEME_STORAGE_KEY, theme);
    } catch {
      // Private mode can block storage; the page still switches for this visit.
    }
  }, [theme]);

  const value = useMemo(
    () => ({
      theme,
      isDark,
      toggleTheme: () =>
        setTheme((current) => (current === "dark" ? "light" : "dark")),
    }),
    [theme, isDark],
  );

  return (
    <AdminThemeContext.Provider value={value}>
      <div
        data-admin-theme={theme}
        className={`${isDark ? "dark" : ""} min-h-screen bg-[#EDF2F9] text-[#0F2744] transition-colors dark:bg-[#0b1426] dark:text-slate-100`}
      >
        {children}
      </div>
    </AdminThemeContext.Provider>
  );
}
