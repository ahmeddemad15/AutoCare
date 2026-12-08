import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../context/Authentication/useAuth";
import { getCurrentCenter } from "./serviceCenterApi";

export default function useServiceCenterSession() {
  const { token, user, loading: authLoading, logout } = useAuth();
  const logoutRef = useRef(logout);
  const [lookup, setLookup] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);

  useEffect(() => {
    if (!token || user?.role !== "center") return undefined;

    let cancelled = false;
    getCurrentCenter(token)
      .then(({ center }) => {
        if (!center?._id) {
          throw new Error("The signed-in account has no registered service center.");
        }
        if (!cancelled) setLookup({ token, center });
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.status === 401) logoutRef.current();
        setLookup({ token, error });
      });

    return () => {
      cancelled = true;
    };
  }, [token, user?.role, retryKey]);

  const currentLookup = lookup?.token === token ? lookup : null;
  const centerId = currentLookup?.center?._id;
  const session = useMemo(() => {
    if (!centerId || !token) return null;
    return { token, centerId };
  }, [centerId, token]);

  return {
    token,
    user,
    authLoading,
    session,
    center: currentLookup?.center || null,
    centerLoading:
      Boolean(token && user?.role === "center" && !currentLookup),
    centerError: currentLookup?.error?.message || "",
    retryCenter: () => setRetryKey((key) => key + 1),
    logout,
  };
}
