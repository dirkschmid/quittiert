"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, BadgeCheck, Camera, CheckCircle2, Copy, FileCode2, FileText, ImageIcon, Sparkles, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { trackDemo } from "@/lib/demo-track";

const ACCEPT = ["application/pdf", "image/jpeg", "image/png", "image/webp", "application/xml", "text/xml"];
/** XRechnung kommt oft ohne oder mit wechselndem MIME-Typ – die Endung zählt. Der Server prüft den Inhalt. */
const isXml = (f: File) => /\.xml$/i.test(f.name) || f.type === "application/xml" || f.type === "text/xml";
const accepted = (f: File) => ACCEPT.includes(f.type) || isXml(f);
const MAX = 15 * 1024 * 1024;

type Step = "prepare" | "upload" | "ocr" | "done" | "duplicate" | "error";
type Job = { key: string; file: File; step: Step; id?: string; message?: string; detected?: number; source?: string; format?: string; consistent?: boolean };

const STEP_LABEL: Record<Step, string> = {
  prepare: "Vorschau wird erstellt …",
  upload: "Wird hochgeladen …",
  ocr: "Texterkennung läuft …",
  done: "Fertig",
  duplicate: "Bereits vorhanden",
  error: "Fehler",
};

export function ReceiptUploader() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);

  const update = (key: string, patch: Partial<Job>) => setJobs((js) => js.map((j) => (j.key === key ? { ...j, ...patch } : j)));

  const process = async (job: Job, single: boolean) => {
    const { makeOcrImage, makeThumbnail } = await import("@/lib/client/pdf");
    try {
      // 1. Vorschaubild + ggf. OCR-Bild im Browser rendern (pdf.js / Canvas)
      // E-Rechnung als XML: kein Vorschaubild, keine OCR – der Server liest die Struktur
      const [thumbnail, ocrImage] = isXml(job.file) ? [null, null] : await Promise.all([makeThumbnail(job.file), makeOcrImage(job.file)]);

      // 2. Upload
      update(job.key, { step: "upload" });
      const body = new FormData();
      body.set("file", job.file);
      if (thumbnail) body.set("thumbnail", thumbnail);
      const up = await fetch("/api/belege", { method: "POST", body });
      const upJson = await up.json();
      if (!up.ok) throw new Error(upJson.error ?? "Upload fehlgeschlagen");
      if (upJson.duplicate) {
        update(job.key, { step: "duplicate", id: upJson.id, message: upJson.supplierName ? `Bereits erfasst: ${upJson.supplierName}` : "Diese Datei wurde bereits hochgeladen" });
        return;
      }

      // 3. Analyse (PDF-Textebene oder OCR)
      update(job.key, { step: "ocr", id: upJson.id });
      const analyseBody = new FormData();
      if (ocrImage) analyseBody.set("image", ocrImage, "seite-1.png");
      const an = await fetch(`/api/belege/${upJson.id}/analyse`, { method: "POST", body: analyseBody });
      const anJson = await an.json();
      if (!an.ok) {
        update(job.key, { step: "done", message: `Analyse nicht möglich: ${anJson.error}` });
      } else {
        trackDemo("beleg-hochgeladen");
        update(job.key, { step: "done", detected: anJson.detectedCount, source: anJson.source, format: anJson.format, consistent: anJson.consistent });
      }
      if (single) router.push(`/belege/${upJson.id}`);
    } catch (e) {
      update(job.key, { step: "error", message: e instanceof Error ? e.message : "Unbekannter Fehler" });
    }
  };

  const addFiles = async (list: FileList | File[]) => {
    const files = [...list];
    const next: Job[] = files.map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file, step: "prepare" }));
    for (const j of next) {
      if (!accepted(j.file))
        Object.assign(j, {
          step: "error",
          // iPhone-Fotos aus der Mediathek kommen teils als HEIC – direkt fotografiert liefert iOS JPEG
          message: /heic|heif/i.test(j.file.type) ? "HEIC-Fotos bitte als JPG teilen oder direkt mit der Kamera aufnehmen" : "Nur PDF, JPG, PNG, WebP oder XRechnung (XML)",
        });
      else if (j.file.size > MAX) Object.assign(j, { step: "error", message: "Größer als 15 MB" });
    }
    setJobs((js) => [...next, ...js]);
    const valid = next.filter((j) => j.step === "prepare");
    // nacheinander verarbeiten – OCR läuft serverseitig ohnehin seriell
    for (const j of valid) await process(j, valid.length === 1 && files.length === 1);
  };

  return (
    <div className="space-y-6">
      {/* Smartphone: Kassenbon direkt mit der Rückkamera fotografieren */}
      <div className="md:hidden">
        <Button type="button" size="lg" className="h-12 w-full" onClick={() => cameraRef.current?.click()}>
          <Camera /> Beleg fotografieren
        </Button>
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "group flex w-full flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed bg-card px-6 py-10 text-center transition-all md:py-16",
          dragging ? "scale-[1.01] border-brand bg-brand/5" : "hover:border-ring hover:bg-accent/40",
        )}
      >
        <div className={cn("flex size-14 items-center justify-center rounded-xl border bg-background transition-transform", dragging && "scale-110")}>
          <UploadCloud className={cn("size-6 text-muted-foreground", dragging && "text-brand")} />
        </div>
        <div>
          <p className="text-base font-semibold">
            {dragging ? "Jetzt loslassen" : <><span className="md:hidden">Foto oder Datei wählen</span><span className="hidden md:inline">Zieh deine Belege hierher</span></>}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            <span className="md:hidden">Tippen öffnet Kamera, Fotos und Dateien. Gern mehrere auf einmal.</span>
            <span className="hidden md:inline">oder klick, um Dateien auszuwählen. Gern mehrere auf einmal.</span>
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1">
            <FileText className="size-3" /> PDF, JPG, PNG, WebP bis 15 MB
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1">
            <FileCode2 className="size-3" /> E-Rechnungen: XRechnung (XML), ZUGFeRD
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1">
            <Sparkles className="size-3" /> Lieferant, Datum und Beträge werden erkannt
          </span>
        </div>
        <input
          ref={inputRef}
          type="file"
          // image/* statt einzelner Bildtypen: Auf dem Smartphone bietet das System dann auch die Kamera an
          accept="image/*,application/pdf,.xml,application/xml,text/xml"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </button>

      {jobs.length > 0 && (
        <Card className="divide-y py-0 shadow-none">
          {jobs.map((j) => (
            <div key={j.key} className="flex items-center gap-3 px-6 py-3.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-background text-muted-foreground">
                {isXml(j.file) ? <FileCode2 className="size-4" /> : j.file.type === "application/pdf" ? <FileText className="size-4" /> : <ImageIcon className="size-4" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{j.file.name}</p>
                <p className={cn("text-xs", j.step === "error" ? "text-status-overdue" : "text-muted-foreground")}>
                  {j.message ??
                    (j.step === "done"
                      ? j.source === "einvoice"
                        ? `${j.format} · ${j.consistent ? "100 % verifiziert ausgelesen" : "ausgelesen, Summen bitte prüfen"}`
                        : `${j.detected ?? 0} Felder erkannt · ${j.source === "pdf-text" ? "PDF-Textebene" : "OCR"}`
                      : j.step === "ocr" && isXml(j.file)
                        ? "E-Rechnung wird gelesen …"
                        : STEP_LABEL[j.step])}
                </p>
              </div>
              {["prepare", "upload", "ocr"].includes(j.step) && <Spinner className="text-muted-foreground" />}
              {j.step === "done" && (j.source === "einvoice" ? <BadgeCheck className="size-4 text-status-paid" aria-label="E-Rechnung" /> : <CheckCircle2 className="size-4 text-status-paid" />)}
              {j.step === "duplicate" && <Copy className="size-4 text-status-open" />}
              {j.step === "error" && <AlertCircle className="size-4 text-status-overdue" />}
              {j.id && (j.step === "done" || j.step === "duplicate") && (
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/belege/${j.id}`}>
                    {j.step === "duplicate" ? "Öffnen" : "Prüfen"} <ArrowRight />
                  </Link>
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
