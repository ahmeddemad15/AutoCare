import { Link } from "react-router-dom";

export default function CenterAuthState({
  loading,
  token,
  user,
  error,
  onRetry,
}) {
  if (loading) {
    return (
      <p className="animate-pulse py-20 text-center font-bold text-(--cp-muted)">
        Checking service center access...
      </p>
    );
  }

  let message = error;
  if (!message && !token) {
    message = "Sign in with your AutoCare account to manage this service center.";
  } else if (!message && user?.role !== "center") {
    message = "This page is available to approved service center accounts.";
  }

  if (!message) return null;

  return (
    <div className="rounded-2xl border border-red-500/30 bg-(--cp-surface) p-10 text-center">
      <p role="alert" className="font-bold text-red-400">{message}</p>
      {error ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 cursor-pointer rounded-lg bg-linear-to-br from-(--cp-accent) to-(--cp-blue) px-4 py-2 text-sm font-extrabold text-white"
        >
          Try again
        </button>
      ) : (
        <Link
          to="/login"
          className="mt-4 inline-block rounded-lg bg-linear-to-br from-(--cp-accent) to-(--cp-blue) px-4 py-2 text-sm font-extrabold text-white"
        >
          Sign in
        </Link>
      )}
    </div>
  );
}
