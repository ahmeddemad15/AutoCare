// TODO: Temporary auth for local testing - remove before merging with Ahmed's auth
import { useCallback, useState } from "react";
import { loginTempCenter } from "./tempCenterApi";
import { TempCenterAuthContext } from "./TempCenterAuthContext";

export default function TempCenterAuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState("");

  const login = useCallback(async (email, password) => {
    setIsAuthenticating(true);
    setAuthError("");
    try {
      const result = await loginTempCenter(email, password);
      setSession({
        token: result.token,
        centerId: result.centerId,
        user: result.user,
      });
      return true;
    } catch (error) {
      setAuthError(error.message);
      return false;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const logout = useCallback(() => {
    setSession(null);
    setAuthError("");
  }, []);

  return (
    <TempCenterAuthContext.Provider
      value={{ session, login, logout, isAuthenticating, authError }}
    >
      {children}
    </TempCenterAuthContext.Provider>
  );
}
