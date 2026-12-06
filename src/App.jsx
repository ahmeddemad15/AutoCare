import { Routes, Route } from "react-router-dom";

import AuthProvider from "./context/Authentication/AuthProvider";
import UserLayout from "./layouts/UserLayout";
import CenterPortal from "./pages/CenterPortal/CenterPortal";
import AdminLayout from "./layouts/AdminLayout";
import UserGuard from "./components/guards/UserGuard";

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route
          path="/platform-administration/*"
          element={
            <UserGuard roles={["admin"]}>
              <AdminLayout />
            </UserGuard>
          }
        />
        <Route
          path="/center-portal/*"
          element={
            <UserGuard roles={["center"]}>
              <CenterPortal />
            </UserGuard>
          }
        />
        <Route path="/*" element={<UserLayout />} />
      </Routes>
    </AuthProvider>
  );
}
