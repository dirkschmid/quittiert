"use client";

import { ChevronRight, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Felder, die der Editor am großen Bildschirm mitbenutzt, sind dort klein: hier auf Fingergröße und 16 px Schrift */
const TOUCH = [
  "[&_[data-slot=input]]:h-12! [&_[data-slot=input]]:text-base!",
  "[&_[data-slot=textarea]]:text-base!",
  "[&_[data-slot=select-trigger]]:h-12! [&_[data-slot=select-trigger]]:bg-card [&_[data-slot=select-trigger]]:text-base!",
  "[&_[data-slot=toggle-group]]:h-auto! [&_[data-slot=toggle-group-item]]:h-11! [&_[data-slot=toggle-group-item]]:text-base!",
  "[&_[data-slot=field-label]]:text-base [&_[data-slot=field-label]_.text-xs]:text-sm [&_[data-slot=field-description]]:text-sm",
].join(" ");

/** Bildschirmfüllende Seite für genau eine Sache: Titel oben, Inhalt scrollt, Abschluss unten in Daumennähe */
export function Panel({ title, description, footer, children }: { title: string; description: string; footer: React.ReactNode; children: React.ReactNode }) {
  return (
    <DialogContent
      showCloseButton={false}
      onOpenAutoFocus={(e) => {
        // Nur wo gleich geschrieben wird (data-autofocus); sonst öffnete sich überall die Tastatur
        const field = (e.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-autofocus]");
        if (!field) return;
        e.preventDefault();
        field.focus();
      }}
      className="inset-0 top-0 left-0 h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-none bg-background p-0 ring-0 sm:max-w-none"
    >
      <div className="flex items-center gap-3 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-2">
        <div className="min-w-0 flex-1">
          <DialogTitle className="text-xl leading-tight">{title}</DialogTitle>
          <DialogDescription className="sr-only">{description}</DialogDescription>
        </div>
        <DialogClose asChild>
          <Button variant="ghost" size="icon" className="size-11" aria-label="Schließen">
            <X />
          </Button>
        </DialogClose>
      </div>
      <div className={`space-y-6 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pt-3 pb-8 [&_input:not([cmdk-input])]:bg-card [&_textarea]:bg-card ${TOUCH}`}>{children}</div>
      <div className="flex gap-2 border-t bg-background px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">{footer}</div>
    </DialogContent>
  );
}

/** Zeile in der Übersicht: zeigt, was drinsteht, ein Tipp öffnet die Seite dazu */
export function Row({ title, sub, amount, open, empty, onClick }: { title: string; /** Noch leer: Plus davor, damit das Anlegen erkennbar ist */ empty?: boolean; sub?: string | null; amount?: string; /** Fehlt noch etwas? Steht statt der Unterzeile */ open?: string | null; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-accent">
      {empty && <Plus className="size-5 shrink-0" aria-hidden />}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-3 text-base leading-snug font-medium break-words">{title}</span>
        {(open || sub) && <span className={cn("mt-0.5 line-clamp-2 text-sm break-words", open ? "text-status-open" : "text-muted-foreground")}>{open || sub}</span>}
      </span>
      {amount && <span className="num max-w-32 shrink-0 text-right text-base font-medium">{amount}</span>}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
}

export function RowGroup({ children }: { children: React.ReactNode }) {
  return <div className="divide-y overflow-hidden rounded-xl border bg-card">{children}</div>;
}

/** Auswahl mit wenigen Möglichkeiten: alle sichtbar statt in einem Aufklappmenü */
export function Chips<T extends string>({ label, options, value, onChange, touch = true }: { /** Fingergröße; am großen Bildschirm false */ touch?: boolean; label: string; options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-lg border outline-none focus-visible:ring-2 focus-visible:ring-ring",
            touch ? "min-h-11 px-4 text-base" : "min-h-9 px-3 text-sm",
            o.value === value ? "border-primary bg-primary text-primary-foreground" : cn("bg-card", !touch && "border-input hover:bg-muted"),
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
