"use client";

/* eslint-disable @next/next/no-img-element -- Original-Beleg aus geschützter API-Route, keine Optimierung gewünscht */
import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { ChevronLeft, ChevronRight, Download, FileX2, Maximize, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { openPdf, startPageRender } from "@/lib/client/pdf";

const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5, 2, 3];

/** Beleg-Viewer: PDF (pdf.js, seitenweise) oder Bild, mit Zoom, Einpassen und 90°-Drehung. */
export function DocumentViewer({ src, mime, available, emptyNote, hideDownload }: { src: string; mime: string; available: boolean; emptyNote?: { title: string; text: string }; /** eigener Teilen-Knopf außen (Datei-Ansicht vom Homescreen) */ hideDownload?: boolean }) {
  const isPdf = mime === "application/pdf";
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderRef = useRef<RenderTask | null>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [fitScale, setFitScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(available);

  // PDF laden
  useEffect(() => {
    if (!isPdf || !available) return;
    let cancelled = false;
    openPdf(src)
      .then((doc) => {
        if (cancelled) return void doc.loadingTask.destroy();
        setPdf(doc);
      })
      .catch(() => setError("PDF konnte nicht geladen werden"));
    return () => {
      cancelled = true;
    };
  }, [src, isPdf, available]);

  useEffect(() => () => void pdf?.loadingTask.destroy(), [pdf]);

  // Natürliche Größe der aktuellen Seite (für „Einpassen“)
  useEffect(() => {
    if (!pdf) return;
    pdf.getPage(page).then((p) => {
      const vp = p.getViewport({ scale: 1, rotation: (p.rotate + rotation) % 360 });
      setNatural({ w: vp.width, h: vp.height });
    });
  }, [pdf, page, rotation]);

  // Einpassen: Breite des Containers
  const computeFit = useCallback(() => {
    const el = containerRef.current;
    if (!el || !natural) return;
    // PDF-Maße kommen bereits gedreht von pdf.js, Bildmaße nicht
    const swap = !isPdf && rotation % 180 !== 0;
    const nw = swap ? natural.h : natural.w;
    const nh = swap ? natural.w : natural.h;
    const w = el.clientWidth - 48;
    const h = el.clientHeight - 48;
    // Breite füllen, Höhe darf bis 60 % überstehen (Scrollen ist bei hohen Belegen angenehmer als Mini-Ansicht)
    setFitScale(Math.max(0.1, Math.min(w / nw, (h / nh) * 1.6, 3)));
  }, [natural, isPdf, rotation]);

  useEffect(() => {
    computeFit();
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(computeFit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [computeFit]);

  const scale = zoom === "fit" ? fitScale : zoom;

  // PDF-Seite rendern – laufende Aufträge werden abgebrochen UND abgewartet,
  // bevor ein neuer startet (pdf.js erlaubt pro Canvas nur einen Render-Vorgang).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!pdf || !canvas) return;
    let cancelled = false;
    (async () => {
      const previous = renderRef.current;
      if (previous) {
        previous.cancel();
        await previous.promise.catch(() => {});
      }
      if (cancelled) return;
      const p = await pdf.getPage(page);
      if (cancelled) return;
      const task = startPageRender(p, canvas, scale, rotation);
      renderRef.current = task;
      await task.promise;
      if (renderRef.current === task) renderRef.current = null;
      if (!cancelled) setLoading(false);
    })().catch((e) => {
      if (e?.name === "RenderingCancelledException") return;
      console.error("PDF-Rendering fehlgeschlagen", e);
      setError("Seite konnte nicht dargestellt werden");
    });
    return () => {
      cancelled = true;
      renderRef.current?.cancel();
    };
  }, [pdf, page, scale, rotation]);

  const step = (dir: 1 | -1) => {
    const current = scale;
    const next = dir > 0 ? ZOOM_STEPS.find((z) => z > current + 0.001) : [...ZOOM_STEPS].reverse().find((z) => z < current - 0.001);
    if (next) setZoom(next);
  };

  const rotated = rotation % 180 !== 0;

  return (
    <div className="flex h-full min-h-0 flex-col bg-muted/50 dark:bg-background">
      <div className="flex h-12 shrink-0 items-center gap-1 border-b bg-card px-3">
        <ToolButton label="Verkleinern" onClick={() => step(-1)} disabled={!available}>
          <ZoomOut />
        </ToolButton>
        <span className="num w-12 text-center text-xs text-muted-foreground">{Math.round(scale * 100)} %</span>
        <ToolButton label="Vergrößern" onClick={() => step(1)} disabled={!available}>
          <ZoomIn />
        </ToolButton>
        <ToolButton label="Einpassen" onClick={() => setZoom("fit")} disabled={!available} active={zoom === "fit"}>
          <Maximize />
        </ToolButton>
        <ToolButton label="90° drehen" onClick={() => setRotation((r) => (r + 90) % 360)} disabled={!available}>
          <RotateCw />
        </ToolButton>
        {isPdf && pdf && pdf.numPages > 1 && (
          <div className="ml-2 flex items-center gap-1">
            <ToolButton label="Vorherige Seite" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
              <ChevronLeft />
            </ToolButton>
            <span className="num text-xs text-muted-foreground">
              {page} / {pdf.numPages}
            </span>
            <ToolButton label="Nächste Seite" onClick={() => setPage((p) => Math.min(pdf.numPages, p + 1))} disabled={page >= pdf.numPages}>
              <ChevronRight />
            </ToolButton>
          </div>
        )}
        {available && !hideDownload && (
          <Button variant="outline" size="sm" className="ml-auto" asChild>
            <a href={`${src}?download`}>
              <Download /> Original
            </a>
          </Button>
        )}
      </div>

      <div
        ref={containerRef}
        tabIndex={0}
        role="region"
        aria-label="Beleg, scrollbar"
        className="relative min-h-0 flex-1 overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        style={{ backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)", backgroundSize: "16px 16px" }}
      >
        {!available ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-sm text-muted-foreground">
            <FileX2 className="size-8" />
            <p className="font-medium text-foreground">{emptyNote?.title ?? "Keine Datei hinterlegt"}</p>
            <p>{emptyNote?.text ?? "Dieser Beleg stammt aus den Demo-Daten."}</p>
          </div>
        ) : error ? (
          <div className="flex h-full items-center justify-center p-8 text-sm text-status-overdue">{error}</div>
        ) : (
          <div className="flex min-h-full min-w-fit items-start justify-center p-6">
            {loading && isPdf && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Spinner className="size-5" />
              </div>
            )}
            {isPdf ? (
              <canvas ref={canvasRef} className="bg-white shadow-[0_8px_24px_-6px_rgba(15,23,42,0.18)] ring-1 ring-black/5" />
            ) : (
              <div
                className="shrink-0"
                style={
                  natural
                    ? { width: (rotated ? natural.h : natural.w) * scale, height: (rotated ? natural.w : natural.h) * scale, position: "relative" }
                    : undefined
                }
              >
                <img
                  src={src}
                  alt="Beleg"
                  onLoad={(e) => {
                    setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight });
                    setLoading(false);
                  }}
                  onError={() => setError("Bild konnte nicht geladen werden")}
                  className="max-w-none bg-white shadow-[0_8px_24px_-6px_rgba(15,23,42,0.18)] ring-1 ring-black/5"
                  style={
                    natural
                      ? {
                          width: natural.w * scale,
                          height: natural.h * scale,
                          position: "absolute",
                          left: "50%",
                          top: "50%",
                          transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
                        }
                      : { visibility: "hidden" }
                  }
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ToolButton({ label, onClick, disabled, active, children }: { label: string; onClick: () => void; disabled?: boolean; active?: boolean; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant={active ? "secondary" : "ghost"} size="icon" className="size-8" onClick={onClick} disabled={disabled} aria-label={label}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
