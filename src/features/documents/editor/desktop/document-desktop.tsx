"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ListTree, Lock, Monitor, MoreHorizontal, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { parseConditionLine } from "@/features/conditions/blocks";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { allSections, type DocumentStructure, newPart, newSection, type QuotePart, type QuoteSection, sectionKind, tempKey, withSectionKind } from "../../structure";
import type { DocumentDraft, DraftItem } from "../../types";
import { CatalogPicker, type CatalogService } from "../catalog-picker";
import { docWords, type DocumentViewProps, LeaveDialog } from "../view-fields";
import { dissolved } from "../dissolve-outline";
import { estimateOptions, itemAmount, quoteExtras, sectionAmount, sectionLabel } from "../quote-steps";
import { isBlankItem, itemSummary, type MobileView, requirementView, withItemAt, withItemStep, withNewItem, withoutBlankItems, withoutItem, withRestoredItem, withSection } from "../mobile/draft-steps";
import { TotalsRows } from "../totals-card";
import { ItemEditor, type ItemField } from "./item-editor";
import { OutlineNav } from "./outline-nav";
import { type Side, SideFields, sideTitle } from "./side-fields";
import { EditArea, EmptyArea, Grip, PencilMark, SidePanel } from "./parts";

type Props = DocumentViewProps & {
  /** Gliederung und Positionen zusammen ändern; Kennungen vergibt der DocumentEditor */
  onOutline: (structure: DocumentStructure, items: DraftItem[]) => void;
  /** Konditionen mit ausgefüllten Platzhaltern, wie sie im Dokument stehen */
  conditionLines: string[];
  /** Angebot ohne Gliederung: ersten Abschnitt anlegen (Teile erst auf Wunsch), vorhandene Positionen wandern hinein */
  onSplit: () => void;
  /** „Aus YAML importieren“ bei neuen Dokumenten */
  yamlImport: React.ReactNode;
};


/**
 * Rechnung und Angebot am großen Bildschirm: In der Mitte steht das Dokument. Ein Klick auf eine Position macht genau diese Zeile zu
 * Feldern, alles andere öffnet rechts. Links ordnet eine Übersicht Teile und Abschnitte. Der Entwurf, das Rechnen und das
 * Speichern gehören dem DocumentEditor, die Schritte am Entwurf teilt sie mit der Handy-Ansicht.
 */
export function DocumentDesktop(p: Props) {
  const { draft, setDraft, calc, requirements, slots } = p;
  const isInvoice = draft.type === "INVOICE";
  const words = docWords(draft.type);
  const [row, setRow] = useState<{ key: string; focus: ItemField } | null>(null);
  const [side, setSide] = useState<Side | null>(null);
  const [checking, setChecking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  /** Von hier wurde die rechte Spalte geöffnet: Dorthin geht der Fokus beim Schließen zurück */
  const opener = useRef<HTMLElement | null>(null);

  const patch = (v: Partial<DocumentDraft>) => setDraft((d) => ({ ...d, ...v }));
  const setItems = (change: (items: DraftItem[]) => DraftItem[]) => setDraft((d) => ({ ...d, items: change(d.items) }));
  const missing = (...fields: (typeof requirements)[number]["field"][]) => requirements.some((r) => fields.includes(r.field));

  const structure = draft.structure;
  const parts = structure?.parts ?? [];
  const sections = allSections(structure);
  const known = new Set(sections.map((x) => x.section.key));
  const rows = draft.items.map((item, index) => ({ item, index })).filter(({ item }) => row?.key === item.key || !(draft.items.length === 1 && isBlankItem(item)));
  const inSection = (key: string) => rows.filter((r) => r.item.section === key);
  const free = rows.filter((r) => !known.has(r.item.section));
  const printed = [...free, ...sections.flatMap(({ section }) => inSection(section.key))];
  const order = sections.length ? ["", ...known] : [];
  const sums = new Map(sections.map(({ section }) => [section.key, { label: sectionLabel(section, draft.items), amount: sectionAmount(section, draft.items, calc.lines, formatCurrency) }]));

  /** Für „Rückgängig“, das später geklickt wird als gezeichnet */
  const currentSections = useRef<string[]>([]);
  useEffect(() => {
    currentSections.current = ["", ...allSections(structure).map((x) => x.section.key)];
  }, [structure]);

  const focusLater = (selector: string) => requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(selector)?.focus());

  /** Offene Zeile verlassen, leer gebliebene fallen weg */
  const leaveRow = () => {
    setRow(null);
    setItems(withoutBlankItems);
  };
  const closeRow = () => {
    const key = row?.key;
    leaveRow();
    requestAnimationFrame(() => (root.current?.querySelector<HTMLElement>(`[data-item="${key}"]`) ?? root.current?.querySelector<HTMLElement>("[data-add-item]"))?.focus());
  };
  const openRow = (key: string, focus: ItemField = "title") => {
    if (row && row.key !== key) setItems((items) => items.filter((it) => it.key === key || !isBlankItem(it)));
    setSide(null);
    setChecking(false);
    setRow({ key, focus });
  };
  const addItem = (at: { after?: string; section?: string } = {}) => {
    const next = withNewItem(withoutBlankItems(draft.items), { smallBusiness: p.smallBusiness, reverseCharge: p.reverseCharge, ...at });
    // Beim Verlassen des Felds kam gerade noch die Zahl in deutscher Form dazu: vorhandene Zeilen vom neuesten Stand nehmen
    setItems((items) => next.items.map((it) => (it.key === next.key ? it : (items.find((x) => x.key === it.key) ?? it))));
    setSide(null);
    setRow({ key: next.key, focus: "title" });
  };
  const addFromCatalog = (s: CatalogService) => {
    const next = withNewItem(withoutBlankItems(draft.items), { smallBusiness: p.smallBusiness, reverseCharge: p.reverseCharge });
    patch({
      items: next.items.map((it) =>
        it.key === next.key
          ? {
              ...it,
              title: s.title,
              description: s.description ?? "",
              unitCode: s.unit,
              unitPrice: s.defaultRate.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 4 }),
              ...(!p.smallBusiness && !p.reverseCharge && { taxRate: String(s.taxRate), taxCategory: s.taxRate > 0 ? ("S" as const) : ("E" as const) }),
            }
          : it,
      ),
    });
    setSide(null);
    setRow({ key: next.key, focus: "quantity" });
  };
  const removeItem = (item: DraftItem, index: number) => {
    setItems((items) => withoutItem(items, item));
    setRow(null);
    focusLater("[data-add-item]");
    if (!isBlankItem(item)) toast("Position entfernt", { action: { label: "Rückgängig", onClick: () => setItems((items) => withRestoredItem(items, item, index, currentSections.current)) } });
  };

  const openSide = (next: Side) => {
    opener.current = document.activeElement as HTMLElement | null;
    if (row) leaveRow();
    setChecking(false);
    setSide(next);
  };
  const closeSide = () => {
    setSide(null);
    requestAnimationFrame(() => {
      if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
    });
  };
  // Neu geöffnet: Fokus auf die Überschrift, von dort geht es mit Tab in die Felder; Titel eines Abschnitts gleich schreiben
  const sideId = side && JSON.stringify(side);
  useEffect(() => {
    if (!sideId) return;
    (document.getElementById("d-section-title") ?? document.getElementById("d-side-title"))?.focus({ preventScroll: true });
  }, [sideId]);

  const openView = (view: MobileView) => {
    if (view.page === "item") return openRow(view.key, draft.items.find((it) => it.key === view.key)?.title.trim() ? "quantity" : "title");
    if (view.page !== "check") openSide({ page: view.page });
  };

  const outline = (next: DocumentStructure) => {
    // Teil und Abschnitt sind über ihre Stelle geöffnet, nach dem Umordnen stimmte die nicht mehr
    setSide((s) => (s?.page === "section" || s?.page === "part" ? null : s));
    p.onOutline(next, draft.items);
  };
  const setPart = (part: number, v: Partial<QuotePart>) => structure && p.onOutline({ ...structure, parts: parts.map((x, i) => (i === part ? { ...x, ...v } : x)) }, draft.items);
  const setSection = (part: number, index: number, v: Partial<QuoteSection>) => setPart(part, { sections: parts[part].sections.map((x, i) => (i === index ? { ...x, ...v } : x)) });
  const setKind = (part: number, index: number, kind: Parameters<typeof withSectionKind>[2]) => {
    if (!structure) return;
    const next = withSectionKind(parts[part].sections[index], draft.items, kind);
    p.onOutline({ ...structure, parts: parts.map((x, i) => (i === part ? { ...x, sections: x.sections.map((s, j) => (j === index ? next.section : s)) } : x)) }, next.items);
  };
  const split = () => {
    p.onSplit();
    openSide({ page: "section", part: 0, index: 0 });
  };
  const addSection = (part: number) => {
    setPart(part, { sections: [...parts[part].sections, newSection(tempKey())] });
    openSide({ page: "section", part, index: parts[part].sections.length });
  };
  const addPart = () => {
    if (!structure) return;
    p.onOutline({ ...structure, parts: [...parts, { ...newPart(tempKey()), sections: [newSection(tempKey())] }] }, draft.items);
    openSide({ page: "part", part: parts.length });
  };

  const service = !draft.serviceDateStart ? "" : draft.serviceDateEnd && draft.serviceDateEnd !== draft.serviceDateStart ? `${formatDate(draft.serviceDateStart)} bis ${formatDate(draft.serviceDateEnd)}` : formatDate(draft.serviceDateStart);
  const points = requirements.map((r) => ({ r, target: requirementView(r, draft.items) }));
  const firstPoint = points.find((x) => x.target)?.target;
  const activeSection = side?.page === "section" ? (parts[side.part]?.sections[side.index]?.key ?? null) : row ? (draft.items.find((it) => it.key === row.key)?.section ?? null) : null;

  const itemRow = ({ item, index }: { item: DraftItem; index: number }) => {
    const line = calc.lines[index];
    const own = sections.find((x) => x.section.key === item.section)?.section;
    const kind = own && sectionKind(own);
    const amount = itemAmount(item, line, formatCurrency, own, draft.items);
    const number = printed.findIndex((r) => r.index === index) + 1;
    if (row?.key === item.key)
      return (
        <li key={item.key}>
          <ItemEditor
            item={item}
            line={line}
            number={number}
            focus={row.focus}
            services={p.catalog}
            smallBusiness={p.smallBusiness}
            reverseCharge={p.reverseCharge}
            zeroRateFields={slots.zeroRateFields}
            invoice={isInvoice}
            estimate={estimateOptions(!isInvoice, own, item, draft.items)}
            amount={amount}
            sections={sections.map(({ section }) => ({ value: section.key, label: `${section.key} ${section.title}`.trim() }))}
            first={number === 1}
            last={number === printed.length}
            onChange={(v) => setItems((items) => items.map((it) => (it.key === item.key ? { ...it, ...v } : it)))}
            onSection={(section) => setItems((items) => withSection(items, item.key, section))}
            onMove={(d) => setItems((items) => withItemStep(items, item.key, d, order))}
            onRemove={() => removeItem(item, index)}
            onNext={() => addItem({ after: item.key })}
            onClose={closeRow}
          />
        </li>
      );
    const title = item.title.trim() || "Ohne Bezeichnung";
    const dragged = draft.items.find((it) => it.key === drag);
    const below = dragged?.section === item.section && draft.items.findIndex((it) => it.key === drag) < index;
    return (
      <li
        key={item.key}
        data-drag-row
        onDragOver={(e) => {
          if (!drag || drag === item.key) return;
          e.preventDefault();
          setOver(item.key);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (drag) setItems((items) => withItemAt(items, drag, item.key));
          endDrag();
        }}
        className={cn("relative border-t first:border-t-0", drag === item.key && "opacity-40", over === item.key && (below ? "shadow-[0_2px_0_var(--ring)]" : "shadow-[0_-2px_0_var(--ring)]"))}
      >
        {printed.length > 1 && (
          <Grip
            id={item.key}
            label={title}
            className="absolute top-1.5 -left-9"
            onStart={() => setDrag(item.key)}
            onEnd={endDrag}
            onStep={(d) => {
              // Wie die Pfeilknöpfe: Über die erste und letzte hinaus würde nur still der Abschnitt wechseln
              if (d < 0 ? number > 1 : number < printed.length) setItems((items) => withItemStep(items, item.key, d, order));
            }}
            onClick={() => openRow(item.key)}
          />
        )}
        <button
          type="button"
          data-item={item.key}
          onClick={(e) => openRow(item.key, (e.target as HTMLElement).closest("[data-quantity]") ? "quantity" : "title")}
          className="relative -mx-3 grid w-[calc(100%+1.5rem)] grid-cols-[minmax(0,1fr)_auto_minmax(7rem,auto)] items-baseline gap-x-4 rounded-lg px-3 py-2.5 pr-10 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="min-w-0">
            <span className="font-medium break-words">{title}</span>
            {item.description.trim() && <span className="mt-0.5 block text-sm break-words whitespace-pre-line text-muted-foreground">{item.description}</span>}
          </span>
          <span data-quantity className="num text-right text-sm text-muted-foreground">
            {item.estimate && (!kind || kind === "fest") && "Richtwert · "}
            {itemSummary(item, formatCurrency)}
          </span>
          <span className="num text-right font-medium">{amount}</span>
          <PencilMark />
        </button>
      </li>
    );
  };
  const endDrag = () => {
    setDrag(null);
    setOver(null);
  };
  const dropInto = (section: string) => {
    if (drag) setItems((items) => withSection(items, drag, section));
    endDrag();
  };

  const place = [draft.buyer.contact, draft.buyer.street, [draft.buyer.zip, draft.buyer.city].filter(Boolean).join(" ")].filter(Boolean);
  const filled = (lines?: string[]) => (lines ?? []).filter((x) => x.trim());
  const notIncluded = filled(structure?.notIncluded);
  const costNotes = filled(structure?.costNotes);
  const planOpen = requirements.some((r) => r.message.startsWith("Zahlungsplan"));
  const outlined = !checking && parts.length > 0 && !!structure;
  const third = !!side || checking;

  return (
    <div
      ref={root}
      className="space-y-5"
      onKeyDown={(e) => {
        // Esc in einer Auswahl oder einem Fenster gehört dort hin
        if (e.key !== "Escape" || e.defaultPrevented) return;
        if (side) closeSide();
      }}
    >
      <header className="sticky top-14 z-10 -mx-2 flex flex-wrap items-center gap-x-3 gap-y-2 bg-background px-2 py-3">
        {p.dirty ? (
          <Button variant="ghost" size="icon" aria-label="Zurück zur Übersicht" onClick={() => setLeaving(true)}>
            <ArrowLeft />
          </Button>
        ) : (
          <Button variant="ghost" size="icon" asChild>
            <Link href={words.base} aria-label="Zurück zur Übersicht">
              <ArrowLeft />
            </Link>
          </Button>
        )}
        <div className="mr-auto min-w-0">
          <h1 className="font-heading text-2xl font-medium tracking-[-0.035em]">{checking ? `${words.noun} prüfen` : words.noun}</h1>
          <p className="text-sm text-muted-foreground">
            <span aria-live="polite">{p.status}</span>
            {slots.origin && <> · {slots.origin}</>}
          </p>
        </div>
        <p className="mr-2 text-right leading-tight">
          <span className="block text-xs text-muted-foreground">Gesamt</span>
          <span className="num font-heading text-2xl font-medium tracking-[-0.035em]">{formatCurrency(calc.gross)}</span>
        </p>
        {p.yamlImport}
        <Button variant="outline" onClick={p.onSave} disabled={!p.canSave}>
          {p.pending && <Spinner />} Speichern <Kbd className="ml-1 hidden lg:inline-flex">⌘S</Kbd>
        </Button>
        {checking ? (
          <>
            <Button variant="outline" onClick={() => setChecking(false)}>
              Weiter bearbeiten
            </Button>
            {firstPoint ? (
              <Button onClick={() => openView(firstPoint)}>Fehlendes ergänzen</Button>
            ) : (
              <Button disabled={p.pending || points.length > 0} onClick={p.onFinalize}>
                <Lock /> {words.finalize}
              </Button>
            )}
          </>
        ) : (
          <Button
            onClick={() => {
              if (row) leaveRow();
              setSide(null);
              setChecking(true);
              window.scrollTo({ top: 0 });
            }}
          >
            Prüfen
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Weitere Aktionen">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem onSelect={p.onClassic}>
              <Monitor /> Zur bisherigen Ansicht
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {slots.menu}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {slots.companyNotice}

      {/* Drei Spalten erst ab 1536 px. Darunter weicht die Übersicht, solange rechts etwas offen ist. */}
      <div
        className={cn(
          "grid grid-cols-[minmax(0,1fr)] items-start gap-6",
          outlined && !third && "xl:grid-cols-[232px_minmax(0,1fr)]",
          outlined && third && "xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[232px_minmax(0,1fr)_360px]",
          !outlined && third && "xl:grid-cols-[minmax(0,1fr)_360px]",
        )}
      >
        {outlined && structure && (
          <div className={cn("max-xl:rounded-xl max-xl:border max-xl:bg-card max-xl:p-4 xl:sticky xl:top-34 xl:max-h-[calc(100svh-9.5rem)] xl:overflow-y-auto xl:p-0.5", third && "xl:max-2xl:hidden")}>
            <OutlineNav
              structure={structure}
              sums={sums}
              active={activeSection}
              dragging={!!drag}
              onOutline={outline}
              onJump={(key) => document.getElementById(`d-section-${key}`)?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
              onAddSection={addSection}
              onAddPart={addPart}
              onDropItem={dropInto}
              onDissolve={isInvoice ? undefined : () => p.onOutline(...dissolved(structure, draft.items))}
            />
          </div>
        )}

        {checking ? (
          <div className="mx-auto w-full max-w-[210mm]">{slots.preview}</div>
        ) : (
          <article aria-label={words.noun} className="mx-auto @container w-full max-w-4xl space-y-5 rounded-xl bg-card px-10 py-8 text-card-foreground ring-1 ring-foreground/[0.05] dark:ring-foreground/10">
            <div className="grid grid-cols-1 gap-x-10 gap-y-4 @lg:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
              {draft.buyer.name.trim() ? (
                <EditArea active={side?.page === "buyer"} onClick={() => openSide({ page: "buyer" })}>
                  <span className="block font-medium">{draft.buyer.name}</span>
                  {place.map((x) => (
                    <span key={x} className="block text-sm">
                      {x}
                    </span>
                  ))}
                  {missing("buyer") && <span className="mt-0.5 block text-sm text-status-open">Angaben zum Kunden fehlen noch</span>}
                </EditArea>
              ) : (
                <EmptyArea title="Kunde wählen" hint={isInvoice ? "Anschrift und Zahlungsziel kommen von selbst" : "Anschrift und Steuerart kommen von selbst"} onClick={() => openSide({ page: "buyer" })} />
              )}
              <EditArea active={side?.page === "dates"} onClick={() => openSide({ page: "dates" })}>
                <span className="block font-medium">{draft.issueDate ? `Vom ${formatDate(draft.issueDate)}` : `${words.noun}sdatum`}</span>
                {isInvoice ? (
                  <>
                    {draft.dueDate ? <span className="block text-sm">Fällig am {formatDate(draft.dueDate)}</span> : <span className="block text-sm text-status-open">Fälligkeit fehlt noch</span>}
                    {service ? <span className="block text-sm">Leistung {service}</span> : <span className={cn("block text-sm", missing("serviceDateStart") ? "text-status-open" : "text-muted-foreground")}>Leistungszeitraum fehlt noch</span>}
                  </>
                ) : (
                  <>
                    <span className="block text-sm">{draft.validUntil ? `Gültig bis ${formatDate(draft.validUntil)}` : "Ohne Frist gültig"}</span>
                    {service && <span className="block text-sm">Leistung {service}</span>}
                  </>
                )}
              </EditArea>
            </div>

            <EditArea active={side?.page === "text"} onClick={() => openSide({ page: "text" })}>
              {draft.subject.trim() ? (
                <span className="block font-heading text-xl font-semibold break-words">{draft.subject}</span>
              ) : (
                <span className="flex items-center gap-1.5 font-medium">
                  <Plus className="size-4" aria-hidden /> Betreff ergänzen
                </span>
              )}
              <span className="mt-1 block text-sm">{draft.structure?.salutation.trim() || p.defaults.salutation}</span>
              <span className="mt-1 block text-sm break-words whitespace-pre-line">{draft.introText.trim() || p.defaults.intro}</span>
            </EditArea>

            <section aria-label="Positionen" className="space-y-4 border-y py-4">
              {rows.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  Klick zum Ändern{printed.length > 1 && ", am Griff ziehen zum Verschieben"}. <Kbd>Tab</Kbd> nächstes Feld, <Kbd>Enter</Kbd> nächste Position, <Kbd>Esc</Kbd> fertig
                </p>
              )}
              {free.length > 0 && (
                <div>
                  {sections.length > 0 && <h2 className="text-sm font-medium text-muted-foreground">Ohne Abschnitt</h2>}
                  <ul>{free.map(itemRow)}</ul>
                </div>
              )}
              {!sections.length && rows.length === 0 && (
                <EmptyArea addItem title="Erste Position" hint="Bezeichnung, Menge und Preis eintragen oder aus dem Katalog übernehmen" onClick={() => addItem()} />
              )}
              <div className="flex flex-wrap items-center gap-2">
                {(sections.length > 0 || rows.length > 0) && (
                  <Button type="button" variant="outline" size="sm" data-add-item onClick={() => addItem()}>
                    <Plus /> {sections.length ? "Position ohne Abschnitt" : "Position hinzufügen"}
                  </Button>
                )}
                {p.catalog.length > 0 && <CatalogPicker services={p.catalog} onPick={addFromCatalog} />}
                {slots.imports}
                {!isInvoice && !parts.length && (
                  <Button type="button" variant="outline" size="sm" onClick={split}>
                    <ListTree /> In Abschnitte gliedern
                  </Button>
                )}
              </div>
              {!isInvoice && !parts.length && <p className="text-sm text-muted-foreground">Abschnitte brauchst du für größere Angebote: mit Zwischensummen, Richtwerten, Optionen und laufenden Kosten.</p>}
              {isInvoice && sections.length > 0 && <p className="text-sm text-muted-foreground">Ohne Abschnitt steht Zusätzliches, das nicht im Angebot war, z. B. Fahrtkosten.</p>}

              {parts.map((part, partIndex) => (
                <div key={partIndex} className="space-y-4">
                  {(part.key || part.title) && (
                    <EditArea active={side?.page === "part" && side.part === partIndex} onClick={() => openSide({ page: "part", part: partIndex })}>
                      <span className="block font-heading text-lg font-semibold break-words">{`${part.key} ${part.title.trim() || "Teil ohne Titel"}`.trim()}</span>
                      {[part.summary, part.period, part.description].filter((x) => x.trim()).map((x) => (
                        <span key={x} className="block text-sm break-words whitespace-pre-line text-muted-foreground">
                          {x}
                        </span>
                      ))}
                    </EditArea>
                  )}
                  {part.sections.map((section, index) => {
                    const own = inSection(section.key);
                    return (
                      <div
                        key={section.key}
                        onDragOver={(e) => {
                          // Auf den Abschnitt selbst: ans Ende; über einer Position übernimmt deren Zeile
                          if (!drag || (e.target as HTMLElement).closest("[data-drag-row]")) return;
                          e.preventDefault();
                          setOver(`into-${section.key}`);
                        }}
                        onDrop={(e) => {
                          if (e.defaultPrevented) return;
                          e.preventDefault();
                          dropInto(section.key);
                        }}
                        className={cn("rounded-lg", over === `into-${section.key}` && "ring-2 ring-ring ring-offset-4 ring-offset-card")}
                      >
                        <EditArea id={`d-section-${section.key}`} active={side?.page === "section" && side.part === partIndex && side.index === index} onClick={() => openSide({ page: "section", part: partIndex, index })}>
                          <span className="flex justify-between gap-4 font-semibold">
                            <span className="min-w-0 break-words">
                              {section.key} {section.title.trim() || "Abschnitt ohne Titel"}
                            </span>
                            <span className="shrink-0 text-right">
                              {sums.get(section.key)?.label && <span className="font-normal text-muted-foreground">{sums.get(section.key)?.label} </span>}
                              <span className="num">{sums.get(section.key)?.amount}</span>
                            </span>
                          </span>
                          {sectionTexts(section).map((x) => (
                            <span key={x} className="mt-0.5 block text-sm break-words whitespace-pre-line text-muted-foreground">
                              {x}
                            </span>
                          ))}
                        </EditArea>
                        {own.length > 0 && <ul className="border-t">{own.map(itemRow)}</ul>}
                        <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => addItem({ section: section.key })}>
                          <Plus /> Position in {section.key}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              ))}
              {slots.notices}
            </section>

            <div className="ml-auto w-full max-w-sm space-y-2">
              <TotalsRows calc={calc} smallBusiness={p.smallBusiness} extras={isInvoice ? [] : quoteExtras(structure, draft.items, calc.lines, formatCurrency)} />
            </div>

            {!isInvoice && (
              <>
                {p.planLines.length > 0 && (
                  <EditArea active={side?.page === "plan"} onClick={() => openSide({ page: "plan" })}>
                    <span className="block text-sm font-medium">Zahlungsplan</span>
                    {p.planLines.map((x) => (
                      <span key={x} className="num mt-0.5 block text-sm break-words">
                        {x}
                      </span>
                    ))}
                    {planOpen && <span className="mt-0.5 block text-sm text-status-open">Anteile fehlen noch oder sind zu hoch</span>}
                  </EditArea>
                )}
                {(notIncluded.length > 0 || costNotes.length > 0) && (
                  <EditArea active={side?.page === "scope"} onClick={() => openSide({ page: "scope" })}>
                    <ScopeList title="Nicht enthalten" intro={structure?.notIncludedIntro} items={notIncluded} />
                    <ScopeList title="Hinweise zu den Kosten" items={costNotes} />
                  </EditArea>
                )}
                <div className="flex flex-wrap gap-2 empty:hidden">
                  {!p.planLines.length && (
                    <Button type="button" variant="outline" size="sm" onClick={() => openSide({ page: "plan" })}>
                      <Plus /> Zahlungsplan
                    </Button>
                  )}
                  {!notIncluded.length && !costNotes.length && (
                    <Button type="button" variant="outline" size="sm" onClick={() => openSide({ page: "scope" })}>
                      <Plus /> Nicht enthalten und Kostenhinweise
                    </Button>
                  )}
                </div>
              </>
            )}
            <EditArea active={side?.page === "closing"} onClick={() => openSide({ page: "closing" })}>
              <span className="block text-sm break-words whitespace-pre-line">{draft.closingText.trim() || p.defaults.closing || "Schlusstext ergänzen"}</span>
              {p.conditionLines.map((x) => {
                const { title, text } = parseConditionLine(x);
                return (
                  <span key={x} className="mt-1.5 block text-sm break-words">
                    {title && <span className="font-medium">{title}: </span>}
                    {text}
                  </span>
                );
              })}
              {p.conditionLines.length === 0 && <span className="mt-1.5 block text-sm text-muted-foreground">Keine Bedingungen</span>}
            </EditArea>
            <EditArea active={side?.page === "more"} onClick={() => openSide({ page: "more" })}>
              <span className="block text-sm font-medium">Weitere Angaben</span>
              <span className="block text-sm text-muted-foreground">{p.moreSummary}</span>
            </EditArea>
          </article>
        )}

        {side && !checking && (
          <SidePanel title={sideTitle(side, parts)} onClose={closeSide}>
            <SideFields {...p} side={side} patch={patch} setPart={setPart} setSection={setSection} setKind={setKind} onRemoved={closeSide} />
          </SidePanel>
        )}
        {checking && (
          <aside aria-label="Prüfung" className="space-y-5 xl:sticky xl:top-34">
            {points.length === 0 ? (
              <p className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="size-5 text-status-paid" aria-hidden /> {isInvoice ? "Alle Pflichtangaben sind da." : "Alles Nötige ist da."}
              </p>
            ) : (
              <div className="space-y-2">
                <h2 className="font-medium">{points.length === 1 ? "Ein Punkt fehlt noch" : `${points.length} Punkte fehlen noch`}</h2>
                <ul className="divide-y overflow-hidden rounded-xl border bg-card">
                  {points.map(({ r, target }) => (
                    <li key={r.message} className="space-y-2 px-4 py-3 text-sm">
                      <p>{r.message}</p>
                      {r.ref && <p className="text-muted-foreground">{r.ref}</p>}
                      {target ? (
                        <Button type="button" variant="outline" size="sm" onClick={() => openView(target)}>
                          Ergänzen<span className="sr-only">: {r.message}</span>
                        </Button>
                      ) : (
                        r.field === "seller" && (
                          <Button asChild variant="outline" size="sm">
                            <a href="/einstellungen" target="_blank" rel="noopener">
                              Einstellungen öffnen<span className="sr-only"> (neuer Tab)</span>
                            </a>
                          </Button>
                        )
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {isInvoice && (
              <div>
                <h2 className="mb-2 font-medium">E-Rechnung</h2>
                {slots.eInvoice}
              </div>
            )}
          </aside>
        )}
      </div>

      <LeaveDialog open={leaving} onOpenChange={setLeaving} pending={p.pending} onLeave={p.onLeave} />
    </div>
  );
}

/** Zusatztexte eines Abschnitts, wie sie im Dokument bei ihm stehen */
const sectionTexts = (s: QuoteSection) => [s.period, s.condition, s.description, s.result && `Ergebnis: ${s.result}`, s.billing && `Abrechnung: ${s.billing}`, ...s.notes.map((n) => n.replace(/\*\*/g, ""))].map((x) => x.trim()).filter(Boolean);

function ScopeList({ title, intro, items }: { title: string; intro?: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <span className="mb-2 block text-sm last:mb-0">
      <span className="block font-medium">{title}</span>
      {intro?.trim() && <span className="block">{intro}</span>}
      {items.map((x, i) => (
        <span key={i} className="block break-words">
          – {x}
        </span>
      ))}
    </span>
  );
}
