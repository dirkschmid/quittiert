"use client";

import { useCallback, useEffect, useState } from "react";
import { FileDown, Share, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { DocumentViewer } from "@/features/receipts/document-viewer";
import { fileNameFromDisposition, isStandalone, standaloneFileUrl } from "@/lib/client/standalone-files";

type Opened = { url: string; state: "loading" } | { url: string; state: "ready"; file: File; blobUrl: string } | { url: string; state: "error"; message: string };

const sizeLabel = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toLocaleString("de-DE", { maximumFractionDigits: 1 })} MB`);

/**
 * Vom Homescreen gestartet (iPhone, Android): Dateien der App (PDF, XML, ZIP, CSV) öffnen nicht im App-Fenster,
 * aus dem es dort keinen Weg zurück gibt, sondern in einer eigenen Ansicht mit „Schließen“ und „Teilen“. Teilen
 * öffnet das Menü des Telefons (In Dateien sichern, Mail, AirDrop). Ein Klick-Abfänger für alle Links der App.
 * Im normalen Browser ändert sich nichts.
 */
export function StandaloneFileLinks() {
  const [opened, setOpened] = useState<Opened | null>(null);

  const open = useCallback(async (url: string) => {
    setOpened({ url, state: "loading" });
    try {
      const res = await fetch(url);
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error ?? `Datei nicht verfügbar (${res.status})`);
      }
      const blob = await res.blob();
      const name = fileNameFromDisposition(res.headers.get("Content-Disposition"), new URL(url).pathname.split("/").pop() || "Datei");
      const file = new File([blob], name, { type: blob.type || res.headers.get("Content-Type") || "application/octet-stream" });
      setOpened((o) => (o?.url === url ? { url, state: "ready", file, blobUrl: URL.createObjectURL(file) } : o));
    } catch (e) {
      setOpened((o) => (o?.url === url ? { url, state: "error", message: e instanceof Error ? e.message : "Datei nicht verfügbar" } : o));
    }
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!isStandalone(window)) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      const target = standaloneFileUrl(a.getAttribute("href") ?? "", window.location.origin);
      if (!target) return;
      e.preventDefault();
      void open(target);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [open]);

  // Blob-Adresse wieder freigeben, wenn die Ansicht schließt oder wechselt
  useEffect(() => {
    const blobUrl = opened?.state === "ready" ? opened.blobUrl : null;
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [opened]);

  // Teilen muss direkt im Klick passieren (iOS verlangt eine frische Nutzeraktion), deshalb ist die Datei schon geladen
  const share = async () => {
    if (opened?.state !== "ready") return;
    const data = { files: [opened.file], title: opened.file.name };
    if (navigator.canShare?.(data)) {
      try {
        await navigator.share(data);
      } catch (e) {
        if (e instanceof Error && e.name !== "AbortError") toast.error("Teilen nicht möglich", { description: e.message });
      }
    } else {
      window.open(opened.url, "_blank", "noopener");
    }
  };

  const file = opened?.state === "ready" ? opened.file : null;
  const isPdf = file?.type === "application/pdf";

  return (
    <Dialog open={!!opened} onOpenChange={(o) => !o && setOpened(null)}>
      <DialogContent showCloseButton={false} className="flex h-[100dvh] max-h-[100dvh] w-full max-w-none flex-col gap-0 rounded-none p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:h-[90dvh] sm:max-w-3xl sm:rounded-xl">
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <Button variant="ghost" size="icon" aria-label="Schließen" onClick={() => setOpened(null)}>
            <X />
          </Button>
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-sm">{file?.name ?? "Datei"}</DialogTitle>
            <DialogDescription className="text-xs">{file ? sizeLabel(file.size) : opened?.state === "error" ? "Nicht geladen" : "Wird geladen …"}</DialogDescription>
          </div>
          <Button size="sm" onClick={share} disabled={!file}>
            <Share /> Teilen
          </Button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          {opened?.state === "loading" && (
            <div className="flex flex-1 items-center justify-center">
              <Spinner />
            </div>
          )}
          {opened?.state === "error" && <p className="p-6 text-sm text-status-overdue">{opened.message}</p>}
          {opened?.state === "ready" &&
            (isPdf ? (
              <DocumentViewer src={opened.blobUrl} mime="application/pdf" available hideDownload />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-sm">
                <FileDown className="size-8 text-muted-foreground" />
                <p className="font-medium">{opened.file.name}</p>
                <p className="max-w-xs text-muted-foreground">Mit „Teilen“ sicherst du die Datei in „Dateien“ oder schickst sie per Mail weiter.</p>
              </div>
            ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
