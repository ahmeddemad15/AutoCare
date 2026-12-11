import { createContext } from "react";

// Holds { theme, isDark, toggleTheme } for the admin dashboard.
export const AdminThemeContext = createContext(null);

export const ADMIN_THEME_STORAGE_KEY = "autocare_admin_theme";
