import { useEffect, useState } from "react";
import { Button, Spinner } from "@heroui/react";
import { Flag } from "@gravity-ui/icons";
import AdminPanel from "./AdminPanel";
import ReportItem from "./ReportItem";
import { useAuth } from "../../context/Authentication/useAuth";
import { fetchReports, resolveReport } from "./adminApi";

const FILTERS = [
  { key: "", label: "All" },
  { key: "open", label: "Open" },
  { key: "resolved", label: "Resolved" },
];

// Incident reports section of the admin dashboard.
// Owns its own data (GET /api/reports) and resolves through PATCH /api/reports/:id/resolve.
function IncidentReportsPanel() {
  const { token } = useAuth();
  const [reports, setReports] = useState([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [resolvingId, setResolvingId] = useState(null);
  const [note, setNote] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!token) return;
    let ignore = false;
    fetchReports(token, status)
      .then((data) => {
        if (ignore) return;
        setReports(data.reports);
        setTotal(data.total);
        setError("");
      })
      .catch((requestError) => {
        if (ignore) return;
        setError(requestError.message || "Could not load reports.");
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [token, status, reloadKey]);

  const changeFilter = (key) => {
    if (key === status) return;
    setStatus(key);
    setNotice("");
    setLoading(true);
  };

  const reload = () => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  };

  const startResolve = (reportId) => {
    setResolvingId(reportId);
    setNote("");
    setNotice("");
  };

  const cancelResolve = () => {
    setResolvingId(null);
    setNote("");
  };

  const confirmResolve = async (reportId) => {
    setBusyId(reportId);
    setNotice("");
    try {
      const updated = await resolveReport(token, reportId, note.trim());
      setReports((current) =>
        current
          .map((item) => (item.id === reportId ? updated : item))
          .filter((item) => (status === "open" ? item.status === "open" : true)),
      );
      setResolvingId(null);
      setNote("");
      setNotice(`Report on “${updated.serviceName}” resolved.`);
    } catch (requestError) {
      setNotice(requestError.message || "Could not resolve the report.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminPanel title="Incident Reports" icon={<Flag width={18} height={18} />}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTERS.map((filter) => (
          <Button
            key={filter.key || "all"}
            size="sm"
            variant={status === filter.key ? "primary" : "tertiary"}
            onPress={() => changeFilter(filter.key)}
          >
            {filter.label}
          </Button>
        ))}
        <span className="ml-auto text-xs text-slate-500">
          {loading ? "…" : `${reports.length} of ${total}`}
        </span>
      </div>

      {notice && (
        <p className="mb-3 text-sm text-slate-400" role="status">
          {notice}
        </p>
      )}

      {loading && (
        <p className="flex items-center gap-2 text-sm text-slate-400" role="status">
          <Spinner size="sm" /> Loading reports…
        </p>
      )}

      {!loading && error && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-red-400" role="alert">
          {error}
          <Button size="sm" variant="tertiary" onPress={reload}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && reports.length === 0 && (
        <p className="mt-2 text-sm text-slate-400">
          {status === "open" ? "No open reports." : "No complaints."}
        </p>
      )}

      {!loading && !error && reports.length > 0 && (
        <ul className="grid gap-2.5">
          {reports.map((report) => (
            <ReportItem
              key={report.id}
              report={report}
              busy={busyId === report.id}
              resolving={resolvingId === report.id}
              note={note}
              onStartResolve={startResolve}
              onCancelResolve={cancelResolve}
              onNoteChange={setNote}
              onConfirmResolve={confirmResolve}
            />
          ))}
        </ul>
      )}
    </AdminPanel>
  );
}

export default IncidentReportsPanel;
