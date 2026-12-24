import { CheckCircle2, CircleDashed, Clock, AlertTriangle, XCircle, ThumbsUp, Send, Undo2, Ban, Replace } from "lucide-react";
import { cn } from "@/lib/utils";

export type DocumentStatusKey =
  | "DRAFT"
  | "OPEN"
  | "ACCEPTED"
  | "REJECTED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "OVERDUE"
  | "CANCELLED"
  | "SUPERSEDED";

const config: Record<DocumentStatusKey, { label: string; className: string; icon: React.ElementType }> = {
  PAID: { label: "Bezahlt", icon: CheckCircle2, className: "bg-status-paid-bg text-status-paid" },
  OPEN: { label: "Offen", icon: Clock, className: "bg-status-open-bg text-status-open" },
  PARTIALLY_PAID: { label: "Teilbezahlt", icon: Clock, className: "bg-status-open-bg text-status-open" },
  OVERDUE: { label: "Überfällig", icon: AlertTriangle, className: "bg-status-overdue-bg text-status-overdue" },
  DRAFT: { label: "Entwurf", icon: CircleDashed, className: "bg-status-draft-bg text-status-draft" },
  ACCEPTED: { label: "Angenommen", icon: ThumbsUp, className: "bg-status-paid-bg text-status-paid" },
  REJECTED: { label: "Abgelehnt", icon: XCircle, className: "bg-status-draft-bg text-status-draft" },
  CANCELLED: { label: "Storniert", icon: Ban, className: "bg-status-draft-bg text-status-draft" },
  SUPERSEDED: { label: "Ersetzt", icon: Replace, className: "bg-status-draft-bg text-status-draft" },
};

export function statusLabel(status: DocumentStatusKey, kind?: "QUOTE" | "INVOICE" | string) {
  return kind === "QUOTE" && status === "OPEN" ? "Gesendet" : config[status].label;
}

/** Status als weiche Pille, immer mit Icon + Text – nie nur über Farbe. Bei Angeboten heißt „Offen“ → „Gesendet“, sobald sie als versendet markiert sind. */
export function StatusBadge({ status, kind, undispatched, className }: { status: DocumentStatusKey; kind?: "QUOTE" | "INVOICE" | string; undispatched?: boolean; className?: string }) {
  const sent = kind === "QUOTE" && status === "OPEN" && !undispatched;
  const { label, icon: Icon, className: tone } =
    kind === "CANCELLATION"
      ? { label: "Stornorechnung", icon: Undo2, className: "bg-status-draft-bg text-status-draft" }
      : sent
        ? { label: "Gesendet", icon: Send, className: "bg-status-open-bg text-status-open" }
        : config[status];
  return (
    <span
      className={cn(
        "inline-flex h-5.5 items-center gap-1 rounded-full pr-2 pl-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-200",
        tone,
        className,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {label}
    </span>
  );
}
