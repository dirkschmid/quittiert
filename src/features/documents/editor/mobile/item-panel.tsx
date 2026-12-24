"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";
import { UNIT_CODES, unitLabel, type UnitCode } from "@/lib/units";
import type { DraftItem } from "../../types";
import type { CatalogService } from "../catalog-picker";
import { formatOnBlur } from "../items-table";
import { quantityCommit, quantityOnBlur, quantityPatch, rangeProblem } from "../quote-steps";
import { stepQuantity, withTaxRate } from "./draft-steps";
import { Chips, Panel } from "./panel";

const COMMON_UNITS: UnitCode[] = ["HUR", "DAY", "C62", "LS"];
const MORE_UNITS: UnitCode[] = ["MON", "ANN", "KMT", "KGM", "LTR", "MTR", "MTK"];
const units = (codes: UnitCode[]) => codes.map((value) => ({ value: value as string, label: UNIT_CODES[value].long }));
const TAX = [
  { value: "19", label: "19 %" },
  { value: "7", label: "7 %" },
  { value: "0", label: "0 %" },
];
const BIG = "h-12 text-base";

/** Eine Position auf einer eigenen Seite: Bezeichnung, Menge, Preis; alles Seltene erscheint erst auf Wunsch */
export function ItemPanel({
  item,
  position,
  count,
  services,
  smallBusiness,
  reverseCharge,
  zeroRateFields,
  invoice,
  estimate,
  amount,
  sections,
  onChange,
  onSection,
  onMove,
  onRemove,
  onNext,
  onDone,
}: {
  item: DraftItem;
  position: number;
  count: number;
  services: CatalogService[];
  smallBusiness: boolean;
  reverseCharge: boolean;
  zeroRateFields: React.ReactNode;
  invoice: boolean;
  /** Angebot: eigener Schalter „Richtwert“, Feld „bis“ für eine Spanne */
  estimate: { toggle: boolean; range: boolean };
  /** Betrag der Position, bei Richtwerten als Spanne */
  amount: string;
  /** Abschnitte des Dokuments; leer = nicht gegliedert */
  sections: { value: string; label: string }[];
  onChange: (patch: Partial<DraftItem>) => void;
  onSection: (section: string) => void;
  onMove: (direction: 1 | -1) => void;
  onRemove: () => void;
  onNext: () => void;
  onDone: () => void;
}) {
  const [more, setMore] = useState({ description: !!item.description, discount: !!item.discountPercent.trim(), article: !!item.articleNumber.trim(), units: !COMMON_UNITS.includes(item.unitCode as UnitCode) });
  const [moving, setMoving] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);
  // Knopf und Auswahl lösen sich ab: Der Fokus geht mit, statt an den Seitenanfang zu springen
  const showSections = (on: boolean) => {
    setMoving(on);
    requestAnimationFrame(() => sectionRef.current?.querySelector<HTMLElement>("[aria-pressed=true], button")?.focus());
  };
  const place = sections.find((s) => s.value === item.section)?.label ?? "Ohne Abschnitt";
  // Neue Position: gleich losschreiben. Bei einer vorhandenen bleibt die Tastatur zu, sie verdeckt sonst die Hälfte.
  const [fresh] = useState(() => !item.title.trim());

  const search = item.title.trim().toLowerCase();
  const matches = item.unitPrice.trim() ? [] : services.filter((s) => !search || `${s.title} ${s.category ?? ""}`.toLowerCase().includes(search)).slice(0, 5);
  const pick = (s: CatalogService) => {
    onChange({
      title: s.title,
      description: s.description ?? "",
      unitCode: s.unit,
      unitPrice: s.defaultRate.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 4 }),
      ...(!smallBusiness && !reverseCharge && { taxRate: String(s.taxRate), taxCategory: s.taxRate > 0 ? "S" : "E" }),
    });
    setMore((m) => ({ ...m, description: m.description || !!s.description, units: m.units || !COMMON_UNITS.includes(s.unit as UnitCode) }));
  };

  return (
    <Panel
      title={`Position ${position}`}
      description="Bezeichnung, Menge und Preis dieser Position"
      footer={
        <>
          <Button variant="outline" className="h-12 text-base" onClick={onNext}>
            <Plus /> Nächste
          </Button>
          <Button className="h-12 flex-1 text-base" onClick={onDone}>
            Fertig
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field>
          <FieldLabel htmlFor="m-item-title">Bezeichnung</FieldLabel>
          <Textarea id="m-item-title" data-autofocus={fresh || undefined} rows={1} value={item.title} onChange={(e) => onChange({ title: e.target.value.replace(/\n/g, " ") })} placeholder={invoice ? "Was hast du geleistet?" : "Was bietest du an?"} className="min-h-12 py-3 text-base" />
        </Field>
        {matches.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-sm text-muted-foreground">Aus deinem Leistungskatalog</p>
            <ul className="divide-y overflow-hidden rounded-xl border bg-card">
              {matches.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => pick(s)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-accent">
                    <span className="min-w-0 flex-1">{s.title}</span>
                    <span className="num shrink-0 text-sm text-muted-foreground">
                      {formatCurrency(s.defaultRate)} / {unitLabel(s.unit)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {more.description && (
          <Field>
            <FieldLabel htmlFor="m-item-description">Beschreibung</FieldLabel>
            <Textarea id="m-item-description" rows={3} value={item.description} onChange={(e) => onChange({ description: e.target.value })} placeholder="Steht klein unter der Bezeichnung" className="text-base" />
          </Field>
        )}
        {item.receiptId && (
          <p className="text-sm text-muted-foreground">
            Aus{" "}
            <a href={`/belege/${item.receiptId}`} target="_blank" rel="noopener" className="underline underline-offset-2">
              Beleg<span className="sr-only"> (neuer Tab)</span>
            </a>{" "}
            übernommen
          </p>
        )}
      </div>

      <Field>
        <FieldLabel htmlFor="m-item-quantity">Menge</FieldLabel>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="size-12" onClick={() => onChange(quantityPatch(stepQuantity(item, -1), item, estimate.range))} aria-label="Weniger">
            <Minus />
          </Button>
          <Input
            id="m-item-quantity"
            inputMode="decimal"
            value={item.quantity}
            onChange={(e) => onChange(quantityPatch(e.target.value, item, estimate.range))}
            onBlur={(e) => {
              const { patch, dropped } = quantityCommit(e.target.value, item, estimate.range);
              if (patch) onChange(patch);
              if (dropped) toast.info("Spannen gibt es nur bei Richtwerten", { description: "Übernommen ist die untere Menge." });
            }}
            className={`num min-w-0 flex-1 text-center ${BIG}`}
          />
          <Button type="button" variant="outline" className="size-12" onClick={() => onChange(quantityPatch(stepQuantity(item, 1), item, estimate.range))} aria-label="Mehr">
            <Plus />
          </Button>
        </div>
        {invoice && item.quantityMax && <p className="text-sm text-muted-foreground">In der Rechnung steht {item.quantity}–{item.quantityMax}. Änderst du die Menge, entfällt die Spanne.</p>}
      </Field>

      {estimate.range && (
        <Field>
          <FieldLabel htmlFor="m-item-max">Menge bis (optional)</FieldLabel>
          <Input
            id="m-item-max"
            inputMode="decimal"
            value={item.quantityMax}
            placeholder="z. B. 7, wenn es 5 bis 7 werden"
            aria-invalid={!!rangeProblem(item) || undefined}
            aria-describedby={rangeProblem(item) ? "m-item-max-problem" : undefined}
            onChange={(e) => onChange({ quantityMax: e.target.value })}
            onBlur={(e) => e.target.value !== quantityOnBlur(e.target.value) && onChange({ quantityMax: quantityOnBlur(e.target.value) })}
            className={`num ${BIG}`}
          />
          {rangeProblem(item) && (
            <p id="m-item-max-problem" className="text-sm text-destructive">
              {rangeProblem(item)}
            </p>
          )}
        </Field>
      )}

      <Field>
        <FieldTitle>Einheit</FieldTitle>
        <Chips label="Einheit" options={units(more.units ? [...COMMON_UNITS, ...MORE_UNITS] : COMMON_UNITS)} value={item.unitCode} onChange={(unitCode) => onChange({ unitCode })} />
        {!more.units && <More onClick={() => setMore((m) => ({ ...m, units: true }))}>Weitere Einheiten</More>}
      </Field>

      <Field>
        <FieldLabel htmlFor="m-item-price">{smallBusiness ? "Einzelpreis in Euro" : "Einzelpreis in Euro, netto"}</FieldLabel>
        <Input id="m-item-price" inputMode="decimal" value={item.unitPrice} onChange={(e) => onChange({ unitPrice: e.target.value })} onBlur={(e) => onChange({ unitPrice: formatOnBlur(e.target.value, 2) })} placeholder="0,00" className={`num ${BIG}`} />
      </Field>

      {!smallBusiness && !reverseCharge && (
        <Field>
          <FieldTitle>Umsatzsteuer</FieldTitle>
          <Chips label="Umsatzsteuer" options={TAX} value={item.taxRate} onChange={(rate) => onChange(withTaxRate(rate))} />
          {item.taxRate === "0" && zeroRateFields}
        </Field>
      )}

      {estimate.toggle && (
        <label className="flex min-h-14 items-center gap-3 rounded-xl border bg-card px-4 py-2.5">
          <span className="min-w-0 flex-1 text-base">
            Richtwert <span className="block text-sm text-muted-foreground">Unverbindlich, zählt nicht zur Summe</span>
          </span>
          <Switch checked={item.estimate} onCheckedChange={(on) => onChange({ estimate: on, quantityMax: on ? item.quantityMax : "" })} aria-label="Richtwert, unverbindlich, zählt nicht zur Summe" />
        </label>
      )}

      {more.discount && (
        <Field>
          <FieldLabel htmlFor="m-item-discount">Rabatt in Prozent</FieldLabel>
          <Input id="m-item-discount" inputMode="decimal" value={item.discountPercent} onChange={(e) => onChange({ discountPercent: e.target.value })} placeholder="0" className={`num ${BIG}`} />
        </Field>
      )}
      {more.article && (
        <Field>
          <FieldLabel htmlFor="m-item-article">Artikelnummer</FieldLabel>
          <Input id="m-item-article" value={item.articleNumber} onChange={(e) => onChange({ articleNumber: e.target.value })} className={`num ${BIG}`} />
        </Field>
      )}
      {!(more.description && more.discount && more.article) && (
        <div className="flex flex-wrap gap-2">
          {!more.description && <More onClick={() => setMore((m) => ({ ...m, description: true }))}>Beschreibung</More>}
          {!more.discount && <More onClick={() => setMore((m) => ({ ...m, discount: true }))}>Rabatt</More>}
          {!more.article && <More onClick={() => setMore((m) => ({ ...m, article: true }))}>Artikelnummer</More>}
        </div>
      )}

      <div className="flex items-baseline justify-between border-t pt-4">
        <span className="text-base">Summe{!smallBusiness && " netto"}</span>
        <span className="num text-2xl font-semibold" aria-live="polite">
          {amount}
        </span>
      </div>

      {sections.length > 0 && (
        <Field ref={sectionRef}>
          <FieldTitle>Abschnitt</FieldTitle>
          {moving ? (
            <Chips
              label="Abschnitt"
              options={[...sections, { value: "", label: "Ohne Abschnitt" }]}
              value={sections.some((s) => s.value === item.section) ? item.section : ""}
              onChange={(section) => {
                onSection(section);
                showSections(false);
              }}
            />
          ) : (
            <Button type="button" variant="outline" className="h-auto min-h-12 w-full justify-between gap-3 rounded-lg bg-card py-2 text-left text-base font-normal whitespace-normal" onClick={() => showSections(true)}>
              <span className="min-w-0">{place}</span>
              <span className="shrink-0 text-sm text-muted-foreground">Verschieben</span>
            </Button>
          )}
        </Field>
      )}

      <div className="flex flex-wrap gap-2">
        {count > 1 && (
          <>
            <Button type="button" variant="outline" className="h-11" disabled={position === 1} onClick={() => onMove(-1)}>
              <ArrowUp /> Nach oben
            </Button>
            <Button type="button" variant="outline" className="h-11" disabled={position === count} onClick={() => onMove(1)}>
              <ArrowDown /> Nach unten
            </Button>
          </>
        )}
        <Button type="button" variant="outline" className="h-11 bg-card text-destructive" onClick={onRemove}>
          <Trash2 /> Entfernen
        </Button>
      </div>
    </Panel>
  );
}

function More({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <Button type="button" variant="outline" className="h-11 w-fit! self-start bg-card text-base" onClick={onClick}>
      <Plus /> {children}
    </Button>
  );
}
