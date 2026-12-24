"use client";

import { useEffect, useRef, useState } from "react";
import { Ruler } from "lucide-react";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { CompanySettingsData } from "@/features/settings/queries";
import { DocumentPreview } from "../document-preview";
import { buildRenderModel } from "../render-model";
import { sampleDocument, type PreviewKind } from "../sample-document";
import type { TemplateConfig } from "../types";
import type { SetField } from "./panels";

const MM_TO_PX = 96 / 25.4;
const PAGE_W = 210 * MM_TO_PX;
const PAGE_H = 297 * MM_TO_PX;
const PADDING = 48;

type ZoomMode = "fit" | "0.75" | "1";

const PAGE_SHADOW = "rounded-[2px] shadow-[0_1px_2px_rgba(0,0,0,0.06),0_8px_24px_-4px_rgba(15,23,42,0.12)] ring-1 ring-black/5";

export function PreviewCanvas({ config, set, company, className }: { config: TemplateConfig; set: SetField; company: CompanySettingsData | null; className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoomMode, setZoomMode] = useState<ZoomMode>("fit");
  const [fit, setFit] = useState(0.75);
  const [kind, setKind] = useState<PreviewKind>("INVOICE");

  // Einpassen: Seite vollständig (Breite und Höhe) im sichtbaren Bereich
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width) return; // ausgeblendet (Handy, Ansicht „Bearbeiten“): alten Wert behalten
      setFit(Math.max(0.3, Math.min((width - PADDING) / PAGE_W, (height - PADDING) / PAGE_H, 1.25)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const zoom = zoomMode === "fit" ? fit : Number(zoomMode);

  // Passt der Inhalt nicht auf eine Seite, zeigt die Vorschau weitere Seiten – wie das PDF
  const [pageCount, setPageCount] = useState(1);

  return (
    <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col bg-muted/50 dark:bg-background", className)}>
      {/* Toolbar */}
      {/* Bricht in schmalen Ansichten um, statt die Seite zu verbreitern (Dokumentart oben, Falzmarken und Zoom darunter) */}
      <div className="flex min-h-12 w-full min-w-0 shrink-0 flex-wrap items-center gap-2 border-b bg-card px-3 py-2">
        <ToggleGroup type="single" variant="outline" size="sm" value={kind} onValueChange={(v) => v && setKind(v as PreviewKind)} aria-label="Beispiel in der Vorschau">
          <ToggleGroupItem value="INVOICE" className="px-3 text-xs">Rechnung</ToggleGroupItem>
          <ToggleGroupItem value="QUOTE" className="px-3 text-xs">Angebot</ToggleGroupItem>
          <ToggleGroupItem value="QUOTE_PARTS" className="px-3 text-xs">Mehrteilig</ToggleGroupItem>
        </ToggleGroup>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Toggle
                size="sm"
                variant="outline"
                pressed={config.showFoldMarks}
                onPressedChange={(v) => set("showFoldMarks", v)}
                aria-label="Falzmarken anzeigen"
              >
                <Ruler />
              </Toggle>
            </TooltipTrigger>
            <TooltipContent>DIN-5008-Falz- & Lochmarken</TooltipContent>
          </Tooltip>
          <ToggleGroup type="single" variant="outline" size="sm" value={zoomMode} onValueChange={(v) => v && setZoomMode(v as ZoomMode)} aria-label="Zoom">
            <ToggleGroupItem value="fit" className="px-3 text-xs">Einpassen</ToggleGroupItem>
            <ToggleGroupItem value="0.75" className="num px-3 text-xs">75 %</ToggleGroupItem>
            <ToggleGroupItem value="1" className="num px-3 text-xs">100 %</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      {/* Arbeitsfläche */}
      <div
        ref={containerRef}
        className="relative min-h-0 flex-1 overflow-auto"
        style={{
          backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)",
          backgroundSize: "16px 16px",
        }}
      >
        <div className="flex min-h-full min-w-fit items-start justify-center p-6">
          <div className="shrink-0" style={{ width: PAGE_W * zoom }}>
            <div style={{ zoom }}>
              <DocumentPreview
                template={config}
                model={buildRenderModel(config, company, sampleDocument(kind, company))}
                pageClassName={PAGE_SHADOW}
                onPageCount={setPageCount}
              />
            </div>
          </div>
        </div>
        <div className="num pointer-events-none absolute bottom-3 left-3 rounded-md border bg-card/90 px-2 py-1 text-xs text-muted-foreground backdrop-blur">
          DIN A4 · {pageCount === 1 ? "1 Seite" : `${pageCount} Seiten`} · {Math.round(zoom * 100)} %
        </div>
      </div>
    </div>
  );
}
