import { Routes, Route } from "react-router-dom";

import PlatformAdministration from "../pages/platformAdministration/PlatformAdministration";
import NotFound from "../pages/NotFound/NotFound";
import AdminNavbar from "../pages/platformAdministration/AdminNavbar";
import AdminThemeProvider from "../pages/platformAdministration/AdminThemeProvider";

// Admin shell: the admin navbar plus the admin routes. The public site layout
// (and its navbar) is not used here. The theme provider owns the light/dark
// class for the whole shell, so the navbar and the page switch together.
export default function AdminLayout() {
  return (
    <AdminThemeProvider>
      <AdminNavbar />
      <Routes>
        <Route index element={<PlatformAdministration />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AdminThemeProvider>
  );
}
