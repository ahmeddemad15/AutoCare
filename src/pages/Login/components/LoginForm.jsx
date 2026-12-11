import { useState } from "react";
import { useAuth } from "../../../context/Authentication/useAuth";
import {
  validateEmail,
  validatePassword,
} from "../../../context/Authentication/authValidation";
import InputEmail from "./InputEmail";
import InputPassword from "./InputPassword";

export default function LoginForm() {
  const {
    email,
    password,
    setEmailError,
    setPasswordError,
    rememberMe,
    setRememberMe,
    login,
  } = useAuth();
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const emailMessage = validateEmail(email);
    const passwordMessage = validatePassword(password);
    setEmailError(emailMessage);
    setPasswordError(passwordMessage);
    if (emailMessage || passwordMessage) return;

    setServerError("");
    setSubmitting(true);
    try {
      await login(email, password, rememberMe);
    } catch (error) {
      setServerError(
        error.status === 401 ? "Invalid email or password" : error.message,
      );
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <InputEmail />
      <InputPassword />

      <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={rememberMe}
          onChange={(e) => setRememberMe(e.target.checked)}
          className="accent-blue-600"
        />
        Remember me
      </label>

      {serverError && (
        <p
          role="alert"
          className="text-red-400 text-sm bg-red-400/10 p-3 rounded-lg"
        >
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl transition duration-300 shadow-lg shadow-blue-600/20"
      >
        {submitting ? "Signing in..." : "Sign In"}
      </button>
    </form>
  );
}
