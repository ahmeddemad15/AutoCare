// TODO: Temporary auth for local testing - remove before merging with Ahmed's auth
import { useState } from "react";
import { useTempCenterAuth } from "../../../context/TempCenterAuth/useTempCenterAuth";

export default function TempCenterLogin() {
  const { login, isAuthenticating, authError } = useTempCenterAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    await login(email, password);
  };

  return (
    <section className="mx-auto w-full max-w-md rounded-2xl border border-(--cp-line) bg-(--cp-surface) p-6">
      <h2 className="text-xl font-bold">Temporary local sign-in</h2>
      <p className="mt-2 text-sm text-(--cp-muted)">
        Use the temporary account configured in the backend .env file.
      </p>
      <form className="mt-6 space-y-4" onSubmit={submit}>
        <label className="block space-y-2 text-sm font-bold">
          <span>Email</span>
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-xl border border-(--cp-line) bg-(--cp-bg) px-4 py-3 font-normal text-(--cp-text)"
          />
        </label>
        <label className="block space-y-2 text-sm font-bold">
          <span>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-full rounded-xl border border-(--cp-line) bg-(--cp-bg) px-4 py-3 font-normal text-(--cp-text)"
          />
        </label>
        {authError && (
          <p role="alert" className="text-sm font-bold text-red-400">
            {authError}
          </p>
        )}
        <button
          type="submit"
          disabled={isAuthenticating}
          className="w-full cursor-pointer rounded-xl bg-linear-to-br from-(--cp-accent) to-(--cp-blue) px-4 py-3 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-60"
        >
          {isAuthenticating ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </section>
  );
}
