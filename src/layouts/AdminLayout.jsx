import { Routes, Route } from "react-router-dom";

import PlatformAdministration from "../pages/platformAdministration/PlatformAdministration";
import NotFound from "../pages/NotFound/NotFound";
import AdminNavbar from "../pages/platformAdministration/AdminNavbar";

// Admin shell: the admin navbar plus the admin routes. The public site layout
// (and its navbar) is not used here.
export default function AdminLayout() {
  return (
    <div className="min-h-screen bg-[#0b1426]">
      <AdminNavbar />
      <Routes>
        <Route index element={<PlatformAdministration />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}
