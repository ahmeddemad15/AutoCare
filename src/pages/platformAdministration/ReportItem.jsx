import { Button } from "@heroui/react";
import { Check } from "@gravity-ui/icons";
import { formatDateTime } from "./adminApi";

function StatusPill({ status }) {
  const style =
    status === "resolved"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
      : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400";

  return (
    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${style}`}>
      {status}
    </span>
  );
}

// One incident report row. No state: IncidentReportsPanel owns it.
// Props: report, busy, resolving, note, onStartResolve(id), onCancelResolve(),
// onNoteChange(value), onConfirmResolve(id).
//
// Layout: the header line carries the service name, the category and the tools
// (status pill + Resolve). The complaint text is its own full-width block below
// them, so a long Arabic reason always wraps inside the card instead of sliding
// under the badge and the button.
function ReportItem({
  report,
  busy,
  resolving,
  note,
  onStartResolve,
  onCancelResolve,
  onNoteChange,
  onConfirmResolve,
}) {
  return (
    <li className="rounded-xl border border-[#D7E2F0] dark:border-[#223457]/70 bg-[#F4F8FD] dark:bg-[#14274a] px-3.5 py-3 transition-colors hover:border-[#B6CBE3] dark:hover:border-[#2d4470]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <p className="min-w-0 break-words text-sm font-bold" dir="auto">
            {report.serviceName}
          </p>
          <span className="shrink-0 rounded-full border border-[#D7E2F0] dark:border-[#223457] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#1F3A5F] dark:text-slate-300">
            {report.serviceCategory || "service"}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <StatusPill status={report.status} />
          {report.status === "open" && !resolving && (
            <Button size="sm" variant="tertiary" isDisabled={busy} onPress={() => onStartResolve(report.id)}>
              <Check width={14} height={14} aria-hidden="true" /> Resolve
            </Button>
          )}
        </div>
      </div>

      <p
        className="mt-2 w-full whitespace-pre-wrap break-words text-xs leading-relaxed text-[#1F3A5F] dark:text-slate-300"
        dir="auto"
      >
        {report.reason}
      </p>

      <p className="mt-1.5 text-xs text-[#7C93AC] dark:text-slate-500">
        {report.reportedBy} · {formatDateTime(report.createdAt)}
      </p>

      {report.status === "resolved" && (
        <p className="mt-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-200" dir="auto">
          Resolved{report.resolvedBy ? ` by ${report.resolvedBy}` : ""} ·{" "}
          {formatDateTime(report.resolvedAt)}
          {report.resolutionNote ? ` — ${report.resolutionNote}` : ""}
        </p>
      )}

      {resolving && (
        <div className="mt-3 rounded-lg border border-[#D7E2F0] dark:border-[#223457] bg-[#EAF1FA] dark:bg-[#0f2a4a] px-3 py-2.5">
          <label htmlFor={`report-note-${report.id}`} className="mb-1.5 block text-xs font-semibold text-[#1F3A5F] dark:text-slate-300">
            Resolution note (optional)
          </label>
          <textarea
            id={`report-note-${report.id}`}
            rows={2}
            value={note}
            onChange={(event) => onNoteChange(event.target.value)}
            placeholder="What did you do about it?"
            className="w-full rounded-lg border border-[#D7E2F0] dark:border-[#223457] bg-white dark:bg-[#0b1426] px-3 py-2 text-sm text-[#0F2744] dark:text-slate-100 outline-none placeholder:text-slate-500 focus:border-[#0B6BCB] dark:focus:border-sky-400"
            dir="auto"
          />
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="primary" isDisabled={busy} onPress={() => onConfirmResolve(report.id)}>
              Confirm resolve
            </Button>
            <Button size="sm" variant="tertiary" isDisabled={busy} onPress={onCancelResolve}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

export default ReportItem;
