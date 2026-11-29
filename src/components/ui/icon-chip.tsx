import { cn } from "@/lib/utils";

const TONES = {
  accent: "bg-accent text-primary",
  success: "bg-status-paid-bg text-status-paid",
  warning: "bg-status-open-bg text-status-open",
  danger: "bg-status-overdue-bg text-status-overdue",
  info: "bg-info-bg text-info",
} as const;

/** Kleines Icon auf getönter Fläche vor Kartentiteln (Dashboard, Abschlüsse). Rein dekorativ. */
export function IconChip({ icon: Icon, tone = "accent", className }: { icon: React.ElementType; tone?: keyof typeof TONES; className?: string }) {
  return (
    <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full", TONES[tone], className)} aria-hidden>
      <Icon className="size-4" />
    </span>
  );
}
