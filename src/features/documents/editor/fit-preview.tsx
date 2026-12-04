"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DocumentPreview } from "@/features/templates/document-preview";
import type { RenderModel } from "@/features/templates/render-model";
import type { TemplateConfig } from "@/features/templates/types";
import { cn } from "@/lib/utils";

const PAGE_W = (210 * 96) / 25.4;
const PAGE_SHADOW = "rounded-md shadow-[0_1px_2px_rgba(0,0,0,0.06),0_8px_24px_-6px_rgba(15,23,42,0.14)] ring-1 ring-black/5";
/** Papier ist immer weiß: feste Farben statt Theme-Tokens */
const MARK = "rgba(59, 130, 246, 0.14)";
const MARK_LINE = "rgba(59, 130, 246, 0.7)";
const HOVER = "rgba(59, 130, 246, 0.06)";

/** CSS-Attributwert sicher in Anführungszeichen */
const attr = (v: string) => `"${v.replace(/["\\]/g, "\\$&")}"`;

/**
 * A4-Vorschau, die sich an die Breite ihres Containers anpasst. Mehrseitige Dokumente stehen untereinander.
 * Verknüpft mit dem Editor: `highlight` markiert den Bereich des fokussierten Felds (und scrollt ihn in der Vorschau
 * ins Bild), ein Klick auf einen Bereich meldet ihn über `onPick`. „Vergrößern“ öffnet die 100-%-Ansicht.
 */
export function FitPreview({
  template,
  model,
  label,
  highlight,
  onPick,
  className,
  mobileButton,
  inlineHidden,
}: {
  /** Handy: statt der eingebetteten Vorschau (A4 in Daumengröße) nur ein Knopf, der die große Ansicht öffnet */
  mobileButton?: string;
  /** Eingebettete Vorschau ausgeblendet (Einstellung „Ausblenden“); der Knopf fürs Handy bleibt */
  inlineHidden?: boolean;
  template: TemplateConfig;
  model: RenderModel;
  label: string;
  highlight?: string | null;
  onPick?: (anchor: string) => void;
  /** z. B. maximale Höhe mit eigenem Scrollbereich */
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.5);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setZoom(e.contentRect.width / PAGE_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Markierten Bereich in der Vorschau sichtbar machen, ohne die Seite zu verschieben
  useEffect(() => {
    const box = scroller.current;
    if (!highlight || !box || box.scrollHeight <= box.clientHeight) return;
    const el = box.querySelector(`[data-preview-page] [data-anchor=${attr(highlight)}]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (r.top >= b.top + 8 && r.bottom <= b.bottom - 8) return;
    box.scrollTo({ top: box.scrollTop + r.top - b.top - b.height / 3, behavior: "smooth" });
  }, [highlight, model]);

  const pick = (e: React.MouseEvent) => {
    if (!onPick) return setOpen(true);
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-anchor]");
    if (el?.dataset.anchor) onPick(el.dataset.anchor);
  };

  const css = [
    onPick && `[data-fit-preview] [data-preview-page] [data-anchor]{cursor:pointer;border-radius:1mm}`,
    onPick && `[data-fit-preview] [data-preview-page] [data-anchor]:hover,[data-fit-preview] [data-preview-page] tr[data-anchor]:hover>td{background:${HOVER}}`,
    highlight &&
      `[data-fit-preview] [data-preview-page] [data-anchor=${attr(highlight)}]{background:${MARK};box-shadow:0 0 0 1mm ${MARK},0 0 0 1.3mm ${MARK_LINE}}` +
        `[data-fit-preview] [data-preview-page] tr[data-anchor=${attr(highlight)}]>td{background:${MARK}}` +
        `[data-fit-preview] [data-preview-page] tr[data-anchor=${attr(highlight)}]{box-shadow:none}`,
  ]
    .filter(Boolean)
    .join("");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {mobileButton && (
        <DialogTrigger asChild>
          <Button type="button" variant="outline" className="w-full md:hidden">
            <Maximize2 /> {mobileButton}
          </Button>
        </DialogTrigger>
      )}
      <div className={cn("group relative", inlineHidden && "hidden", mobileButton && "max-md:hidden")}>
        <div ref={scroller} className={cn("rounded-md", className)} data-fit-preview>
          {css && <style>{css}</style>}
          {/* Klick auf einen Bereich springt zum Feld im Editor (Tastatur: die Felder selbst) */}
          <div ref={ref} onClick={pick} className={cn(!onPick && "cursor-zoom-in")}>
            <div style={{ zoom }}>
              <DocumentPreview template={template} model={model} pageClassName={PAGE_SHADOW} gap="8mm" />
            </div>
          </div>
        </div>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="absolute top-2 right-2 h-7 gap-1 bg-card/90 px-2 text-xs opacity-0 shadow-sm backdrop-blur transition-opacity group-hover:opacity-100 focus-visible:opacity-100">
            <Maximize2 className="size-3" /> Vergrößern
          </Button>
        </DialogTrigger>
      </div>
      {/* Feste Breite statt w-auto: Mit left 50% bekäme der Dialog sonst höchstens die halbe Fensterbreite (bei 1470 px
          also 735 px) und schnitte die 794 px breite Seite rechts ab. Platz für Rand und Scrollleiste ist eingerechnet. */}
      <DialogContent className="max-h-[94svh] w-[min(calc(210mm+2rem+16px),calc(100vw-2rem))] max-w-none gap-3 overflow-x-hidden overflow-y-auto p-4 [scrollbar-gutter:stable] sm:max-w-none">
        <FullSize template={template} model={model} label={label} />
      </DialogContent>
    </Dialog>
  );
}

/** Dialoginhalt: Originalgröße, wenn das Fenster breit genug ist, sonst auf die Breite verkleinert (nie seitlich scrollen) */
function FullSize({ template, model, label }: { template: TemplateConfig; model: RenderModel; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setZoom(Math.min(1, e.contentRect.width / PAGE_W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{label}</DialogTitle>
        <DialogDescription>{zoom < 0.995 ? `DIN-A4-Vorschau, verkleinert auf ${Math.round(zoom * 100)} %` : "DIN-A4-Vorschau in Originalgröße"}</DialogDescription>
      </DialogHeader>
      <div ref={ref} className="min-w-0">
        <div className="mx-auto w-fit" style={{ zoom }}>
          <DocumentPreview template={template} model={model} pageClassName="shadow-lg ring-1 ring-black/5" />
        </div>
      </div>
    </>
  );
}
