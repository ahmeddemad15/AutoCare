import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "./AuthContext";
import { getCurrentUser, loginRequest, registerRequest } from "./authApi";

const TOKEN_KEY = "autocare_token";

const HOME_BY_ROLE = {
  owner: "/Owner",
  center: "/center-portal",
  admin: "/platform-administration",
};

function readToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

function saveToken(token, remember) {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
}

function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

export default function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(readToken);
  const [loading, setLoading] = useState(() => Boolean(readToken()));

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  useEffect(() => {
    if (!token || user) return;
    let cancelled = false;
    getCurrentUser(token)
      .then((data) => !cancelled && setUser(data.user))
      .catch(() => {
        if (cancelled) return;
        clearToken();
        setToken(null);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token, user]);

  function startSession(data, remember) {
    saveToken(data.token, remember);
    setToken(data.token);
    setUser(data.user);
    setLoading(false);
    setPassword("");
    navigate(HOME_BY_ROLE[data.user.role] || "/");
  }

  async function login(loginEmail, loginPassword, remember) {
    const data = await loginRequest(loginEmail, loginPassword);
    startSession(data, remember);
  }

  async function register({ fullName, email: newEmail, phone, password: newPassword }) {
    const data = await registerRequest({
      name: fullName,
      email: newEmail,
      phone,
      password: newPassword,
    });
    startSession(data, false);
  }

  function logout() {
    clearToken();
    setToken(null);
    setUser(null);
    navigate("/login");
  }

  const value = {
    user,
    token,
    loading,
    isLoggedIn: Boolean(user),
    login,
    register,
    logout,

    email,
    setEmail,
    emailError,
    setEmailError,
    password,
    setPassword,
    passwordError,
    setPasswordError,
    rememberMe,
    setRememberMe,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
