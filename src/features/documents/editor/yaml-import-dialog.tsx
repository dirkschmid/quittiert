"use client";

import { leavePage } from "@/components/unsaved-changes";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ClipboardCopy, FileUp, TriangleAlert, UserPlus, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, formatDate } from "@/lib/format";
import { QUOTE_YAML_SPEC } from "@/lib/quote-yaml-spec";
import { importYamlQuote, previewYamlQuote } from "../yaml-import";
import type { YamlPreview } from "../yaml-draft";

/**
 * Angebot aus YAML (z. B. im Chat mit Claude erstellt): einfügen oder Datei wählen → prüfen → Entwurf anlegen.
 * Die Prüfung zeigt vorab, ob der Kunde gefunden oder neu angelegt wird und was übernommen wird.
 */
export function YamlImportDialog({ trigger, blocks = [] }: { trigger: React.ReactNode; blocks?: { key: string; title: string }[] }) {
  const router = useRouter();
  const [source, setSource] = useState("");
  const [preview, setPreview] = useState<YamlPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, startCheck] = useTransition();
  const [importing, startImport] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const check = (text: string) =>
    startCheck(async () => {
      const res = await previewYamlQuote(text);
      if (res.ok && res.data) {
        setPreview(res.data);
        setError(null);
      } else {
        setPreview(null);
        setError(res.message);
      }
    });

  const change = (text: string) => {
    setSource(text);
    setPreview(null);
    setError(null);
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 200_000) return setError("Die Datei ist zu groß (max. 200 KB).");
    const text = await file.text();
    change(text);
    check(text);
  };

  const run = () =>
    startImport(async () => {
      const res = await importYamlQuote(source);
      if (res.ok && res.data) {
        toast.success(res.message);
        router.push(`${res.data.kind === "INVOICE" ? "/rechnungen" : "/angebote"}/${res.data.id}`);
      } else {
        setError(res.message);
        toast.error("Import nicht möglich", { description: res.message });
      }
    });

  const copySpec = async () => {
    try {
      // Eigene Textbausteine anhängen, damit Claude die richtigen Kürzel nennt
      const list = blocks.length ? `\n\n## Meine Textbausteine (für konditionen.bausteine)\n${blocks.map((b) => `- ${b.key}: ${b.title}`).join("\n")}\n` : "";
      await navigator.clipboard.writeText(QUOTE_YAML_SPEC + list);
      toast.success("Format kopiert", { description: "Am Anfang des Chats einfügen: Beschreibung, Regeln und Beispiel." });
    } catch {
      toast.error("Kopieren nicht möglich", { description: "Die Beschreibung steht in docs/angebot-yaml.md." });
    }
  };

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) return;
        setPreview(null);
        setError(null);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Aus YAML importieren</DialogTitle>
          <DialogDescription>
            YAML einfügen oder eine .yaml-Datei wählen. Angebot oder Rechnung (art), einfach mit positionen oder gegliedert mit Teilen; danach kannst du alles im Editor anpassen.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Textarea
            value={source}
            onChange={(e) => change(e.target.value)}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              if (text && !source.trim()) {
                e.preventDefault();
                change(text);
                check(text);
              }
            }}
            rows={preview ? 5 : 12}
            spellCheck={false}
            placeholder={"format: 3\nart: angebot\nkunde: { kuerzel: VMU }\nbetreff: …\npositionen:\n  - { leistung: Konzept, pauschale: 900 }"}
            className="num max-h-[40vh] font-mono text-xs leading-relaxed"
            aria-label="YAML"
          />
          <div className="flex flex-wrap items-center gap-2">
            <input ref={fileRef} type="file" accept=".yaml,.yml,text/yaml,application/yaml,text/plain" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <FileUp /> Datei wählen
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={copySpec}>
              <ClipboardCopy /> Format für KI-Assistenten kopieren
            </Button>
            <Button type="button" variant="secondary" size="sm" className="ml-auto" onClick={() => check(source)} disabled={checking || !source.trim()}>
              {checking ? <Spinner /> : <Check />} Prüfen
            </Button>
          </div>
        </div>

        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" /> <span className="whitespace-pre-line">{error}</span>
          </p>
        )}

        {preview && <PreviewSummary p={preview} />}

        <DialogFooter>
          <Button onClick={() => leavePage(run)} disabled={!preview || importing}>
            {importing && <Spinner />} {preview?.kind === "INVOICE" ? "Rechnungsentwurf anlegen" : "Angebotsentwurf anlegen"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PreviewSummary({ p }: { p: YamlPreview }) {
  const lists = [
    p.lists.costNotes && `${p.lists.costNotes} Kostenhinweis${p.lists.costNotes === 1 ? "" : "e"}`,
    p.lists.conditions && `${p.lists.conditions} Kondition${p.lists.conditions === 1 ? "" : "en"}`,
    p.lists.notIncluded && `${p.lists.notIncluded} × nicht enthalten`,
  ].filter(Boolean);
  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {p.customer.status === "found" ? <UserRound className="size-4 text-muted-foreground" /> : <UserPlus className="size-4 text-status-open" />}
        <span className="font-medium">{p.customer.label}</span>
        {p.customer.status === "found" ? (
          <Badge variant="secondary" className="num font-normal">
            {p.customer.customerNumber}
          </Badge>
        ) : (
          <Badge variant="outline" className="font-normal">
            wird neu angelegt
          </Badge>
        )}
        <span className="num ml-auto font-medium">{p.kind === "INVOICE" ? `${formatCurrency(p.net)} netto` : p.net > 0 || p.summary.estMax === 0 ? `${formatCurrency(p.net)} netto verbindlich` : "keine verbindliche Summe"}</span>
      </div>
      <p className="text-xs text-muted-foreground">
        {p.kind === "INVOICE" ? "Rechnung" : "Angebot"}
        {p.reference && ` zu ${p.reference}`}
        {p.period && ` · Leistung ${formatDate(p.period.start)}${p.period.end !== p.period.start ? ` bis ${formatDate(p.period.end)}` : ""}`}
      </p>
      {p.subject && <p className="text-muted-foreground">{p.subject}</p>}
      <ul className="space-y-1.5">
        {p.parts.map((part, i) => (
          <li key={`${part.key}-${i}`}>
            {(part.key || part.title) && (
              <p className="text-xs font-medium text-muted-foreground">
                <span className="num mr-1.5">{part.key}</span>
                {part.title}
              </p>
            )}
            <ul className="mt-0.5 flex flex-wrap gap-1.5">
              {part.sections.map((s) => (
                <li key={s.key}>
                  <Badge variant="outline" className="gap-1 font-normal">
                    <span className="num font-medium">{s.key}</span> {s.title} · {s.items}
                    {s.kind === "richtwert" || (s.kind === "fest" && s.estimate) ? <span className="text-muted-foreground">· Richtwert</span> : null}
                    {s.kind === "option" && <span className="text-muted-foreground">· Option</span>}
                    {s.kind === "recurring" && <span className="text-muted-foreground">· laufend</span>}
                  </Badge>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {(p.summary.estMax > 0 || p.summary.options.length > 0 || p.summary.recurring.length > 0) && (
        <p className="num text-xs text-muted-foreground">
          {[
            p.summary.estMax > 0 && `Richtwerte ${formatCurrency(p.summary.estMin)} bis ${formatCurrency(p.summary.estMax)}`,
            ...p.summary.options.map((o) => `Option ${o.title} ${formatCurrency(o.amount)}${o.cycle === "MONTH" ? " pro Monat" : o.cycle === "YEAR" ? " pro Jahr" : ""}`),
            ...p.summary.recurring.map((o) => `Laufend ${o.title} ${formatCurrency(o.amount)}${o.cycle === "MONTH" ? " pro Monat" : " pro Jahr"}`),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        {p.items} Positionen{p.estimates > 0 && `, davon ${p.estimates} unverbindliche Richtwerte (nicht in der Summe)`}
        {lists.length > 0 && ` · ${lists.join(" · ")}`}
      </p>
      {p.info.length > 0 && (
        <ul className="space-y-1 border-t pt-2 text-xs text-muted-foreground">
          {p.info.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}
      {p.warnings.length > 0 && (
        <ul className="space-y-1 border-t pt-2 text-xs text-status-open">
          {p.warnings.map((w, i) => (
            <li key={i} className="flex items-start gap-1.5">
              <TriangleAlert className="mt-0.5 size-3 shrink-0" /> {w}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
