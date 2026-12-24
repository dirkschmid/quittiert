"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { CalcLine } from "@/lib/calc";
import { formatCurrency } from "@/lib/format";
import { UNIT_CODES, unitLabel } from "@/lib/units";
import type { DraftItem } from "../../types";
import type { CatalogService } from "../catalog-picker";
import { formatOnBlur } from "../items-table";
import { withTaxRate } from "../mobile/draft-steps";
import { quantityCommit, quantityOnBlur, quantityPatch, rangeProblem } from "../quote-steps";
import { IconButton } from "./parts";

export type ItemField = "title" | "quantity";
const NONE = "__none__";

/**
 * Eine Position, direkt an ihrer Stelle im Dokument geöffnet. Immer da: Bezeichnung, Menge, Einheit, Preis.
 * Seltenes kommt per Knopf dazu, in der Fußzeile steht, was mit der ganzen Position passiert.
 */
export function ItemEditor({
  item,
  line,
  number,
  focus,
  services,
  smallBusiness,
  reverseCharge,
  zeroRateFields,
  invoice,
  estimate,
  amount,
  sections,
  first,
  last,
  onChange,
  onSection,
  onMove,
  onRemove,
  onNext,
  onClose,
}: {
  item: DraftItem;
  line?: CalcLine;
  number: number;
  focus: ItemField;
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
  first: boolean;
  last: boolean;
  onChange: (patch: Partial<DraftItem>) => void;
  onSection: (section: string) => void;
  onMove: (direction: 1 | -1) => void;
  onRemove: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const [more, setMore] = useState({ description: !!item.description, discount: !!item.discountPercent.trim(), article: !!item.articleNumber.trim() });
  const root = useRef<HTMLDivElement>(null);
  const field = (name: string) => root.current?.querySelector<HTMLElement>(`[data-item-field="${name}"]`);

  useEffect(() => {
    const el = root.current?.querySelector<HTMLInputElement>(`[data-item-field="${focus}"]`);
    el?.focus({ preventScroll: true });
    if (focus === "quantity") el?.select();
    root.current?.scrollIntoView({ block: "nearest" });
  }, [focus]);

  const show = (key: keyof typeof more) => {
    setMore((m) => ({ ...m, [key]: true }));
    requestAnimationFrame(() => field(key)?.focus());
  };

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
    if (s.description) setMore((m) => ({ ...m, description: true }));
    requestAnimationFrame(() => {
      const quantity = field("quantity") as HTMLInputElement | null | undefined;
      quantity?.focus();
      quantity?.select();
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.defaultPrevented) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      return onClose();
    }
    const name = (e.target as HTMLElement).dataset.itemField;
    // In der Beschreibung bleibt Enter ein Zeilenumbruch, Knöpfe und Auswahlen behalten ihr eigenes Enter
    if (e.key !== "Enter" || e.nativeEvent.isComposing || !name || name === "description") return;
    e.preventDefault();
    if (!item.title.trim() && !item.unitPrice.trim()) return onClose();
    if (!item.unitPrice.trim()) return field("price")?.focus();
    (e.target as HTMLElement).blur(); // schreibt die Zahl in deutscher Form zurück
    onNext();
  };

  const id = (name: string) => `d-item-${name}`;
  const discounted = !!line && line.discount > 0;

  return (
    <div ref={root} role="group" aria-label={`Position ${number} bearbeiten`} onKeyDown={onKeyDown} className="-mx-3 my-2 scroll-mt-40 scroll-mb-6 overflow-hidden rounded-xl bg-accent/50 ring-2 ring-ring">
      <div className="space-y-4 p-4 [&_[data-slot=input]]:bg-card [&_[data-slot=select-trigger]]:bg-card [&_[data-slot=textarea]]:bg-card">
        <Field>
          <FieldLabel htmlFor={id("title")}>Bezeichnung</FieldLabel>
          <Textarea id={id("title")} data-item-field="title" rows={1} value={item.title} onChange={(e) => onChange({ title: e.target.value.replace(/\n/g, " ") })} placeholder={invoice ? "Was hast du geleistet?" : "Was bietest du an?"} className="min-h-9 md:text-base" />
        </Field>
        {matches.length > 0 && (
          <div role="group" aria-label="Aus dem Leistungskatalog" className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">Aus dem Katalog</span>
            {matches.map((s) => (
              <Button key={s.id} type="button" variant="outline" size="sm" className="max-w-full" onClick={() => pick(s)}>
                <span className="truncate">{s.title}</span>
                <span className="num text-muted-foreground">
                  {formatCurrency(s.defaultRate)} / {unitLabel(s.unit)}
                </span>
              </Button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-end gap-3">
          <Field className="w-20">
            <FieldLabel htmlFor={id("quantity")}>Menge</FieldLabel>
            <Input
              id={id("quantity")}
              data-item-field="quantity"
              inputMode="decimal"
              value={item.quantity}
              onChange={(e) => onChange(quantityPatch(e.target.value, item, estimate.range))}
              onBlur={(e) => {
                const { patch, dropped } = quantityCommit(e.target.value, item, estimate.range);
                if (patch) onChange(patch);
                if (dropped) toast.info("Spannen gibt es nur bei Richtwerten", { description: "Übernommen ist die untere Menge." });
              }}
              className="num text-right"
            />
          </Field>
          {estimate.range && (
            <Field className="w-20">
              <FieldLabel htmlFor={id("max")}>bis</FieldLabel>
              <Input
                id={id("max")}
                data-item-field="max"
                inputMode="decimal"
                value={item.quantityMax}
                placeholder="optional"
                aria-invalid={!!rangeProblem(item) || undefined}
                aria-describedby={rangeProblem(item) ? id("max-problem") : undefined}
                onChange={(e) => onChange({ quantityMax: e.target.value })}
                onBlur={(e) => e.target.value !== quantityOnBlur(e.target.value) && onChange({ quantityMax: quantityOnBlur(e.target.value) })}
                className="num text-right"
              />
            </Field>
          )}
          <Field className="w-32">
            <FieldLabel htmlFor={id("unit")}>Einheit</FieldLabel>
            <Select value={item.unitCode} onValueChange={(unitCode) => onChange({ unitCode })}>
              <SelectTrigger id={id("unit")} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(UNIT_CODES).map(([code, unit]) => (
                  <SelectItem key={code} value={code}>
                    {unit.long}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field className="w-32">
            <FieldLabel htmlFor={id("price")}>{smallBusiness ? "Einzelpreis in €" : "Einzelpreis netto"}</FieldLabel>
            <Input id={id("price")} data-item-field="price" inputMode="decimal" value={item.unitPrice} onChange={(e) => onChange({ unitPrice: e.target.value })} onBlur={(e) => e.target.value !== formatOnBlur(e.target.value, 2) && onChange({ unitPrice: formatOnBlur(e.target.value, 2) })} placeholder="0,00" className="num text-right" />
          </Field>
          {!smallBusiness && !reverseCharge && (
            <Field className="w-20">
              <FieldLabel htmlFor={id("tax")}>USt.</FieldLabel>
              <Select value={item.taxRate} onValueChange={(rate) => onChange(withTaxRate(rate))}>
                <SelectTrigger id={id("tax")} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["19", "7", "0"].map((rate) => (
                    <SelectItem key={rate} value={rate}>
                      {rate} %
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          <p className="num ml-auto pb-1 text-right text-lg font-semibold" aria-live="polite">
            {discounted && <span className="block text-sm font-normal text-muted-foreground">statt {formatCurrency(line.gross)}</span>}
            {amount}
          </p>
        </div>
        {estimate.range && rangeProblem(item) && (
          <p id={id("max-problem")} className="text-sm text-destructive">
            „bis“: {rangeProblem(item)}
          </p>
        )}
        {estimate.toggle && (
          <div className="flex items-center gap-2.5">
            <Switch id={id("estimate")} checked={item.estimate} onCheckedChange={(on) => onChange({ estimate: on, quantityMax: on ? item.quantityMax : "" })} />
            <label htmlFor={id("estimate")} className="text-sm">
              Richtwert <span className="text-muted-foreground">(unverbindlich, zählt nicht zur Summe)</span>
            </label>
          </div>
        )}
        {invoice && item.quantityMax && <p className="text-sm text-muted-foreground">In der Rechnung steht {item.quantity}–{item.quantityMax}. Änderst du die Menge, entfällt die Spanne.</p>}
        {!smallBusiness && !reverseCharge && item.taxRate === "0" && zeroRateFields}
        {more.description && (
          <Field>
            <FieldLabel htmlFor={id("description")}>Beschreibung</FieldLabel>
            <Textarea id={id("description")} data-item-field="description" rows={2} value={item.description} onChange={(e) => onChange({ description: e.target.value })} placeholder="Steht klein unter der Bezeichnung" />
          </Field>
        )}
        {(more.discount || more.article) && (
          <div className="flex flex-wrap gap-3">
            {more.discount && (
              <Field className="w-32">
                <FieldLabel htmlFor={id("discount")}>Rabatt in Prozent</FieldLabel>
                <Input id={id("discount")} data-item-field="discount" inputMode="decimal" value={item.discountPercent} onChange={(e) => onChange({ discountPercent: e.target.value })} placeholder="0" className="num text-right" />
              </Field>
            )}
            {more.article && (
              <Field className="w-48">
                <FieldLabel htmlFor={id("article")}>Artikelnummer</FieldLabel>
                <Input id={id("article")} data-item-field="article" value={item.articleNumber} onChange={(e) => onChange({ articleNumber: e.target.value })} className="num" />
              </Field>
            )}
          </div>
        )}
        {!(more.description && more.discount && more.article) && (
          <div role="group" aria-label="Ergänzen" className="flex flex-wrap gap-2">
            {!more.description && (
              <Button type="button" variant="outline" size="sm" onClick={() => show("description")}>
                <Plus /> Beschreibung
              </Button>
            )}
            {!more.discount && (
              <Button type="button" variant="outline" size="sm" onClick={() => show("discount")}>
                <Plus /> Rabatt
              </Button>
            )}
            {!more.article && (
              <Button type="button" variant="outline" size="sm" onClick={() => show("article")}>
                <Plus /> Artikelnummer
              </Button>
            )}
          </div>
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

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t bg-muted/70 px-4 py-2.5">
        {!(first && last) && (
          <span className="flex gap-1.5">
            <IconButton label="Position nach oben" disabled={first} onClick={() => onMove(-1)}>
              <ArrowUp />
            </IconButton>
            <IconButton label="Position nach unten" disabled={last} onClick={() => onMove(1)}>
              <ArrowDown />
            </IconButton>
          </span>
        )}
        {sections.length > 0 && (
          <span className="flex min-w-0 items-center gap-2">
            <label htmlFor={id("section")} className="text-sm">
              Abschnitt
            </label>
            <Select value={sections.some((s) => s.value === item.section) ? item.section : NONE} onValueChange={(v) => onSection(v === NONE ? "" : v)}>
              <SelectTrigger id={id("section")} className="w-44 bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sections.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
                <SelectItem value={NONE}>Ohne Abschnitt</SelectItem>
              </SelectContent>
            </Select>
          </span>
        )}
        <IconButton label="Position entfernen" className="text-destructive" onClick={onRemove}>
          <Trash2 />
        </IconButton>
        <Button type="button" variant="outline" className="ml-auto" onClick={onClose}>
          Fertig
        </Button>
      </div>
    </div>
  );
}
