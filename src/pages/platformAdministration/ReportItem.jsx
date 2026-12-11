import { Button } from "@heroui/react";
import { Check } from "@gravity-ui/icons";
import { formatDateTime } from "./adminApi";

function StatusPill({ status }) {
  const style =
    status === "resolved"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
      : "border-amber-500/30 bg-amber-500/10 text-amber-400";

  return (
    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${style}`}>
      {status}
    </span>
  );
}

// One incident report row. No state: IncidentReportsPanel owns it.
// Props: report, busy, resolving, note, onStartResolve(id), onCancelResolve(),
// onNoteChange(value), onConfirmResolve(id).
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
    <li className="rounded-xl border border-[#223457]/70 bg-[#14274a] px-3.5 py-3 transition-colors hover:border-[#2d4470]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
            <span dir="auto">{report.serviceName}</span>
            <span className="rounded-full border border-[#223457] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              {report.serviceCategory || "service"}
            </span>
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-300" dir="auto">
            {report.reason}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {report.reportedBy} · {formatDateTime(report.createdAt)}
          </p>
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

      {report.status === "resolved" && (
        <p className="mt-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-200" dir="auto">
          Resolved{report.resolvedBy ? ` by ${report.resolvedBy}` : ""} ·{" "}
          {formatDateTime(report.resolvedAt)}
          {report.resolutionNote ? ` — ${report.resolutionNote}` : ""}
        </p>
      )}

      {resolving && (
        <div className="mt-3 rounded-lg border border-[#223457] bg-[#0f2a4a] px-3 py-2.5">
          <label htmlFor={`report-note-${report.id}`} className="mb-1.5 block text-xs font-semibold text-slate-300">
            Resolution note (optional)
          </label>
          <textarea
            id={`report-note-${report.id}`}
            rows={2}
            value={note}
            onChange={(event) => onNoteChange(event.target.value)}
            placeholder="What did you do about it?"
            className="w-full rounded-lg border border-[#223457] bg-[#0b1426] px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-sky-400"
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
