"use client";

import { useState } from "react";
import { Check, Copy, FileArchive, FileCode2, FileDown, Mail, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/**
 * Versand vorbereiten, wenn Rechnungen von Hand verschickt werden (Proton Mail o. Ä.):
 * 1. Paket mit PDF + XRechnung herunterladen, 2. Betreff und Text kopieren, einfügen, Dateien anhängen.
 * Ist die PDF eine ZUGFeRD-Rechnung, reicht sie allein; die XRechnung kommt nur für Behörden ins Paket.
 */
export function SendDialog({
  documentId,
  number,
  recipient,
  email,
  xml,
  trigger,
}: {
  documentId: string;
  number: string;
  recipient: string;
  email: { subject: string; body: string };
  /** null = Angebot (nur PDF). `zugferd`: PDF enthält die E-Rechnung; `inPackage`: XRechnung liegt im Paket */
  xml: { ready: boolean; errors: number; zugferd?: boolean; inPackage?: boolean } | null;
  trigger: React.ReactNode;
}) {
  const [body, setBody] = useState(email.body);
  const [copied, setCopied] = useState<string | null>(null);
  const withXml = !!xml?.ready && xml.inPackage !== false;
  const files = [`${number}.pdf`, ...(withXml ? [`${number}.xml`] : [])];

  const copy = async (key: string, label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
      toast.success(`${label} kopiert`, { description: "Jetzt in deine E-Mail einfügen." });
    } catch {
      toast.error("Kopieren nicht möglich", { description: "Bitte den Text markieren und mit ⌘C kopieren." });
    }
  };

  return (
    <Dialog onOpenChange={(open) => open && setBody(email.body)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Per E-Mail versenden</DialogTitle>
          <DialogDescription>Paket herunterladen, Text kopieren, in deine E-Mail einfügen und die Dateien anhängen.</DialogDescription>
        </DialogHeader>

        <section className="space-y-3">
          <Step n={1} title="Anhänge" />
          <ul className="space-y-1.5 rounded-lg border bg-muted/30 p-3 text-sm">
            {files.map((f) => (
              <li key={f} className="flex items-center gap-2">
                {f.endsWith(".xml") ? <FileCode2 className="size-4 text-muted-foreground" /> : <FileDown className="size-4 text-muted-foreground" />}
                <span className="num">{f}</span>
                {f.endsWith(".pdf") && xml?.zugferd && <span className="text-xs text-muted-foreground">mit E-Rechnung (ZUGFeRD)</span>}
              </li>
            ))}
            {xml?.zugferd && !withXml && <li className="text-xs text-muted-foreground">Die PDF ist zugleich die E-Rechnung. Eine eigene XML-Datei braucht dein Kunde nicht.</li>}
            {xml && !xml.ready && (
              <li className="flex items-start gap-2 text-xs text-status-open">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> Die E-Rechnung ist noch nicht bereit. Im E-Rechnung-Check steht, was fehlt. Das Paket enthält nur das PDF.
              </li>
            )}
            {withXml && xml.errors > 0 && (
              <li className="flex items-start gap-2 text-xs text-status-open">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> Die Strukturprüfung meldet {xml.errors} {xml.errors === 1 ? "Fehler" : "Fehler"}. Behörden-Portale lehnen die XML dann ab.
              </li>
            )}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild>
              <a href={`/api/dokumente/${documentId}/versandpaket`}>
                <FileArchive /> <span className="sm:hidden">Versand-Paket (.zip)</span>
                <span className="hidden sm:inline">Versand-Paket herunterladen (.zip)</span>
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/dokumente/${documentId}/pdf`}><FileDown /> Nur PDF</a>
            </Button>
            {xml?.ready && (
              <Button variant="outline" size="sm" asChild>
                <a href={`/api/dokumente/${documentId}/xrechnung`}><FileCode2 /> Nur XML</a>
              </Button>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <Step n={2} title="E-Mail" />
          {recipient && (
            <CopyRow label="An" value={recipient} copied={copied === "to"} onCopy={() => copy("to", "Empfänger", recipient)} />
          )}
          <CopyRow label="Betreff" value={email.subject} copied={copied === "subject"} onCopy={() => copy("subject", "Betreff", email.subject)} />
          {/* Höhe nach dem Fenster statt fester Zeilen: Auf kleinen Bildschirmen scrollt der Text im Feld, Dialog und Knöpfe bleiben sichtbar */}
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={11} className="h-[clamp(7rem,28dvh,16rem)] field-sizing-fixed resize-y overflow-y-auto text-sm leading-relaxed" aria-label="E-Mail-Text" />
          {/* Bleibt unten sichtbar, wenn der Dialog auf kleinen Bildschirmen scrollt */}
          <div className="sticky -bottom-4 -mx-4 -mb-4 flex justify-end border-t border-transparent bg-popover px-4 pt-2 pb-4 max-sm:border-border">
            <Button variant="outline" onClick={() => copy("body", "E-Mail-Text", body)}>
              {copied === "body" ? <Check /> : <Mail />} E-Mail-Text kopieren
            </Button>
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}

function Step({ n, title }: { n: number; title: string }) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-medium">
      <span className="num flex size-5 items-center justify-center rounded-full bg-muted text-xs">{n}</span> {title}
    </h3>
  );
}

export function CopyRow({ label, value, copied, onCopy }: { label: string; value: string; copied: boolean; onCopy: () => void }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm">
      <span className="w-14 shrink-0 text-xs text-muted-foreground">{label}</span>
      <span className="min-w-0 flex-1 truncate">{value}</span>
      <Button variant="ghost" size="icon-sm" onClick={onCopy} aria-label={`${label} kopieren`} className={cn(copied && "text-status-paid")}>
        {copied ? <Check /> : <Copy />}
      </Button>
    </div>
  );
}
