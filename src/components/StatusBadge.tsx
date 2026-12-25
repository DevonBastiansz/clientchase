import { STATUS_LABEL, type RequestStatus } from "@/lib/types";

const STYLES: Record<RequestStatus, string> = {
  complete: "bg-[var(--accent-soft)] text-[var(--accent-dark)]",
  partial: "bg-[var(--warn-soft)] text-[var(--warn)]",
  not_started: "bg-[var(--idle-soft)] text-[var(--idle)]",
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${STYLES[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}
