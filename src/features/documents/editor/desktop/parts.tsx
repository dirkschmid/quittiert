"use client";

import { GripVertical, Pencil, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** Symbolknopf mit Namen als Tooltip (DESIGN_PRINCIPLES §7) */
export function IconButton({ label, children, ...props }: { label: string } & Omit<React.ComponentProps<typeof Button>, "size" | "aria-label">) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="outline" size="icon" aria-label={label} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** Zeichen für „lässt sich ändern“, auch ohne Maus darüber sichtbar */
export const PencilMark = () => <Pencil className="absolute top-3.5 right-3 size-3.5 text-muted-foreground" aria-hidden />;

/** Stelle im Dokument: Ein Klick öffnet rechts die Felder dazu. Der Stift zeigt es auch ohne Maus darüber. */
export function EditArea({ id, active, onClick, className, children }: { id?: string; active?: boolean; onClick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      id={id}
      aria-current={active || undefined}
      onClick={onClick}
      className={cn(
        "relative -mx-3 flex flex-col items-stretch justify-start w-[calc(100%+1.5rem)] scroll-mt-40 rounded-lg px-3 py-2.5 pr-10 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-[current]:bg-accent aria-[current]:ring-2 aria-[current]:ring-ring",
        className,
      )}
    >
      {children}
      <PencilMark />
    </button>
  );
}

/** Noch leer: gestricheltes Feld an der Stelle, an der es später im Dokument steht */
export function EmptyArea({ title, hint, onClick, addItem }: { title: string; hint?: string; onClick: () => void; /** Ziel für den Fokus nach Entfernen und Esc */ addItem?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-add-item={addItem || undefined}
      className="flex w-full flex-col justify-start rounded-lg border border-dashed border-muted-foreground/60 px-3 py-2.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex items-center gap-1.5 font-medium">
        <Plus className="size-4 shrink-0" aria-hidden /> {title}
      </span>
      {hint && <span className="mt-0.5 block text-sm text-muted-foreground">{hint}</span>}
    </button>
  );
}

/** Griff zum Verschieben: ziehen, Pfeiltasten oder Klick (öffnet Pfeilknöpfe), denn Ziehen allein genügt nicht (WCAG 2.5.7) */
export function Grip({ id, label, onStart, onEnd, onStep, onClick, className }: { id: string; label: string; onStart: () => void; onEnd: () => void; /** Gibt die neue Kennung zurück, wenn sie sich beim Verschieben ändert */ onStep: (direction: 1 | -1) => string | void; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      draggable
      data-grip={id}
      title="Ziehen zum Verschieben"
      aria-label={`${label} verschieben`}
      aria-keyshortcuts="ArrowUp ArrowDown"
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", "");
        const row = e.currentTarget.closest<HTMLElement>("[data-drag-row]");
        if (row) e.dataTransfer.setDragImage(row, 12, 16);
        onStart();
      }}
      onDragEnd={onEnd}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        e.preventDefault();
        const moved = onStep(e.key === "ArrowUp" ? -1 : 1) || id;
        // Die Zeile wandert, der Fokus bleibt am selben Griff
        requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-grip="${moved}"]`)?.focus());
      }}
      className={cn("flex h-8 w-6 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing", className)}
    >
      <GripVertical className="size-4" aria-hidden />
    </button>
  );
}

/** Rechte Spalte (schmal, daher geteilte Felder hier einspaltig): Felder zu genau einer Stelle. Kein Fenster darüber, das Dokument bleibt daneben sichtbar und bedienbar. */
export function SidePanel({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <aside
      aria-labelledby="d-side-title"
      className="flex flex-col overflow-hidden border-l bg-card max-xl:fixed max-xl:inset-y-0 max-xl:right-0 max-xl:z-30 max-xl:w-[min(400px,100vw)] max-xl:shadow-xl xl:sticky xl:top-34 xl:max-h-[calc(100svh-9.5rem)] xl:self-start xl:rounded-xl xl:border"
    >
      <div className="flex items-center gap-2 px-5 pt-4 pb-2">
        <h2 id="d-side-title" tabIndex={-1} className="min-w-0 flex-1 font-heading text-lg font-semibold outline-none">
          {title}
        </h2>
        <Button type="button" variant="ghost" size="icon" aria-label="Schließen" onClick={onClose}>
          <X />
        </Button>
      </div>
      <div className="min-h-0 flex-1 space-y-6 overflow-x-hidden [&_[class*='sm:grid-cols-2']]:grid-cols-1 overflow-y-auto px-5 pt-2 pb-6">{children}</div>
      <div className="border-t p-3">
        <Button type="button" variant="outline" className="h-9 w-full" onClick={onClose}>
          Fertig
        </Button>
      </div>
    </aside>
  );
}
