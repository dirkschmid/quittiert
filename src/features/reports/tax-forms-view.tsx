"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, Check, ChevronRight, Copy, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { HelpHint } from "@/components/help/help-hint";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { formatCurrency, formatDate } from "@/lib/format";
import { euerRow, fieldCopy, type FormField, type FormGroup, type FormRow } from "@/lib/tax-forms";
import { DrillDown, type Drill } from "./drill-down";
import type { TaxFormsData } from "./tax-forms";

const show = (f: FormField) => (f.whole ? `${f.amount.toLocaleString("de-DE")} €` : formatCurrency(f.amount));

/**
 * Ausfüllhilfe: die Zeilen der amtlichen Vordrucke in ihrer Reihenfolge, jede Zahl mit Kopierknopf. Kopiertes behält
 * bis zum Verlassen der Seite ein Häkchen, damit man beim Wechseln zwischen ELSTER und quittiert die Stelle findet.
 */
export function TaxFormsView({ data, years }: { data: TaxFormsData; years: number[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [drill, setDrill] = useState<Drill | null>(null);
  const y = data.year;
  const open = (r: FormRow) => setDrill({ title: r.label, ref: `Zeile ${r.row}`, total: r.fields.find((f) => f.label !== "nicht abziehbar")!.amount, entries: r.entries, note: r.hint });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={String(y)} onValueChange={(v) => start(() => router.push(`/berichte/steuererklaerung?jahr=${v}`))}>
          <SelectTrigger size="sm" className="num w-24 bg-card" aria-label="Jahr">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((j) => (
              <SelectItem key={j} value={String(j)} className="num">
                {j}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">
          Abgabe bis <span className="num font-medium text-foreground">{formatDate(data.deadline)}</span>, wenn du sie selbst machst
        </p>
        {pending && <Spinner className="text-muted-foreground" />}
        {/* Untereinander steht die zweite Erklärung weit unten; ab xl liegen beide nebeneinander */}
        {data.euer && data.vat && (
          <Button asChild variant="outline" className="max-sm:h-11 xl:hidden">
            <a href="#umsatzsteuer"><ArrowDown /> Zur Umsatzsteuererklärung</a>
          </Button>
        )}
      </div>

      {data.notices.length > 0 && (
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TriangleAlert className="size-4 shrink-0 text-status-open" aria-hidden /> <h2>Vor dem Übertragen prüfen</h2>
            </CardTitle>
            <CardDescription>Diese Punkte können die Zahlen unten noch ändern.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {data.notices.map((x) => (
                <li key={x.id} className="flex flex-col items-start gap-2 py-3 text-sm first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <span className="min-w-0">{x.text}</span>
                  {x.action && (
                    <Button asChild variant="outline" size="sm" className="shrink-0">
                      <Link href={x.action.href}>{x.action.label}</Link>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        {data.euer ? (
          <FormCard
            title={`Anlage EÜR ${y}`}
            help="ausfuellhilfe"
            description="In Mein ELSTER als eigenes Formular „Einnahmenüberschussrechnung (EÜR)“. Zeilen, die hier fehlen, lässt du leer."
            groups={data.euer.groups}
            sums={[data.euer.totalIncome, data.euer.totalExpenses]}
            onOpen={open}
            footer={
              <>
                <p className="text-sm font-medium">{data.euer.profit < 0 ? "Dein Verlust" : "Dein Gewinn"}</p>
                <p className="num text-3xl font-semibold tracking-tight">{formatCurrency(Math.abs(data.euer.profit))}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  ELSTER rechnet ihn selbst aus, vergleich nur. Er gehört auch in deine Einkommensteuererklärung: als Freiberufler in die Anlage S, mit Gewerbe in die Anlage G. Dein Gehalt aus einer Anstellung steht getrennt davon in der Anlage N.
                </p>
              </>
            }
          />
        ) : (
          <Missing title={`Anlage EÜR ${y}`} year={y} />
        )}

        <div id="umsatzsteuer" className="scroll-mt-20 space-y-6">
          {data.vat ? (
            <FormCard
              title={`Umsatzsteuererklärung ${y}`}
              description="In Mein ELSTER unter „Umsatzsteuererklärung“. Umsätze trägst du in vollen Euro ein, die Steuer mit Cent."
              groups={[...data.vat.groups, { title: "Ergebnis", rows: data.vat.result }]}
              onOpen={open}
              footer={
                <p className="text-sm text-muted-foreground">
                  {data.vat.due > 0
                    ? "Die Abschlusszahlung überweist du von dir aus, spätestens einen Monat nach der Abgabe."
                    : data.vat.due < 0
                      ? "Die Erstattung überweist das Finanzamt, sobald es deiner Erklärung zugestimmt hat."
                      : "Deine Voranmeldungen passen genau zum Jahr, es bleibt nichts zu zahlen."}
                </p>
              }
            />
          ) : data.smallBusiness ? (
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle><h2>Umsatzsteuererklärung {y}</h2></CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Als Kleinunternehmer gibst du meist keine ab. Ausnahmen: Das Finanzamt fordert dich dazu auf, du hast Leistungen ohne Umsatzsteuer eingekauft und schuldest die Steuer selbst (Reverse Charge, z. B. Software aus Irland), oder du hast steuerpflichtig Waren aus dem EU-Ausland bezogen. Diese Steuer berechnet quittiert für Kleinunternehmer nicht.
              </CardContent>
            </Card>
          ) : (
            <Missing title={`Umsatzsteuererklärung ${y}`} year={y} />
          )}

          {data.euer && (
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle><h2>Das ergänzt du selbst</h2></CardTitle>
                <CardDescription>Diese Angaben kennt quittiert nicht. Was nicht auf dich zutrifft, lässt du weg.</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  <Own row="Zeilen 6 bis 9">Art deiner Arbeit, Rechtsform, Einkunftsart und wem der Betrieb gehört</Own>
                  <Own row="Zeilen 20 und 21">Private Nutzung von Firmenwagen oder anderen betrieblichen Dingen</Own>
                  <Own row={`Zeile ${euerRow(y, 65)}`}>Verpflegungspauschalen für Geschäftsreisen</Own>
                  <Own row={`Zeilen ${euerRow(y, 107)} und ${euerRow(y, 108)}`}>Was du dem Geschäft privat entnommen oder dazugegeben hast</Own>
                  {data.vat && <Own row="Umsatzsteuererklärung, Zeilen 25, 26, 28 und 29">Umsatzsteuer auf Betriebliches, das du privat nutzt oder entnommen hast</Own>}
                  {data.hasDepreciation && (
                    <Own row="Anlage AVEÜR">
                      Deine Geräte mit Abschreibung einzeln.{" "}
                      <a href={`/api/berichte/steuerpaket?jahr=${y}&zeitraum=J`} className="font-medium text-foreground underline underline-offset-4">
                        Die Liste liegt im Steuer-Paket
                      </a>
                    </Own>
                  )}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <DrillDown drill={drill} onClose={() => setDrill(null)} />
    </div>
  );
}

function Own({ row, children }: { row: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0">
      <span className="num text-xs text-muted-foreground">{row}</span>
      <span>{children}</span>
    </li>
  );
}

function Missing({ title, year }: { title: string; year: number }) {
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle><h2>{title}</h2></CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-3 text-sm text-muted-foreground">
        <p>Für {year} kennt quittiert die Zeilen des Vordrucks nicht. Die Zahlen findest du in den Berichten.</p>
        <Button asChild variant="outline" size="sm">
          <Link href={`/berichte?bericht=euer&jahr=${year}&zeitraum=J`}>Berichte {year} ansehen</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function FormCard({ title, help, description, groups, sums, footer, onOpen }: { title: string; help?: React.ComponentProps<typeof HelpHint>["id"]; description: string; groups: FormGroup[]; sums?: FormRow[]; footer: React.ReactNode; onOpen: (r: FormRow) => void }) {
  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardHeader className="border-b py-6 max-sm:px-4">
        <CardTitle className="flex items-center gap-1">
          <h2>{title}</h2> {help && <HelpHint id={help} />}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {groups.map((g, i) => (
        <section key={g.title} aria-label={g.title} className="border-b">
          <h3 className="px-4 pt-5 pb-1 text-sm font-semibold sm:px-6">{g.title}</h3>
          {g.rows.length ? (
            <ul className="divide-y">
              {g.rows.map((r) => (
                <Row key={r.row} r={r} onOpen={() => onOpen(r)} />
              ))}
            </ul>
          ) : (
            <p className="px-4 py-3.5 text-sm text-muted-foreground sm:px-6">Nichts einzutragen.</p>
          )}
          {sums?.[i] && (
            <div className="flex items-baseline justify-between gap-4 border-t bg-muted/30 px-4 py-3.5 text-sm sm:px-6">
              <span>
                <span className="block font-semibold">{sums[i].label}</span>
                <span className="num block text-xs text-muted-foreground">Zeile {sums[i].row} · rechnet ELSTER, zum Vergleichen</span>
              </span>
              <span className="amount font-semibold">{show(sums[i].fields[0])}</span>
            </div>
          )}
        </section>
      ))}
      <div className="px-4 py-5 sm:px-6">{footer}</div>
    </Card>
  );
}

function Row({ r, onOpen }: { r: FormRow; onOpen: () => void }) {
  const count = r.entries.length;
  const text = (
    <span className="min-w-0 flex-1">
      <span className="block text-sm">{r.label}</span>
      <span className="num block text-xs text-muted-foreground">
        Zeile {r.row}
        {count > 0 && ` · ${count} ${count === 1 ? "Eintrag" : "Einträge"}`}
      </span>
      {r.hint && <span className="mt-1 block text-xs text-muted-foreground">{r.hint}</span>}
    </span>
  );
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:flex-nowrap sm:px-6">
      {count ? (
        <button type="button" onClick={onOpen} className="-mx-2 flex min-w-0 flex-1 basis-full items-center gap-2 rounded-md px-2 py-1 text-left outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring sm:basis-0">
          {text}
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      ) : (
        <div className="min-w-0 flex-1 basis-full py-1 sm:basis-0">{text}</div>
      )}
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:shrink-0">
        {r.fields.map((f) => (
          <CopyField key={f.label ?? ""} row={r.row} field={f} />
        ))}
      </div>
    </li>
  );
}

/** Betrag und Knopf in einem: Der ganze Knopf kopiert, das Häkchen bleibt stehen */
function CopyField({ row, field }: { row: number; field: FormField }) {
  const [copied, setCopied] = useState(false);
  const value = fieldCopy(field);
  const name = `Zeile ${row}${field.label ? `, ${field.label}` : ""}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${name} kopiert`, { description: value });
      setCopied(true);
    } catch {
      toast.error("Kopieren nicht möglich", { description: value });
    }
  };
  return (
    <Button variant="outline" onClick={copy} aria-label={`${name}: ${show(field)} kopieren${copied ? ", schon kopiert" : ""}`} className="h-auto min-h-11 w-full justify-between gap-3 py-1.5 sm:min-h-9 sm:w-48">
      <span className="flex flex-col items-start text-left">
        {field.label && <span className="text-xs font-normal text-muted-foreground">{field.label}</span>}
        <span className="num font-semibold">{show(field)}</span>
      </span>
      {copied ? <Check className="text-status-paid" aria-hidden /> : <Copy aria-hidden />}
    </Button>
  );
}
