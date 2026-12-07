import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/Authentication/useAuth";

export default function UserGuard({ roles, children }) {
  const { isLoggedIn, loading, user } = useAuth();

  if (loading) return null;
  if (!isLoggedIn) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}
