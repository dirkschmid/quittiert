"use client";

import { Button } from "@/components/ui/button";
import { useRef, useState } from "react";
import { GuideLink } from "@/features/guides/guide-link";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleAlert, FileUp, Landmark, Columns3 } from "lucide-react";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/spinner";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { trackDemo } from "@/lib/demo-track";
import type { BankCsvLayout } from "@/lib/bank-import";
import { MappingDialog, type ImportResponse } from "./mapping-dialog";

type Result = { name: string; ok: boolean; text: string; file?: File; importId?: string; csv?: boolean; imported?: number; layout?: BankCsvLayout | null };

const describe = (json: ImportResponse) => {
  const period = json.period ? ` · ${formatDate(json.period.from)} – ${formatDate(json.period.to)}` : "";
  return `${json.format}${period} · ${json.imported} neu${json.duplicates ? `, ${json.duplicates} bereits vorhanden` : ""}${json.skipped ? `, ${json.skipped} übersprungen` : ""}${json.warnings?.length ? ` · ${json.warnings.join(" · ")}` : ""}`;
};

/**
 * Kontoauszüge per Drag & Drop importieren (CAMT.053, Bank-CSV). Unbekannte CSV-Formate öffnen „Spalten zuordnen“;
 * nach einem CSV-Import lässt sich die Zuordnung prüfen und der Import dabei ersetzen.
 */
export function ImportDropzone({ compact }: { compact?: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const mapInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  // Dateien, die zugeordnet werden müssen (nacheinander), und der Import, den eine Prüfung ersetzt
  const [queue, setQueue] = useState<File[]>([]);
  const [replace, setReplace] = useState<{ importId: string; layout: BankCsvLayout | null } | null>(null);

  const upload = async (files: File[]) => {
    setBusy(true);
    const out: Result[] = [];
    const unknown: File[] = [];
    for (const file of files) {
      const body = new FormData();
      body.set("file", file);
      try {
        const res = await fetch("/api/bankabgleich/import", { method: "POST", body });
        const json = await res.json();
        if (!res.ok) {
          if (json.needsMapping) {
            unknown.push(file);
            continue;
          }
          throw new Error(json.error);
        }
        out.push({ name: file.name, ok: true, text: describe(json), file, importId: json.importId, csv: json.csv, imported: json.imported, layout: json.layout });
        trackDemo("bankimport");
        toast.success(`${json.imported} Umsätze importiert`, { description: `${file.name} · ${json.format}` });
      } catch (e) {
        out.push({ name: file.name, ok: false, text: e instanceof Error ? e.message : "Import fehlgeschlagen" });
        toast.error("Import fehlgeschlagen", { description: `${file.name}: ${e instanceof Error ? e.message : ""}` });
      }
    }
    setResults(out);
    setReplace(null);
    setQueue(unknown);
    setBusy(false);
    router.refresh();
  };

  const imported = (json: ImportResponse, file: File) => {
    trackDemo("bankimport");
    toast.success(`${json.imported} Umsätze importiert`, { description: `${file.name}${json.profile ? ` · Bankprofil „${json.profile}“ gemerkt` : ""}` });
    setResults((r) => [...r.filter((x) => x.importId !== replace?.importId && x.name !== file.name), { name: file.name, ok: true, text: describe(json), file, importId: json.importId, csv: true, imported: json.imported, layout: json.layout }]);
    setReplace(null);
    setQueue((q) => q.slice(1));
    router.refresh();
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length) upload([...e.dataTransfer.files]);
        }}
        disabled={busy}
        className={cn(
          "flex w-full items-center gap-4 rounded-xl border-2 border-dashed bg-card text-left transition-all duration-200",
          compact ? "px-6 py-4" : "flex-col px-6 py-16 text-center",
          dragging ? "scale-[1.01] border-brand bg-brand/5" : "hover:border-ring hover:bg-accent/40",
        )}
      >
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-background">
          {busy ? <Spinner className="size-4" /> : compact ? <FileUp className="size-4 text-muted-foreground" /> : <Landmark className="size-5 text-muted-foreground" />}
        </div>
        <div className="min-w-0">
          <p className={cn("font-semibold", compact ? "text-sm" : "text-base")}>{busy ? "Lese Umsätze ein …" : dragging ? "Jetzt loslassen" : <><span className="md:hidden">Kontoauszug auswählen</span><span className="max-md:hidden">Zieh deinen Kontoauszug hierher oder klick zum Auswählen</span></>}</p>
          <p className={cn("text-muted-foreground", compact ? "text-xs" : "mx-auto mt-1 max-w-md text-sm")}>
            CSV oder CAMT.053 aus deinem Online-Banking{compact ? ". Doppelt hochladen ist kein Problem." : ", von jeder Bank. Kennt quittiert das Format nicht, ordnest du die Spalten einmal zu. Doppelt hochladen ist kein Problem."}
          </p>
        </div>
        <input
          ref={input}
          type="file"
          accept=".csv,.txt,.xml,text/csv,application/xml,text/xml"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) upload([...e.target.files]);
            e.target.value = "";
          }}
        />
      </button>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <GuideLink slug="bankabgleich" />
        <Button type="button" variant="outline" size="sm" onClick={() => mapInput.current?.click()}>
          <Columns3 /> Spalten selbst zuordnen
        </Button>
        <input
          ref={mapInput}
          type="file"
          accept=".csv,.txt,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              setReplace(null);
              setQueue([f]);
            }
            e.target.value = "";
          }}
        />
      </div>
      {results.length > 0 && (
        <ul className="space-y-1">
          {results.map((r) => (
            <li key={r.importId ?? r.name} className={cn("flex items-start gap-2 text-xs", r.ok ? "text-muted-foreground" : "text-status-overdue")}>
              {r.ok ? <CheckCircle2 className="mt-px size-3.5 shrink-0 text-status-paid" /> : <CircleAlert className="mt-px size-3.5 shrink-0" />}
              <span className="min-w-0 flex-1">
                <span className="font-medium text-foreground">{r.name}</span> – {r.text}
              </span>
              {/* Nur wenn der Import etwas gebracht hat: Ersetzen trifft sonst nichts */}
              {r.ok && r.csv && !!r.imported && r.file && r.importId && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setReplace({ importId: r.importId!, layout: r.layout ?? null });
                    setQueue([r.file!]);
                  }}
                >
                  <Columns3 /> Zuordnung prüfen
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <MappingDialog
        file={queue[0] ?? null}
        replaceImportId={replace?.importId ?? null}
        initialLayout={replace?.layout ?? null}
        onClose={() => {
          setReplace(null);
          setQueue((q) => q.slice(1));
        }}
        onImported={imported}
      />
    </div>
  );
}
