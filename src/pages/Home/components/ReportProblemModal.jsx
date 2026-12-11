import { useEffect, useRef, useState } from "react";
import {
  MAX_REASON,
  MIN_REASON,
  createServiceReport,
  fetchActiveServices,
} from "./reportApi";

// "Report a problem" dialog for the public Services section.
// Same visual language as the section (dark navy panels, sky accent) but the
// copy is English, so the dialog reads left to right.
// The dialog owns its own state; the section only decides when it is open.
// Props: open (bool), token (string|null), suggested ({ title, category }|null),
// onClose().
function ReportProblemModal({ open, token, suggested, onClose }) {
  const [services, setServices] = useState([]);
  // The section remounts this dialog on every opening (keyed by the card), so the
  // first render is always a clean form: services still loading, nothing sent.
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const reasonRef = useRef(null);

  const trimmedLength = reason.trim().length;
  const canSend =
    !sending && !sent && Boolean(serviceId) && trimmedLength >= MIN_REASON;

  // Load the real services once per opening, and preselect the catalog service
  // that matches the card the visitor clicked.
  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;

    fetchActiveServices()
      .then((list) => {
        if (cancelled) return;
        setServices(list);
        const guess = suggested?.category
          ? list.find((item) => item.category === suggested.category)
          : null;
        setServiceId(guess?.id || list[0]?.id || "");
      })
      .catch((requestError) => {
        if (cancelled) return;
        setServicesError(requestError.message || "Could not load the services.");
      })
      .finally(() => {
        if (!cancelled) setServicesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, suggested]);

  // Escape closes, the page behind does not scroll, and the caret starts in the
  // reason box so the visitor can type straight away.
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !sending) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => reasonRef.current?.focus(), 60);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [open, sending, onClose]);

  if (!open) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canSend) return; // the lock: a second click while sending does nothing
    setSending(true);
    setError("");
    try {
      await createServiceReport(token, { serviceId, reason });
      setSent(true);
    } catch (requestError) {
      setError(requestError.message || "Could not send the report. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B1220]/80 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !sending) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-problem-title"
        dir="ltr"
        className="w-full max-w-[480px] rounded-t-[22px] border border-[#243C63] bg-[#0F172A] p-5 text-[#F0F9FF] shadow-[0_24px_60px_rgba(2,6,23,0.6)] sm:rounded-[22px] sm:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 id="report-problem-title" className="text-lg font-extrabold">
              Report a problem
            </h3>
            <p className="mt-1 text-[13px] text-[#94A3B8]">
              Tell us what went wrong and the admin team will review it.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !sending && onClose()}
            aria-label="Close"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#243C63] text-[#94A3B8] transition hover:border-[#38BDF8] hover:text-[#38BDF8]"
          >
            ✕
          </button>
        </div>

        {sent ? (
          <div className="rounded-[16px] border border-emerald-400/30 bg-emerald-400/10 p-4 text-center">
            <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-emerald-400/15">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <p className="mt-2 text-sm font-bold text-emerald-200">
              Report sent
            </p>
            <p className="mt-1 text-[13px] text-emerald-100/80">
              Thanks, your complaint reached the admin team and its status shows
              in the dashboard.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full rounded-xl bg-[#38BDF8] px-4 py-2.5 text-sm font-bold text-[#0B1220] transition hover:bg-[#7DD3FC]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-4">
            <div>
              <label
                htmlFor="report-service"
                className="mb-1.5 block text-[13px] font-semibold text-[#BAE6FD]"
              >
                Service
              </label>
              <select
                id="report-service"
                value={serviceId}
                onChange={(event) => setServiceId(event.target.value)}
                disabled={servicesLoading || sending}
                className="w-full rounded-xl border border-[#243C63] bg-[#142037] px-3 py-2.5 text-sm text-[#F0F9FF] outline-none transition focus:border-[#38BDF8] disabled:opacity-60"
              >
                {servicesLoading && <option value="">Loading services…</option>}
                {!servicesLoading && services.length === 0 && (
                  <option value="">No services available right now</option>
                )}
                {services.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-reason"
                className="mb-1.5 block text-[13px] font-semibold text-[#BAE6FD]"
              >
                What happened?
              </label>
              <textarea
                id="report-reason"
                ref={reasonRef}
                rows={4}
                maxLength={MAX_REASON}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                disabled={sending}
                placeholder="Example: the center finished the job two hours after the agreed time."
                className="w-full resize-none rounded-xl border border-[#243C63] bg-[#142037] px-3 py-2.5 text-sm leading-relaxed text-[#F0F9FF] outline-none transition placeholder:text-[#64748B] focus:border-[#38BDF8] disabled:opacity-60"
              />
              <div className="mt-1 flex items-center justify-between text-[11px] text-[#64748B]">
                <span>
                  {trimmedLength < MIN_REASON
                    ? `At least ${MIN_REASON} characters`
                    : "Only the admin team can see this report"}
                </span>
                <span className="tabular-nums">
                  {trimmedLength}/{MAX_REASON}
                </span>
              </div>
            </div>

            {(error || servicesError) && (
              <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2 text-[13px] text-red-200">
                {error || servicesError}
              </p>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button
                type="submit"
                disabled={!canSend}
                className="flex-1 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-sm font-bold text-[#0B1220] transition hover:bg-[#7DD3FC] disabled:cursor-not-allowed disabled:bg-[#1E3A5F] disabled:text-[#64748B]"
              >
                {sending ? "Sending…" : "Send report"}
              </button>
              <button
                type="button"
                onClick={() => !sending && onClose()}
                className="flex-1 rounded-xl border border-[#243C63] px-4 py-2.5 text-sm font-semibold text-[#BAE6FD] transition hover:border-[#38BDF8] hover:text-[#38BDF8]"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default ReportProblemModal;
