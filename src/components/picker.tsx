"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

/**
 * Suchbare Auswahl (Command): am großen Bildschirm neben dem Knopf, am Handy eine eigene Seite. Ein Aufklappfenster
 * rutscht dort aus dem Bild, sobald die Tastatur für die Suche aufgeht. Deshalb bekommt am Handy auch nicht das
 * Suchfeld den Fokus, die Liste ist zuerst ganz zu sehen.
 */
export function Picker({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  align = "start",
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: React.ReactNode;
  title: string;
  description: string;
  align?: "start" | "end";
  /** Breite des Aufklappfensters */
  className?: string;
  children: React.ReactNode;
}) {
  const mobile = useIsMobile();
  useBackCloses(mobile && open, () => onOpenChange(false));

  if (!mobile)
    return (
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        <PopoverContent className={cn("w-96 max-w-[calc(100vw-2rem)] p-0", className)} align={align} collisionPadding={16}>
          {children}
        </PopoverContent>
      </Popover>
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        showCloseButton={false}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className="inset-0 top-0 left-0 flex h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none bg-background p-0 ring-0 sm:max-w-none"
      >
        <div className="flex items-center gap-3 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-2">
          <DialogTitle className="min-w-0 flex-1 text-xl leading-tight">{title}</DialogTitle>
          <DialogDescription className="sr-only">{description}</DialogDescription>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" className="size-11" aria-label="Auswahl schließen">
              <X />
            </Button>
          </DialogClose>
        </div>
        <div className="flex min-h-0 flex-1 flex-col px-2 [&_[data-slot=command]]:min-h-0 [&_[data-slot=command]]:flex-1 [&_[data-slot=command]]:bg-background [&_[data-slot=command-input]]:text-base [&_[data-slot=command-item]]:min-h-12 [&_[data-slot=command-item]]:text-base [&_[data-slot=command-item]_.text-xs]:text-sm [&_[data-slot=command-list]]:max-h-none [&_[data-slot=command-list]]:min-h-0 [&_[data-slot=command-list]]:flex-1 [&_[data-slot=command-list]]:overscroll-contain [&_[data-slot=input-group]]:h-12!">
          {children}
        </div>
        <div className="flex border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <DialogClose asChild>
            <Button className="h-12 flex-1 text-base">Fertig</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Einträge im Verlauf, die einer offenen Auswahl gehören. Seiten darunter überspringen solange ihr eigenes popstate. */
export const pickerHistory = { entries: 0 };

/** Zurück-Taste schließt nur die Auswahl, nicht die Seite darunter (die fragt pickerHistory, siehe document-mobile.tsx) */
export function useBackCloses(active: boolean, onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!active) return;
    let popped = false;
    let ended = false;
    window.history.pushState(null, "", window.location.href);
    pickerHistory.entries++;
    const onPop = () => {
      popped = true;
      // Erst wenn alle Zuhörer dieses Ereignis gesehen haben
      setTimeout(() => pickerHistory.entries--);
      if (!ended) close.current();
    };
    window.addEventListener("popstate", onPop, { once: true });
    return () => {
      ended = true;
      // Mit „Fertig“ geschlossen: den eigenen Eintrag wieder herausnehmen, onPop zählt ihn dann ab
      if (!popped) window.history.back();
    };
  }, [active]);
}
