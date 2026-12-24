"use client";

import { useEffect, useMemo, useState } from "react";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Disclosure } from "@/components/disclosure";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { inspectBankCsv, parseCsvWithMapping, type CsvMapping, type SingleField } from "@/lib/bank-import/csv";
import { decodeText, type DateOrder, type DecimalMark, type TextEncodingChoice } from "@/lib/bank-import/normalize";
import type { BankCsvLayout } from "@/lib/bank-import";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Ergebnis der Import-Route, wie es die Dropzone anzeigt. */
export type ImportResponse = {
  importId: string;
  format: string;
  csv: boolean;
  total: number;
  imported: number;
  duplicates: number;
  skipped: number;
  warnings: string[];
  period: { from: string; to: string } | null;
  profile: string | null;
  /** Zuordnung aus Bankprofil oder eigener Zuordnung; null = automatisch erkannt */
  layout: BankCsvLayout | null;
};

const NONE = "-";
const DELIMITER_LABEL: Record<string, string> = { ";": "Semikolon ;", ",": "Komma ,", "\t": "Tabulator", "|": "Senkrechter Strich |" };
const DATE_LABEL: Record<Exclude<DateOrder, "auto">, string> = { dmy: "Tag zuerst (31.12.2026)", mdy: "Monat zuerst (12/31/2026)", ymd: "Jahr zuerst (2026-12-31)" };
const DECIMAL_LABEL: Record<Exclude<DecimalMark, "auto">, string> = { ",": "Komma (1.234,56)", ".": "Punkt (1,234.56)" };

/** Felder in der Reihenfolge der Ansicht; Pflichtfelder zuerst */
const FIELDS: { key: SingleField | "purpose" | "purpose2"; label: string; hint?: string }[] = [
  { key: "date", label: "Buchungsdatum" },
  { key: "name", label: "Name der Gegenseite", hint: "Auftraggeber oder Empfänger" },
  { key: "purpose", label: "Verwendungszweck" },
  { key: "purpose2", label: "Weiterer Text", hint: "wird an den Verwendungszweck angehängt" },
  { key: "iban", label: "IBAN der Gegenseite" },
  { key: "valueDate", label: "Valutadatum" },
  { key: "reference", label: "Referenz", hint: "z. B. End-to-End-ID" },
];

/**
 * Spalten zuordnen: für CSV-Formate, die quittiert nicht kennt, oder zum Prüfen einer erkannten Zuordnung.
 * Liest die Datei im Browser und zeigt die ersten Umsätze, bevor etwas importiert wird. Auf Wunsch merkt sich
 * quittiert die Zuordnung als Bankprofil und erkennt das Format beim nächsten Mal an der Kopfzeile.
 */
export function MappingDialog({
  file,
  replaceImportId,
  initialLayout,
  onClose,
  onImported,
}: {
  file: File | null;
  /** „Zuordnung prüfen“: dieser Import wird ersetzt */
  replaceImportId?: string | null;
  /** Zuordnung, mit der die Datei gelesen wurde (Bankprofil); sonst schlägt quittiert selbst vor */
  initialLayout?: BankCsvLayout | null;
  onClose: () => void;
  onImported: (r: ImportResponse, file: File) => void;
}) {
  // Die Datei einmal lesen; das Formular startet erst mit fertigen Bytes (und neu für jede Datei)
  const [loaded, setLoaded] = useState<{ file: File; bytes: Uint8Array } | null>(null);
  useEffect(() => {
    if (!file) return;
    let alive = true;
    void file.arrayBuffer().then((b) => alive && setLoaded({ file, bytes: new Uint8Array(b) }));
    return () => {
      alive = false;
    };
  }, [file]);
  const ready = !!file && loaded?.file === file;

  return (
    <Dialog open={!!file} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] gap-5 overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{replaceImportId ? "Zuordnung prüfen" : "Spalten zuordnen"}</DialogTitle>
          <DialogDescription>
            {replaceImportId
              ? "So hat quittiert die Datei gelesen. Stimmt etwas nicht, änderst du hier die Zuordnung; der Import wird dann ersetzt."
              : "Dieses Format kennt quittiert noch nicht. Sag einmal, welche Spalte was ist. Mit „Als Bankprofil merken“ geht es beim nächsten Import von selbst."}
          </DialogDescription>
        </DialogHeader>
        {ready ? (
          <MappingForm key={`${file.name}-${file.size}-${file.lastModified}-${replaceImportId ?? ""}`} file={file} bytes={loaded.bytes} initialLayout={initialLayout ?? null} replaceImportId={replaceImportId ?? null} onClose={onClose} onImported={onImported} />
        ) : (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

const emptyMapping = (): CsvMapping => ({ columns: { date: null, purpose: [] }, dateOrder: "auto", decimal: "auto" });

function MappingForm({
  file,
  bytes,
  initialLayout,
  replaceImportId,
  onClose,
  onImported,
}: {
  file: File;
  bytes: Uint8Array;
  initialLayout: BankCsvLayout | null;
  replaceImportId: string | null;
  onClose: () => void;
  onImported: (r: ImportResponse, file: File) => void;
}) {
  const [encoding, setEncoding] = useState<TextEncodingChoice>(initialLayout?.settings.encoding ?? "auto");
  const [delimiter, setDelimiter] = useState<string | null>(initialLayout?.settings.delimiter ?? null);
  const [headerRow, setHeaderRow] = useState<number | null>(initialLayout?.settings.headerRow ?? null);
  const textFor = (enc: TextEncodingChoice) => decodeText(bytes, enc).replace(/^\uFEFF/, "");
  const text = useMemo(() => textFor(encoding), [bytes, encoding]); // eslint-disable-line react-hooks/exhaustive-deps
  const inspect = (t: string, d: string | null, h: number | null) => inspectBankCsv(t, { ...(d ? { delimiter: d } : {}), ...(h !== null ? { headerRow: h } : {}) });
  const ins = useMemo(() => inspect(text, delimiter, headerRow), [text, delimiter, headerRow]);

  // Anfangs: Zuordnung des Bankprofils, sonst der Vorschlag aus bekannten Spaltennamen
  const [mapping, setMapping] = useState<CsvMapping>(() => initialLayout?.mapping ?? ins.mapping ?? emptyMapping());
  const [split, setSplit] = useState(() => mapping.columns.amount == null && mapping.columns.debit != null);
  const [remember, setRemember] = useState(true);
  const [profileName, setProfileName] = useState(() =>
    ins.format !== "CSV" ? ins.format.replace(/ \(CSV\)$/, "") : file.name.replace(/\.[^.]+$/, "").replace(/[_-]?\d{4}[-_.]?\d{2}.*$/, "") || "Meine Bank",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Andere Kopfzeile, anderes Trennzeichen oder anderer Zeichensatz: Zuordnung neu vorschlagen */
  const reinspect = (next: { encoding?: TextEncodingChoice; delimiter?: string | null; headerRow?: number | null }) => {
    const enc = next.encoding ?? encoding;
    const d = next.delimiter !== undefined ? next.delimiter : delimiter;
    const h = next.headerRow !== undefined ? next.headerRow : headerRow;
    setEncoding(enc);
    setDelimiter(d);
    setHeaderRow(h);
    const m = inspect(textFor(enc), d, h).mapping ?? { ...emptyMapping(), dateOrder: mapping.dateOrder, decimal: mapping.decimal };
    setMapping(m);
    setSplit(m.columns.amount == null && m.columns.debit != null);
  };

  const cols = mapping.columns;
  const ready = cols.date != null && (split ? cols.debit != null && cols.credit != null : cols.amount != null);
  const effective = useMemo<CsvMapping | null>(
    () => (ready ? { ...mapping, columns: { ...mapping.columns, ...(split ? { amount: null } : { debit: null, credit: null }) } } : null),
    [mapping, split, ready],
  );
  const preview = useMemo(() => {
    if (!effective) return null;
    try {
      return parseCsvWithMapping(text, ins.settings, effective, { fileName: file.name });
    } catch {
      return null;
    }
  }, [text, ins, effective, file.name]);

  const set = (key: SingleField | "purpose" | "purpose2", value: string) => {
    const n = value === NONE ? null : Number(value);
    const c = { ...mapping.columns };
    if (key === "purpose" || key === "purpose2") {
      const list = [...(c.purpose ?? [])];
      list[key === "purpose" ? 0 : 1] = n as number;
      c.purpose = list.filter((x) => x != null);
    } else c[key] = n;
    setMapping({ ...mapping, columns: c });
  };
  const valueOf = (key: SingleField | "purpose" | "purpose2") => {
    const v = key === "purpose" ? cols.purpose?.[0] : key === "purpose2" ? cols.purpose?.[1] : cols[key];
    return v == null ? NONE : String(v);
  };

  const example = (i: number) => {
    const row = ins.rows.slice(ins.settings.headerRow + 1).find((r) => (r[i] ?? "").trim());
    return row?.[i]?.trim() ?? "";
  };
  const columnOptions = ins.headers.map((h, i) => ({ value: String(i), label: h.trim() || `Spalte ${i + 1}`, example: example(i) }));

  const submit = async () => {
    if (!effective) return;
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.set("file", file);
    body.set("layout", JSON.stringify({ settings: { ...ins.settings, encoding }, mapping: effective }));
    if (remember && profileName.trim()) body.set("profileName", profileName.trim());
    if (replaceImportId) body.set("replaceImportId", replaceImportId);
    try {
      const res = await fetch("/api/bankabgleich/import", { method: "POST", body });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      onImported(json as ImportResponse, file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  };

  const count = preview?.transactions.length ?? 0;

  return (
      <>
        <section className="space-y-3" aria-labelledby="map-datei">
          <h3 id="map-datei" className="text-sm font-medium">
            Datei <span className="font-normal text-muted-foreground">· {file?.name}</span>
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Choice label="Kopfzeile" value={String(ins.settings.headerRow)} onChange={(v) => reinspect({ headerRow: Number(v) })}
              options={ins.rows.slice(0, 20).map((r, i) => ({ value: String(i), label: `Zeile ${i + 1}: ${r.filter((x) => x.trim()).slice(0, 3).join(", ").slice(0, 48)}` }))} />
          </div>
          <Disclosure
            variant="plain"
            title="Dateiformat"
            summary={[DELIMITER_LABEL[ins.settings.delimiter] ?? ins.settings.delimiter, encoding === "auto" ? "Zeichensatz automatisch" : encoding, mapping.dateOrder === "auto" ? "Datum automatisch" : DATE_LABEL[mapping.dateOrder], mapping.decimal === "auto" ? "Dezimalzeichen automatisch" : DECIMAL_LABEL[mapping.decimal]].join(" · ")}
          >
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <Choice label="Trennzeichen" value={ins.settings.delimiter} onChange={(v) => reinspect({ delimiter: v, headerRow: null })}
                options={Object.entries(DELIMITER_LABEL).map(([value, label]) => ({ value, label }))} />
              <Choice label="Zeichensatz" value={encoding} onChange={(v) => reinspect({ encoding: v as TextEncodingChoice })}
                options={[{ value: "auto", label: "Automatisch" }, { value: "utf-8", label: "UTF-8" }, { value: "windows-1252", label: "Windows-1252 (Umlaute aus Excel)" }]} />
              <Choice label="Datumsformat" value={mapping.dateOrder} onChange={(v) => setMapping({ ...mapping, dateOrder: v as DateOrder })}
                options={[{ value: "auto", label: "Automatisch" }, ...Object.entries(DATE_LABEL).map(([value, label]) => ({ value, label }))]} />
              <Choice label="Dezimalzeichen" value={mapping.decimal} onChange={(v) => setMapping({ ...mapping, decimal: v as DecimalMark })}
                options={[{ value: "auto", label: "Automatisch" }, ...Object.entries(DECIMAL_LABEL).map(([value, label]) => ({ value, label }))]} />
            </div>
          </Disclosure>
        </section>

        <section className="space-y-3" aria-labelledby="map-spalten">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="map-spalten" className="text-sm font-medium">Spalten</h3>
            <Label className="flex items-center gap-2 text-sm font-normal">
              <Checkbox checked={split} onCheckedChange={(v) => setSplit(v === true)} /> Soll und Haben in getrennten Spalten
            </Label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ColumnChoice label="Buchungsdatum" required value={valueOf("date")} onChange={(v) => set("date", v)} options={columnOptions} />
            {split ? (
              <>
                <ColumnChoice label="Soll (Ausgang)" required value={valueOf("debit")} onChange={(v) => set("debit", v)} options={columnOptions} />
                <ColumnChoice label="Haben (Eingang)" required value={valueOf("credit")} onChange={(v) => set("credit", v)} options={columnOptions} />
              </>
            ) : (
              <ColumnChoice label="Betrag" required hint="Ausgänge mit Minus" value={valueOf("amount")} onChange={(v) => set("amount", v)} options={columnOptions} />
            )}
            {FIELDS.filter((f) => f.key !== "date").map((f) => (
              <ColumnChoice key={f.key} label={f.label} hint={f.hint} value={valueOf(f.key)} onChange={(v) => set(f.key, v)} options={columnOptions} />
            ))}
          </div>
          {(cols.payer != null || cols.payee != null) && (
            <p className="text-xs text-muted-foreground">Zahler und Empfänger stehen in getrennten Spalten. quittiert nimmt bei Eingängen den Zahler, bei Ausgängen den Empfänger.</p>
          )}
        </section>

        <section className="space-y-2" aria-labelledby="map-vorschau">
          <h3 id="map-vorschau" className="text-sm font-medium">
            Vorschau
            {preview && (
              <span className="font-normal text-muted-foreground">
                {" "}· {count} {count === 1 ? "Umsatz" : "Umsätze"}
                {preview.skipped ? `, ${preview.skipped} Zeilen übersprungen` : ""}
              </span>
            )}
          </h3>
          {!ready ? (
            <p className="rounded-lg bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground">Ordne mindestens Buchungsdatum und Betrag zu.</p>
          ) : !count ? (
            <p className="flex items-start gap-2 rounded-lg bg-status-overdue-bg px-3 py-2.5 text-sm text-status-overdue">
              <CircleAlert className="mt-0.5 size-4 shrink-0" /> Mit dieser Zuordnung findet quittiert keine Umsätze. Prüf Kopfzeile, Datum, Betrag und Datumsformat.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-normal">Datum</th>
                    <th className="px-3 py-2 text-left font-normal">Gegenseite</th>
                    <th className="px-3 py-2 text-left font-normal">Verwendungszweck</th>
                    <th className="px-3 py-2 text-right font-normal">Betrag</th>
                  </tr>
                </thead>
                <tbody>
                  {preview!.transactions.slice(0, 5).map((t, i) => (
                    <tr key={i} className="border-t">
                      <td className="num whitespace-nowrap px-3 py-2">{formatDate(t.date)}</td>
                      <td className="max-w-40 truncate px-3 py-2">{t.counterpartyName ?? <span className="text-muted-foreground">–</span>}</td>
                      <td className="max-w-56 truncate px-3 py-2 text-muted-foreground">{t.purpose || "–"}</td>
                      <td className={cn("num whitespace-nowrap px-3 py-2 text-right font-medium", t.amount > 0 && "text-status-paid")}>{formatCurrency(t.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {error && (
          <p className="flex items-start gap-2 text-sm text-status-overdue" role="alert">
            <CircleAlert className="mt-0.5 size-4 shrink-0" /> {error}
          </p>
        )}

        <DialogFooter className="flex-col flex-nowrap items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Label className="flex items-center gap-2 text-sm font-normal">
              <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} /> Als Bankprofil merken
            </Label>
            {remember && <Input aria-label="Name des Bankprofils" value={profileName} onChange={(e) => setProfileName(e.target.value)} className="h-8 w-44" maxLength={80} />}
          </div>
          <div className="action-row flex gap-2">
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              Abbrechen
            </Button>
            <Button onClick={submit} disabled={!count || busy}>
              {busy && <Spinner />} {count ? `${count} ${count === 1 ? "Umsatz" : "Umsätze"} importieren` : "Importieren"}
            </Button>
          </div>
        </DialogFooter>
      </>
  );
}

function Choice({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function ColumnChoice({ label, hint, required, value, onChange, options }: { label: string; hint?: string; required?: boolean; value: string; onChange: (v: string) => void; options: { value: string; label: string; example: string }[] }) {
  return (
    <div className="space-y-1.5">
      <Label className="block text-xs leading-snug text-muted-foreground">
        {label}
        {required && <span aria-hidden> *</span>}
        {hint && <span className="font-normal"> · {hint}</span>}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className={cn("w-full", required && value === NONE && "border-status-open")} aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>– keine –</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              <span className="truncate">{o.label}</span>
              {o.example && <span className="num truncate text-muted-foreground"> · {o.example.slice(0, 28)}</span>}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
