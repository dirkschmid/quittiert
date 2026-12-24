import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Ein Schritt eines festen Ablaufs: Nummer oder Häkchen, Überschrift, darunter Erklärung und Knöpfe */
export function Step({ n, title, done, children }: { n: number; title: React.ReactNode; done?: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 py-4 first:pt-0 last:pb-0">
      <span
        className={cn("num flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold", done && "border-transparent bg-status-paid-bg text-status-paid")}
        aria-hidden
      >
        {done ? <Check className="size-3.5" /> : n}
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <h3 className="flex min-h-6 items-center gap-1 font-medium">
          {title}
          {done && <span className="sr-only">(erledigt)</span>}
        </h3>
        {children}
      </div>
    </li>
  );
}
