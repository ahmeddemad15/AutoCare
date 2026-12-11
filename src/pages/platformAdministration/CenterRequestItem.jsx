import { Button } from "@heroui/react";
import { MapPin, Smartphone } from "@gravity-ui/icons";
import { formatDateTime } from "./adminApi";

// One affiliation request row, fed by GET /api/admin/center-applications.
// Props: request {id, centerName, contactName, email, phone, createdAt},
// busy (bool), onApprove(id), onDecline(id). No state: the page decides what
// happens. HeroUI Buttons use onPress (works for mouse, touch and keyboard).
function CenterRequestItem({ request, busy, onApprove, onDecline }) {
  const { id, centerName, contactName, email, phone, createdAt } = request;
  return (
    <li className="rounded-xl border border-[#D7E2F0] dark:border-[#223457]/70 bg-[#F4F8FD] dark:bg-[#14274a] px-3.5 py-3 transition-colors hover:border-[#B6CBE3] dark:hover:border-[#2d4470]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-bold break-words" dir="auto">
            {centerName}
          </p>
          <div
            className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C748E] dark:text-slate-400"
            dir="auto"
          >
            {contactName && (
              <span className="inline-flex items-center gap-1">
                <MapPin width={12} height={12} aria-hidden="true" />
                {contactName}
              </span>
            )}
            {phone && (
              <span className="inline-flex items-center gap-1">
                <Smartphone width={12} height={12} aria-hidden="true" />
                {phone}
              </span>
            )}
            {email && (
              <span className="min-w-0 truncate" dir="ltr">
                {email}
              </span>
            )}
            {createdAt && <span className="text-[#7C93AC] dark:text-slate-500">{formatDateTime(createdAt)}</span>}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            size="sm"
            variant="primary"
            isDisabled={busy}
            onPress={() => onApprove(id)}
          >
            Approve
          </Button>
          <Button
            size="sm"
            variant="danger-soft"
            isDisabled={busy}
            onPress={() => onDecline(id)}
          >
            Decline
          </Button>
        </div>
      </div>
    </li>
  );
}

export default CenterRequestItem;
