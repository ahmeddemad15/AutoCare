import { FileText } from "@gravity-ui/icons";
import AdminPanel from "./AdminPanel.jsx";
import CenterRequestItem from "./CenterRequestItem";

// Panel wrapper. Props: requests, busyId (id being processed or null),
// onApprove, onDecline.
function CenterAffiliationRequests({ requests, busyId, onApprove, onDecline }) {
  return (
    <AdminPanel
      title="Center Affiliation Requests"
      icon={<FileText width={16} height={16} />}
      subtitle={
        requests.length > 0
          ? `${requests.length} waiting for review`
          : undefined
      }
    >
      {requests.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-[#D7E2F0] dark:border-[#223457] px-4 py-8 text-center">
          <p className="text-sm font-semibold text-[#1F3A5F] dark:text-slate-300">
            No requests waiting
          </p>
          <p className="max-w-[280px] text-xs text-[#5C748E] dark:text-slate-400">
            New workshop applications land here for approval.
          </p>
        </div>
      ) : (
        <ul className="grid gap-2">
          {requests.map((request) => (
            <CenterRequestItem
              key={request.id}
              request={request}
              busy={busyId === request.id}
              onApprove={onApprove}
              onDecline={onDecline}
            />
          ))}
        </ul>
      )}
    </AdminPanel>
  );
}

export default CenterAffiliationRequests;
