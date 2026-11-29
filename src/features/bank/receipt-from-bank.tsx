"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, MoreHorizontal, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { attachReceiptToTransaction, createStatementReceipt } from "./actions";

const ACCEPT = "application/pdf,image/png,image/jpeg,image/webp,.xml";

/**
 * Beleg direkt an einer offenen Abbuchung: hochladen (wie unter Belege, mit Vorschaubild und Analyse), dann mit Betrag
 * und „bezahlt am“ aus dem Umsatz zuordnen. Man bleibt im Bankabgleich; der Beleg wartet unter „Zu prüfen“.
 */
export function ReceiptFromBank({ txId, onIgnore, compact = false }: { txId: string; onIgnore?: () => void; compact?: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"upload" | "statement" | null>(null);

  const done = (ok: boolean, message: string, receiptId?: string) => {
    if (!ok) return void toast.error(message);
    toast.success(message, receiptId ? { action: { label: "Beleg prüfen", onClick: () => router.push(`/belege/${receiptId}`) } } : undefined);
  };

  const upload = async (file: File) => {
    setBusy("upload");
    try {
      const { makeOcrImage, makeThumbnail } = await import("@/lib/client/pdf");
      const xml = file.name.toLowerCase().endsWith(".xml");
      const [thumbnail, ocrImage] = xml ? [null, null] : await Promise.all([makeThumbnail(file), makeOcrImage(file)]);
      const body = new FormData();
      body.set("file", file);
      if (thumbnail) body.set("thumbnail", thumbnail);
      const up = await fetch("/api/belege", { method: "POST", body });
      const json = await up.json();
      if (!up.ok) throw new Error(json.error ?? "Upload fehlgeschlagen");
      // Neu hochgeladen: erst analysieren (Lieferant, Datum, Steuer), dann zuordnen; Doppel: vorhandenen Beleg nehmen
      if (!json.duplicate) {
        const analyse = new FormData();
        if (ocrImage) analyse.set("image", ocrImage, "seite-1.png");
        await fetch(`/api/belege/${json.id}/analyse`, { method: "POST", body: analyse }).catch(() => null);
      }
      const r = await attachReceiptToTransaction(txId, json.id);
      done(r.ok, json.duplicate && r.ok ? `${r.message} (Datei war schon vorhanden)` : r.message, r.ok ? json.id : undefined);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload fehlgeschlagen");
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  };

  const statement = async () => {
    setBusy("statement");
    const r = await createStatementReceipt(txId);
    setBusy(null);
    done(r.ok, r.message, r.ok ? r.data?.receiptId : undefined);
  };

  return (
    <>
      <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} aria-hidden tabIndex={-1} />
      {/* Kompakt (es gibt schon einen Treffervorschlag): Hochladen nur im Menü, damit die Zeile ruhig bleibt */}
      {!compact && (
        <Button variant="outline" size="sm" onClick={() => input.current?.click()} disabled={busy !== null}>
          {busy === "upload" ? <Spinner /> : <Upload />} Beleg hochladen
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8" aria-label="Weitere Aktionen" disabled={busy !== null}>
            {busy ? <Spinner /> : <MoreHorizontal />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {compact && (
            <DropdownMenuItem onSelect={() => input.current?.click()}>
              <Upload /> Anderen Beleg hochladen
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={statement}>
            <FileText /> Kontoauszug genügt
          </DropdownMenuItem>
          {onIgnore && <DropdownMenuItem onSelect={onIgnore}>Ignorieren (privat, Umbuchung)</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
