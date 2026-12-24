"use client";

import { useRef, useState } from "react";
import { useStoredPreference } from "@/lib/client/use-stored-preference";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, GripVertical, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import type { CalcLine } from "@/lib/calc";
import { formatCurrency } from "@/lib/format";
import { UNIT_CODES } from "@/lib/units";
import { cn } from "@/lib/utils";
import { newItem, type DraftItem } from "../types";
import { type CatalogService, CatalogPicker } from "./catalog-picker";
import { withTaxRate } from "./mobile/draft-steps";

/** Die in der Aufgabe geforderten ISO-Codes zuerst, danach weitere gebräuchliche. */
const UNIT_ORDER = ["C62", "HUR", "DAY", "KGM", "LTR", "MON", "LS", "MTR", "MTK", "KMT"] as const;
const TAX_RATES = ["19", "7", "0"] as const;

/**
 * Responsiv über Container Queries: Ab 60rem Containerbreite eine Zeile pro Position,
 * darunter wandern Menge/Einheit/Preis/(Rabatt)/USt in eine zweite Zeile (mit Mini-Labels).
 * Rabatt ist selten: die Spalte gibt es nur, wenn eingeschaltet oder eine Position einen Rabatt hat.
 */
/** Unter 26rem (Handy, Abschnitt) ohne Ziehgriff: die Bezeichnung bekommt den Platz */
const GRID_BASE = "grid items-start gap-2 grid-cols-[minmax(0,1fr)_88px_52px] @[26rem]:grid-cols-[20px_minmax(0,1fr)_104px_56px]";
const GRID_WIDE = { discount: "@[60rem]:grid-cols-[20px_minmax(0,1fr)_72px_112px_104px_60px_84px_104px_56px]", plain: "@[60rem]:grid-cols-[20px_minmax(0,1fr)_72px_112px_104px_84px_104px_56px]" };
const FIELDS = {
  discount: "grid-cols-[64px_minmax(0,1fr)_minmax(0,1fr)] @[32rem]:grid-cols-[64px_minmax(0,1fr)_minmax(0,1fr)_56px_84px]",
  plain: "grid-cols-[64px_minmax(0,1fr)_minmax(0,1fr)] @[32rem]:grid-cols-[64px_minmax(0,1fr)_minmax(0,1fr)_84px]",
};
const DETAIL_SPAN = { discount: "@[60rem]:col-[2/9]", plain: "@[60rem]:col-[2/8]" };

/** Eingeblendete Zusatzspalten: gemerkt pro Browser, eingeschaltet sobald eine Position den Wert nutzt */
function useColumns(items: DraftItem[]) {
  const [discount, setDiscount] = useStoredPreference<boolean>("positionen-rabatt", false);
  const [article, setArticle] = useStoredPreference<boolean>("positionen-artikelnummer", false);
  const pref = { discount, article };
  const toggle = (key: "discount" | "article", on: boolean) => (key === "discount" ? setDiscount(on) : setArticle(on));
  const used = { discount: items.some((i) => i.discountPercent.trim() && Number(i.discountPercent.replace(",", ".")) !== 0), article: items.some((i) => i.articleNumber.trim()) };
  return { discount: pref.discount || used.discount, article: pref.article || used.article, used, pref, toggle };
}
const MINI_LABEL = "text-xs text-muted-foreground @[60rem]:hidden";

/** Formatiert Zahleneingaben beim Verlassen des Feldes deutsch ("1234.5" → "1.234,50"). */
/** „5–7“ oder „5-7“ → Spanne (deutsch geschriebene Zahlen) */
export function parseRange(raw: string): { min: string; max: string } | null {
  const m = raw.match(/^\s*([\d.,]+)\s*[-–]\s*([\d.,]+)\s*$/);
  return m ? { min: m[1], max: m[2] } : null;
}

/** Menge, bei Richtwerten auch als Spanne „5–7“ (Untergrenze zählt, Obergrenze steht im Dokument) */
function QuantityInput({ item, allowRange, onChange }: { item: DraftItem; allowRange: boolean; onChange: (patch: Partial<DraftItem>) => void }) {
  const shown = item.quantityMax ? `${item.quantity}–${item.quantityMax}` : item.quantity;
  const [text, setText] = useState<string | null>(null);
  return (
    <Input
      value={text ?? shown}
      inputMode="decimal"
      onFocus={() => setText(shown)}
      onChange={(e) => {
        const v = e.target.value;
        setText(v);
        const r = parseRange(v);
        if (r && allowRange) onChange({ quantity: r.min, quantityMax: r.max, estimate: true });
        else if (!/[-–]/.test(v)) onChange({ quantity: v, quantityMax: "" });
      }}
      onBlur={(e) => {
        const r = parseRange(e.target.value);
        if (r && !allowRange) toast.info("Spannen gibt es nur bei Richtwerten", { description: "Stell die Art des Abschnitts auf „Richtwert“. Übernommen ist die untere Menge." });
        if (r) onChange(allowRange ? { quantity: formatOnBlur(r.min, 0), quantityMax: formatOnBlur(r.max, 0), estimate: true } : { quantity: formatOnBlur(r.min, 0), quantityMax: "" });
        else onChange({ quantity: formatOnBlur(e.target.value.replace(/[-–]\s*$/, ""), 0), quantityMax: "" });
        setText(null);
      }}
      className="num h-9 text-right"
      aria-label="Menge"
      title={allowRange ? "Spanne möglich, z. B. 5–7" : undefined}
    />
  );
}

export function formatOnBlur(raw: string, fraction: number) {
  if (!raw.trim()) return raw;
  let s = raw.replace(/\s|€|%/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  if (!Number.isFinite(n)) return raw;
  // Tausenderpunkt nur mit Nachkommastellen: „1.500“ ohne Komma liest parseDecimal als 1,5
  return n.toLocaleString("de-DE", { minimumFractionDigits: fraction, maximumFractionDigits: Math.max(fraction, 4), useGrouping: fraction > 0 });
}

export function ItemsTable({
  items,
  lines,
  onChange,
  smallBusiness,
  services = [],
  extraActions,
  sections = [],
  section,
  allowEstimates = false,
  allowRange = allowEstimates,
  indexOf = (i: number) => i,
  onMove,
  newItemEstimate = false,
  reverseCharge = false,
}: {
  items: DraftItem[];
  lines: CalcLine[];
  onChange: (items: DraftItem[]) => void;
  smallBusiness: boolean;
  services?: CatalogService[];
  extraActions?: React.ReactNode;
  /** Abschnitte der Gliederung (mehrteilige Angebote) */
  sections?: { key: string; title: string }[];
  /** Tabelle zeigt die Positionen dieses Abschnitts: neue Positionen landen darin, die Kennung steht schon in der Überschrift */
  section?: string;
  /** Mengenspanne „5–7“ direkt in der Menge erlauben (Richtwerte) */
  allowRange?: boolean;
  /** Index der Position im ganzen Dokument (Beschriftung, Verknüpfung mit der Vorschau) */
  indexOf?: (localIndex: number) => number;
  /** Position in einen anderen Abschnitt verschieben ("" = ohne Abschnitt); der Editor übernimmt dabei dessen Art */
  onMove?: (localIndex: number, section: string) => void;
  /** Neue Positionen zählen nicht zur Summe (Abschnitt ist Richtwert, Option oder laufend) */
  newItemEstimate?: boolean;
  /** Richtwerte und Mengenspannen erlauben (nur Angebote) */
  allowEstimates?: boolean;
  /** EU Reverse Charge: neue Positionen mit 0 % und Steuerkategorie AE */
  reverseCharge?: boolean;
}) {
  const rc = (it: DraftItem): DraftItem => (reverseCharge ? { ...it, taxRate: "0", taxCategory: "AE" } : it);
  const cols = useColumns(items);
  const variant = cols.discount ? "discount" : "plain";
  const GRID = `${GRID_BASE} ${GRID_WIDE[variant]}`;
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(items.filter((i) => i.description || i.articleNumber || i.estimate || i.quantityMax).map((i) => i.key)));
  const sectionTitle = (key: string) => sections.find((s) => s.key === key)?.title ?? "";
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const update = (index: number, patch: Partial<DraftItem>) => onChange(items.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  const remove = (index: number) => onChange(items.filter((_, i) => i !== index));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
  };
  const add = () => {
    const last = items.at(-1);
    // Steuersatz bewusst NICHT von der Vorzeile erben (sonst stille 7-%-Fehler) – nur die Einheit.
    const item = newItem(smallBusiness ? "0" : "19");
    if (section !== undefined) item.section = section;
    if (section !== undefined) {
      item.estimate = newItemEstimate; // Art des Abschnitts (Richtwert, Option, laufend) gilt auch für neue Positionen
      if (last) item.unitCode = last.unitCode;
    } else if (last) {
      item.unitCode = last.unitCode;
      item.section = last.section; // neue Zeile bleibt im Abschnitt der letzten
    }
    onChange([...items, rc(item)]);
    // Fokus auf die neue Bezeichnung
    requestAnimationFrame(() => rowRefs.current.get(item.key)?.querySelector<HTMLInputElement>("input[data-title]")?.focus());
  };
  /** Leistung aus dem Katalog: ersetzt eine leere Platzhalterzeile, sonst anhängen. */
  const addFromCatalog = (s: CatalogService) => {
    const item: DraftItem = rc({
      ...newItem(smallBusiness ? "0" : (String(s.taxRate) as DraftItem["taxRate"])),
      title: s.title,
      description: s.description ?? "",
      unitCode: s.unit,
      unitPrice: s.defaultRate.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 4 }),
      ...(section !== undefined && { section, estimate: newItemEstimate }),
    });
    const isEmpty = (it: DraftItem) => !it.title.trim() && !it.unitPrice.trim() && !it.description.trim();
    const next = items.length === 1 && isEmpty(items[0]) ? [item] : [...items, item];
    onChange(next);
    if (item.description) setExpanded((e) => new Set(e).add(item.key));
  };

  const toggle = (key: string) =>
    setExpanded((s) => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

  return (
    <div className="space-y-2">
      <div className="@container">
        <div>
          <div className={cn(GRID, "hidden border-b px-1 pb-2 text-xs font-medium text-muted-foreground @[60rem]:grid")}>
            <span />
            <span>Bezeichnung</span>
            <span className="text-right">Menge</span>
            <span>Einheit</span>
            <span className="text-right">Einzelpreis</span>
            {cols.discount && <span className="text-right">Rabatt</span>}
            <span>USt.</span>
            <span className="text-right">Gesamt</span>
            <span />
          </div>

          {items.map((it, i) => {
            const open = expanded.has(it.key);
            const line = lines[i];
            return (
              <div
                key={it.key}
                data-field={`item-${indexOf(i)}`}
                ref={(el) => {
                  if (el) rowRefs.current.set(it.key, el);
                  else rowRefs.current.delete(it.key);
                }}
                onDragOver={(e) => {
                  if (dragIndex === null) return;
                  e.preventDefault();
                  setOverIndex(i);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIndex !== null) move(dragIndex, i);
                  setDragIndex(null);
                  setOverIndex(null);
                }}
                className={cn(
                  "group border-b px-1 py-2 transition-colors",
                  dragIndex === i && "opacity-40",
                  overIndex === i && dragIndex !== null && dragIndex !== i && (dragIndex < i ? "border-b-2 border-b-ring" : "border-t-2 border-t-ring"),
                )}
              >
                <div className={GRID}>
                  <button
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      setDragIndex(i);
                      e.dataTransfer.effectAllowed = "move";
                      const row = rowRefs.current.get(it.key);
                      if (row) e.dataTransfer.setDragImage(row, 16, 16);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setOverIndex(null);
                    }}
                    className="mt-2 hidden cursor-grab text-muted-foreground/60 hover:text-foreground active:cursor-grabbing @[26rem]:block"
                    aria-label={`Position ${indexOf(i) + 1} verschieben`}
                    tabIndex={-1}
                  >
                    <GripVertical className="size-4" />
                  </button>

                  <div className="flex min-w-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggle(it.key)}
                      className="tap-target flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                      aria-label={open ? "Details ausblenden" : "Detailtext"}
                      aria-expanded={open}
                    >
                      {open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                    </button>
                    {it.section && section === undefined && (
                      <Badge variant="outline" className="num shrink-0 font-normal" title={sectionTitle(it.section)}>
                        {it.section}
                      </Badge>
                    )}
                    <Input
                      data-title
                      value={it.title}
                      onChange={(e) => update(i, { title: e.target.value })}
                      placeholder={`Position ${indexOf(i) + 1}`}
                      className="h-9"
                      aria-label={`Bezeichnung Position ${indexOf(i) + 1}`}
                    />
                  </div>

                  <div className={cn("order-last col-[1/-1] grid gap-2 @[26rem]:col-[2/-1] @[60rem]:order-none @[60rem]:contents", FIELDS[variant])}>
                    <div className="space-y-1">
                      <span className={MINI_LABEL}>Menge</span>
                    <QuantityInput item={it} allowRange={allowRange} onChange={(patch) => update(i, patch)} />
                    </div>
                    <div className="space-y-1">
                      <span className={MINI_LABEL}>Einheit</span>
                    <Select value={it.unitCode} onValueChange={(v) => update(i, { unitCode: v })}>
                      <SelectTrigger className="h-9 w-full" aria-label="Einheit">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {UNIT_ORDER.map((code) => (
                          <SelectItem key={code} value={code}>
                            {/* ISO-Einheitencode (UN/ECE Rec. 20) wird intern für die XRechnung gesetzt – hier nicht nötig */}
                            {UNIT_CODES[code].long}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    </div>
                    <div className="space-y-1">
                      <span className={MINI_LABEL}>Einzelpreis</span>
                    <Input
                      value={it.unitPrice}
                      inputMode="decimal"
                      onChange={(e) => update(i, { unitPrice: e.target.value })}
                      onBlur={(e) => update(i, { unitPrice: formatOnBlur(e.target.value, 2) })}
                      placeholder="0,00"
                      className="num h-9 text-right"
                      aria-label="Einzelpreis netto"
                    />
                    </div>
                    {cols.discount && (
                      <div className="space-y-1">
                        <span className={MINI_LABEL}>Rabatt %</span>
                        <Input
                          value={it.discountPercent}
                          inputMode="decimal"
                          onChange={(e) => update(i, { discountPercent: e.target.value })}
                          placeholder="0"
                          className="num h-9 text-right"
                          aria-label="Rabatt in Prozent"
                        />
                      </div>
                    )}
                    <div className="space-y-1">
                      <span className={MINI_LABEL}>USt.</span>
                    <Select value={smallBusiness ? "0" : it.taxRate} onValueChange={(v) => update(i, withTaxRate(v))} disabled={smallBusiness}>
                      <SelectTrigger className="num h-9 w-full" aria-label="Steuersatz">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TAX_RATES.map((r) => (
                          <SelectItem key={r} value={r} className="num">
                            {r} %
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    </div>
                  </div>

                  <div className={cn("num pt-2 text-right text-sm font-medium", it.estimate && "text-muted-foreground")}>
                    {formatCurrency(line?.net ?? 0)}
                    {it.estimate && section === undefined && <div className="text-xs font-normal">Richtwert</div>}
                    {line && line.discount > 0 && <div className="text-xs font-normal text-muted-foreground line-through">{formatCurrency(line.gross)}</div>}
                  </div>

                  <div className="flex justify-end gap-0.5 pt-0.5 opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                    <div className="flex flex-col">
                      <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} className="flex size-6 items-center justify-center rounded hover:bg-accent disabled:opacity-30" aria-label="Nach oben">
                        <ArrowUp className="size-3.5" />
                      </button>
                      <button type="button" onClick={() => move(i, i + 1)} disabled={i === items.length - 1} className="flex size-6 items-center justify-center rounded hover:bg-accent disabled:opacity-30" aria-label="Nach unten">
                        <ArrowDown className="size-3.5" />
                      </button>
                    </div>
                    <Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" onClick={() => remove(i)} aria-label={`Position ${indexOf(i) + 1} löschen`}>
                      <Trash2 />
                    </Button>
                  </div>
                </div>

                {it.receiptId && (
                  <p className="mt-1 pl-7 text-xs text-muted-foreground @[26rem]:pl-14">
                    Aus{" "}
                    <a href={`/belege/${it.receiptId}`} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-foreground">
                      Beleg<span className="sr-only"> zu Position {indexOf(i) + 1} (neuer Tab)</span>
                    </a>{" "}
                    übernommen
                  </p>
                )}
                {open && (
                  <div className={cn(GRID, "mt-2")}>
                    <span className="hidden @[26rem]:block" />
                    <div className={cn("col-[1/-1] grid gap-2 @[26rem]:col-[2/-1] @[26rem]:pl-7", cols.article ? "grid-cols-[140px_1fr]" : "grid-cols-1", DETAIL_SPAN[variant])}>
                      {cols.article && <Input value={it.articleNumber} onChange={(e) => update(i, { articleNumber: e.target.value })} placeholder="Art.-Nr." className="num h-9" aria-label="Artikelnummer" />}
                      <Textarea
                        value={it.description}
                        onChange={(e) => update(i, { description: e.target.value })}
                        placeholder="Optionaler Detailtext (erscheint unter der Bezeichnung)"
                        rows={2}
                        className="min-h-9 resize-y text-sm"
                        aria-label="Detailtext"
                      />
                      {(sections.length > 0 || allowEstimates) && (
                        <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", cols.article && "col-span-2")}>
                          {allowEstimates && (
                            <label className="flex items-center gap-2 text-sm">
                              <Switch checked={it.estimate} onCheckedChange={(v) => update(i, { estimate: v, quantityMax: v ? it.quantityMax : "" })} aria-label="Unverbindlicher Richtwert" />
                              Richtwert (nicht in der Summe)
                            </label>
                          )}
                          {sections.length > 0 && (
                            <Select
                              value=""
                              onValueChange={(v) => {
                                const target = v === "_none" ? "" : v;
                                if (onMove) onMove(i, target);
                                else update(i, { section: target });
                              }}
                            >
                              <SelectTrigger className="h-8 w-auto gap-2 border-dashed text-xs text-muted-foreground" aria-label="In anderen Abschnitt verschieben">
                                <SelectValue placeholder="Verschieben nach …" />
                              </SelectTrigger>
                              <SelectContent>
                                {(it.section || section) && <SelectItem value="_none">Ohne Abschnitt</SelectItem>}
                                {sections
                                  .filter((x) => x.key !== (section ?? it.section))
                                  .map((x) => (
                                    <SelectItem key={x.key} value={x.key}>
                                      <span className="num font-medium">{x.key}</span> {x.title}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <Plus /> Position hinzufügen
        </Button>
        <CatalogPicker services={services} onPick={addFromCatalog} />
        {extraActions}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="ml-auto size-8 text-muted-foreground" aria-label="Spalten ein- und ausblenden">
              <SlidersHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Selten gebraucht</DropdownMenuLabel>
            <DropdownMenuCheckboxItem checked={cols.discount} disabled={cols.used.discount} onCheckedChange={(v) => cols.toggle("discount", !!v)}>
              Rabatt-Spalte
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem checked={cols.article} disabled={cols.used.article} onCheckedChange={(v) => cols.toggle("article", !!v)}>
              Artikelnummer
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
