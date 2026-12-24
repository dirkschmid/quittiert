"use client";

import { useState } from "react";
import { FileText, X } from "lucide-react";
import { BackButton } from "@/components/back-button";
import { useBackCloses } from "@/components/picker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useMinWidth } from "@/hooks/use-min-width";
import { DocumentViewer } from "./document-viewer";
import { EInvoicePane } from "./einvoice-view";

export type Original = {
  id: string;
  file: { name: string; mime: string; available: boolean };
  einvoice: React.ComponentProps<typeof EInvoicePane>["einvoice"] | null;
  einvoiceFormat: string | null;
  /** Kleines Bild der ersten Seite, damit der Beleg auch ungeöffnet zu erkennen ist */
  thumbnail: string | null;
  /** Kein eigener Beleg (Kontoauszug genügt) */
  emptyNote?: { title: string; text: string };
};

function OriginalView({ o }: { o: Original }) {
  const src = `/api/belege/${o.id}/datei`;
  return o.einvoice ? (
    <EInvoicePane src={src} mime={o.file.mime} available={o.file.available} format={o.einvoiceFormat ?? "E-Rechnung"} einvoice={o.einvoice} />
  ) : (
    <DocumentViewer src={src} mime={o.file.mime} available={o.file.available} emptyNote={o.emptyNote} />
  );
}

/** Großer Bildschirm: das Original steht neben den Angaben */
export function ReceiptOriginalPane({ original }: { original: Original }) {
  const wide = useMinWidth(1024);
  return wide ? <OriginalView o={original} /> : null;
}

/**
 * Handy und Tablet: das Original öffnet über den ganzen Bildschirm. Eingebettet wäre es unlesbar klein und schöbe
 * Zurück, Titel und Felder nach unten. Der Knopf steht im haftenden Kopf, also auch beim Vergleichen weiter unten.
 */
export function ReceiptOriginalButton({ original }: { original: Original }) {
  const [open, setOpen] = useState(false);
  useBackCloses(open, () => setOpen(false));
  // Ohne Datei sagt der Kopf, warum es nichts anzusehen gibt (am großen Bildschirm steht das daneben)
  if (!original.einvoice && !original.file.available) return <span className="max-w-28 shrink-0 text-right text-xs text-muted-foreground lg:hidden">{original.emptyNote ? "Nachweis ist der Kontoauszug" : "Keine Datei hinterlegt"}</span>;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="h-11 shrink-0 gap-2 px-3 lg:hidden" aria-label="Original ansehen">
          {original.thumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element -- Data-URL aus der Datenbank
            <img src={original.thumbnail} alt="" className="h-8 w-6 rounded-[3px] border bg-white object-cover object-top" />
          ) : (
            <FileText />
          )}
          Ansehen
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="flex h-[100dvh] max-h-[100dvh] w-full max-w-none flex-col gap-0 rounded-none p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:max-w-none">
        <div className="flex items-center gap-2 border-b py-2 pr-2 pl-4">
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-base">Original</DialogTitle>
            <DialogDescription className="truncate text-xs">{original.file.name}</DialogDescription>
          </div>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" className="size-11" aria-label="Original schließen">
              <X />
            </Button>
          </DialogClose>
        </div>
        <div className="min-h-0 flex-1">
          <OriginalView o={original} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Kopf der Belegseite: zurück, Lieferant, Stand und am Handy das Original. Haftet dort unter der App-Leiste, damit
 * Zurück und Original auch weiter unten im Formular erreichbar bleiben.
 */
export function ReceiptHead({ original, title, onLeave, children }: { original: Original; title: string; onLeave?: () => void; children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b bg-card px-4 max-lg:gap-3 max-lg:py-2.5 max-md:sticky max-md:top-14 max-md:z-10 lg:h-12">
      <BackButton href="/belege" label="Zurück zu den Belegen" onLeave={onLeave} />
      <div className="flex min-w-0 flex-1 gap-x-2 max-lg:flex-col max-lg:gap-1 lg:items-center">
        <h1 className="text-sm font-semibold max-lg:font-heading max-lg:line-clamp-2 max-lg:text-lg max-lg:leading-tight max-lg:font-medium max-lg:break-words lg:truncate">{title}</h1>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 lg:flex-1 lg:shrink-0 lg:flex-nowrap">{children}</div>
      </div>
      <ReceiptOriginalButton original={original} />
    </div>
  );
}
