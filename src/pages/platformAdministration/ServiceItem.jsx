import { Button } from "@heroui/react";
import { ArrowRotateLeft, Check, Pencil, TrashBin, Wrench, Xmark } from "@gravity-ui/icons";

// One row of the service catalog. No state: ServicesPanel decides what happens.
// Props: service, busy (bool), confirming (bool), onEdit(id), onToggle(service),
// onDelete(id), onCancelDelete().
function StatusPill({ isActive }) {
  const style = isActive
    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
    : "border-slate-500/30 bg-slate-500/10 text-slate-400";

  return (
    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${style}`}>
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

function ServiceItem({ service, busy, confirming, onEdit, onToggle, onDelete, onCancelDelete }) {
  return (
    <li className="rounded-xl bg-[#14274a] px-4 py-3">
      <div className="flex flex-wrap items-start gap-3">
        {service.image ? (
          <img
            src={service.image}
            alt=""
            className="size-14 shrink-0 rounded-lg border border-[#223457] object-cover"
          />
        ) : (
          <span className="grid size-14 shrink-0 place-items-center rounded-lg border border-[#223457] bg-[#0f2a4a] text-sky-400">
            <Wrench width={18} height={18} aria-hidden="true" />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className="mb-1 flex flex-wrap items-center gap-2 text-sm font-bold">
            <span dir="auto">{service.name}</span>
            <span className="rounded-full border border-[#223457] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              {service.category}
            </span>
            <StatusPill isActive={service.isActive} />
          </p>
          <p className="text-xs leading-relaxed text-slate-400" dir="auto">
            {service.description}
          </p>
          <p className="mt-1 text-sm font-semibold text-sky-300">
            {service.price.toLocaleString("en-US")} EGP
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button size="sm" variant="tertiary" isDisabled={busy} onPress={() => onEdit(service.id)}>
            <Pencil width={14} height={14} aria-hidden="true" /> Edit
          </Button>
          <Button
            size="sm"
            variant="tertiary"
            isDisabled={busy}
            onPress={() => onToggle(service)}
          >
            <ArrowRotateLeft width={14} height={14} aria-hidden="true" />
            {service.isActive ? "Deactivate" : "Activate"}
          </Button>
          <Button size="sm" variant="danger-soft" isDisabled={busy} onPress={() => onDelete(service.id)}>
            <TrashBin width={14} height={14} aria-hidden="true" /> Delete
          </Button>
        </div>
      </div>

      {confirming && (
        <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5">
          <p className="text-xs text-red-200" dir="auto">
            Delete “{service.name}”? Its incident reports are deleted with it. This cannot be undone.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <Button size="sm" variant="danger" isDisabled={busy} onPress={() => onDelete(service.id, true)}>
              <Check width={14} height={14} aria-hidden="true" /> Yes, delete
            </Button>
            <Button size="sm" variant="tertiary" isDisabled={busy} onPress={onCancelDelete}>
              <Xmark width={14} height={14} aria-hidden="true" /> Cancel
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

export default ServiceItem;
