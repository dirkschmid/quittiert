"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, CheckCircle2, Lock, MoreHorizontal, Pencil, Plus, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { pickerHistory } from "@/components/picker";
import { BackButton } from "@/components/back-button";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { formatCount, formatCurrency, formatDate } from "@/lib/format";
import type { EditorCustomer } from "../../queries";
import type { Requirement } from "../../requirements";
import { allSections, type DocumentStructure, type QuoteSection, sectionKind } from "../../structure";
import type { DocumentDraft, DraftItem } from "../../types";
import { type CatalogService, CatalogPicker, fromCatalog } from "../catalog-picker";
import { movePart, stepSection } from "../desktop/outline-steps";
import { dissolved, DissolveOutline } from "../dissolve-outline";
import { type OnOutline, outlineActions } from "../outline-actions";
import { PartFields, SectionFields } from "../outline-fields";
import { estimateOptions, itemAmount, quoteExtras, sectionAmount, sectionLabel } from "../quote-steps";
import { BuyerFields, DateFields, docWords, type DocumentViewProps, TextFields } from "../view-fields";
import { TotalsCard } from "../totals-card";
import { isBlankItem, itemSummary, type MobileView, requirementView, withItemStep, withNewItem, withoutBlankItems, withoutItem, withRestoredItem, withSection } from "./draft-steps";
import { ItemPanel } from "./item-panel";
import { Panel, Row, RowGroup } from "./panel";

type Props = DocumentViewProps & {
  /** Seite offen? Dann bleibt diese Ansicht auch im Querformat stehen */
  onPanel: (open: boolean) => void;
  onOutline: OnOutline;
  /** Angebot ohne Gliederung: ersten Abschnitt anlegen, vorhandene Positionen wandern hinein */
  onSplit: () => void;
};

/**
 * Rechnung und Angebot am Handy: Die Übersicht liest sich wie das Dokument selbst, ein Tipp auf eine Zeile öffnet eine eigene Seite
 * mit nur diesen Feldern. Der Entwurf, das Rechnen und das Speichern gehören dem DocumentEditor.
 */
export function DocumentMobile(p: Props) {
  const { draft, setDraft, calc, requirements, slots } = p;
  const { view, open, close } = usePanels(() => setDraft((d) => ({ ...d, items: withoutBlankItems(d.items) })), p.onPanel);
  const patch = (v: Partial<DocumentDraft>) => setDraft((d) => ({ ...d, ...v }));
  const isInvoice = draft.type === "INVOICE";
  const words = docWords(draft.type);
  const missing = (...fields: Requirement["field"][]) => requirements.some((r) => fields.includes(r.field));

  const sections = allSections(draft.structure);
  const rows = draft.items.map((item, index) => ({ item, index })).filter(({ item }) => !(draft.items.length === 1 && isBlankItem(item)));
  const known = new Set(sections.map((x) => x.section.key));
  const parts = draft.structure?.parts ?? [];
  const actions = outlineActions(draft.structure, draft.items, p.onOutline);
  const free = rows.filter((r) => !known.has(r.item.section));
  const freeGroup = { key: "", title: sections.length ? "Ohne Abschnitt" : "", section: undefined, kind: "fest" as const, label: "", amount: formatCurrency(free.reduce((sum, r) => sum + (r.item.estimate ? 0 : (calc.lines[r.index]?.net ?? 0)), 0)), rows: free };
  // Auch leere Abschnitte zeigen: Dort lässt sich direkt eine Position anlegen
  const groupOf = (section: QuoteSection) => ({
    key: section.key,
    title: `${section.key} ${section.title.trim() || "Ohne Titel"}`,
    section,
    kind: sectionKind(section),
    label: sectionLabel(section, draft.items),
    amount: sectionAmount(section, draft.items, calc.lines, formatCurrency),
    rows: rows.filter((r) => r.item.section === section.key),
  });
  type Group = ReturnType<typeof groupOf> | typeof freeGroup;
  // Wie im PDF: Positionen ohne Abschnitt stehen vor den Teilen
  const printed = [...free, ...sections.flatMap(({ section }) => groupOf(section).rows)];
  /** Abschnitte in Druckreihenfolge, damit eine Position beim Sortieren in den nächsten wandern kann */
  const order = sections.length ? ["", ...sections.map((x) => x.section.key)] : [];
  const [wantsSort, setSorting] = useState(false);
  const sortable = rows.length > 1 || sections.length > 1;
  const sorting = wantsSort && sortable;
  /** Verschieben und den Fokus mitnehmen: Die Kennungen vergibt der Editor neu, die Stelle steht fest */
  const reorder = (next: DocumentStructure, focus: string, direction: 1 | -1) => {
    p.onOutline(next, draft.items);
    requestAnimationFrame(() => {
      const row = document.querySelector(`[data-outline="${focus}"]`);
      (row?.querySelector<HTMLElement>(`[data-step="${direction}"]:not(:disabled)`) ?? row?.querySelector<HTMLElement>("[data-step]:not(:disabled)"))?.focus();
    });
  };
  const moveSection = (key: string, direction: 1 | -1) => {
    const next = stepSection(draft.structure!, key, direction);
    reorder(next, `section-${allSections(next).findIndex((x) => x.section.key === key)}`, direction);
  };
  const split = () => {
    p.onSplit();
    open({ page: "section", part: 0, index: 0 });
  };

  const addItem = (at: { after?: string; section?: string } = {}) => {
    // Beim Weiterblättern leere Zeilen aufräumen, damit keine halbe Position stehen bleibt
    const next = withNewItem(draft.items, { smallBusiness: p.smallBusiness, reverseCharge: p.reverseCharge, ...at });
    patch({ items: next.items });
    open({ page: "item", key: next.key });
  };
  const addFromCatalog = (s: CatalogService) => {
    const next = withNewItem(draft.items, { smallBusiness: p.smallBusiness, reverseCharge: p.reverseCharge });
    patch({ items: next.items.map((it) => (it.key === next.key ? { ...it, ...fromCatalog(s, p) } : it)) });
    open({ page: "item", key: next.key });
  };

  const service = !draft.serviceDateStart ? "" : draft.serviceDateEnd && draft.serviceDateEnd !== draft.serviceDateStart ? `${formatDate(draft.serviceDateStart)} bis ${formatDate(draft.serviceDateEnd)}` : formatDate(draft.serviceDateStart);
  const place = [draft.buyer.street, [draft.buyer.zip, draft.buyer.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const conditions = draft.structure?.conditions.length ?? 0;
  const scope = [...(draft.structure?.notIncluded ?? []), ...(draft.structure?.costNotes ?? [])].filter((x) => x.trim());

  const group = (g: Group, at?: { part: number; index: number }) => {
    const flat = sections.findIndex((x) => x.section.key === g.key);
    return (
      <div key={g.key} className="space-y-1.5">
        {g.title && (
          <div data-outline={at && `section-${flat}`} className="flex items-center gap-2 px-1 text-sm text-muted-foreground">
            <h3 className="min-w-0 flex-1 font-medium break-words">{g.title}</h3>
            {(g.rows.length > 1 || g.label) && (
              <p className="shrink-0 text-right">
                {g.label && <span className="block">{g.label}</span>}
                {g.rows.length > 0 && <span className="num">{g.amount}</span>}
              </p>
            )}
            {at &&
              (sorting ? (
                sections.length > 1 && <Steps name={`Abschnitt ${g.key}`} first={flat === 0 && at.part === 0} last={flat === sections.length - 1 && at.part === parts.length - 1} onMove={(d) => moveSection(g.key, d)} />
              ) : (
                <EditButton label={`Abschnitt ${g.key} bearbeiten`} onClick={() => open({ page: "section", ...at })} />
              ))}
          </div>
        )}
        {g.rows.length > 0 && (
          <RowGroup>
            {g.rows.map(({ item, index }) =>
              sorting ? (
                <SortRow key={item.key} title={item.title.trim() || "Ohne Bezeichnung"} onMove={(d) => patch({ items: withItemStep(draft.items, item.key, d, order) })} first={index === printed[0]?.index} last={index === printed.at(-1)?.index} />
              ) : (
                <Row key={item.key} title={item.title.trim() || "Ohne Bezeichnung"} sub={`${item.estimate && g.kind === "fest" ? "Richtwert · " : ""}${itemSummary(item, formatCurrency)}`} amount={itemAmount(item, calc.lines[index], formatCurrency, g.section, draft.items)} onClick={() => open({ page: "item", key: item.key })} />
              ),
            )}
          </RowGroup>
        )}
        {g.key && !sorting && (
          <Button variant="outline" className="h-11" onClick={() => addItem({ section: g.key })}>
            <Plus /> Position<span className="sr-only"> in {g.title}</span>
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-20">
      <header className="flex items-start gap-1">
        <BackButton href={words.base} label="Zurück zur Übersicht" />
        <div className="min-w-0 flex-1 pt-1">
          <h1 className="font-heading text-2xl font-medium tracking-[-0.035em]">{words.noun}</h1>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {p.status}
          </p>
        </div>
        <Button variant="outline" className="h-11" onClick={p.onSave} disabled={!p.canSave}>
          Speichern
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-11" aria-label="Weitere Aktionen">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem onSelect={p.onClassic}>
              <Smartphone /> Zur bisherigen Ansicht
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {slots.menu}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {slots.origin && <p className="text-sm text-muted-foreground">{slots.origin}</p>}
      {slots.companyNotice}

      <RowGroup>
        <Row empty={!draft.buyer.name.trim()} title={draft.buyer.name.trim() || "Kunde wählen"} sub={place || (draft.buyer.name ? null : isInvoice ? "Anschrift und Zahlungsziel kommen von selbst" : "Anschrift und Steuerart kommen von selbst")} open={draft.buyer.name.trim() && missing("buyer") ? "Angaben zum Kunden fehlen noch" : null} onClick={() => open({ page: "buyer" })} />
        <Row
          title={draft.issueDate ? `${words.noun} vom ${formatDate(draft.issueDate)}` : `${words.noun}sdatum`}
          sub={[isInvoice ? draft.dueDate && `Fällig am ${formatDate(draft.dueDate)}` : draft.validUntil ? `Gültig bis ${formatDate(draft.validUntil)}` : "Ohne Frist", service && `Leistung ${service}`].filter(Boolean).join(" · ")}
          open={missing("dueDate") ? "Fälligkeit fehlt noch" : missing("serviceDateStart", "serviceDateEnd") ? "Leistungszeitraum fehlt noch" : null}
          onClick={() => open({ page: "dates" })}
        />
        <Row title={draft.subject.trim() || "Betreff und Einleitung"} sub={draft.introText.trim() || "Einleitung aus dem Layout"} onClick={() => open({ page: "text" })} />
      </RowGroup>

      <section aria-labelledby="m-items" className="space-y-3">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h2 id="m-items" className="text-lg font-medium">
            Positionen
          </h2>
          {sortable && (
            <Button variant="outline" className="h-11" aria-pressed={sorting} onClick={() => setSorting(!sorting)}>
              {sorting ? <Check /> : <ArrowUpDown />} {sorting ? "Sortieren beenden" : "Sortieren"}
            </Button>
          )}
        </div>
        {free.length > 0 && group(freeGroup)}
        {parts.map((part, pi) => {
          const name = `${part.key} ${part.title}`.trim();
          return (
            <div key={pi} className="space-y-3">
              {name && (
                <div data-outline={`part-${pi}`} className="flex items-center gap-2 px-1 pt-2">
                  <p className="min-w-0 flex-1 text-base font-medium break-words">{part.title.trim() ? name : `Teil ${part.key}`}</p>
                  {sorting ? (
                    parts.length > 1 && <Steps name={`Teil ${part.key}`} first={pi === 0} last={pi === parts.length - 1} onMove={(d) => reorder(movePart(draft.structure!, pi, pi + d), `part-${pi + d}`, d)} />
                  ) : (
                    <EditButton label={`Teil ${part.key} bearbeiten`} onClick={() => open({ page: "part", part: pi })} />
                  )}
                </div>
              )}
              {part.sections.map((section, index) => group(groupOf(section), { part: pi, index }))}
              {!sorting && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" className="h-11" onClick={() => open({ page: "section", part: pi, index: actions.addSection(pi) })}>
                    <Plus /> Abschnitt{part.key && <span className="sr-only"> in Teil {part.key}</span>}
                  </Button>
                  {!name && (
                    <Button variant="outline" className="h-11" onClick={() => open({ page: "part", part: pi })}>
                      <Pencil /> Überschrift
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {!sorting && (
          <>
            {parts.length > 0 && (
              <div className="flex flex-wrap gap-2 border-t pt-3 [&_button]:h-11 [&_button]:px-4 [&_button]:text-sm">
                <Button variant="outline" onClick={() => open({ page: "part", part: actions.addPart() })}>
                  <Plus /> Teil
                </Button>
                {!isInvoice && <DissolveOutline hasExtras={sections.some(({ section }) => section.option || section.cycle)} onDissolve={() => p.onOutline(...dissolved(draft.structure!, draft.items))} />}
              </div>
            )}
            <Button variant="outline" className="h-12 w-full text-base" onClick={() => addItem()}>
              <Plus /> {sections.length ? "Position ohne Abschnitt" : "Position hinzufügen"}
            </Button>
            {!isInvoice && parts.length === 0 && (
              <RowGroup>
                <Row empty title="In Abschnitte gliedern" sub="Für Optionen, Richtwerte, laufende Kosten oder mehrere Teile" onClick={split} />
              </RowGroup>
            )}
          </>
        )}
        <div className="flex flex-wrap gap-2 empty:hidden">
          {p.catalog.length > 0 && <CatalogPicker services={p.catalog} onPick={addFromCatalog} />}
          {slots.imports}
        </div>
        {slots.notices}
      </section>

      {rows.length > 0 && <TotalsCard calc={calc} smallBusiness={p.smallBusiness} extras={isInvoice ? [] : quoteExtras(draft.structure, draft.items, calc.lines, formatCurrency)} />}

      <RowGroup>
        {!isInvoice && (
          <>
            <Row empty={!p.planLines.length} title="Zahlungsplan" sub={p.planLines.join(" · ") || "Abschläge vor Projektende, optional"} open={requirements.some((r) => r.message.startsWith("Zahlungsplan")) ? "Anteile fehlen noch oder sind zu hoch" : null} onClick={() => open({ page: "plan" })} />
            <Row empty={!scope.length} title="Nicht enthalten und Kostenhinweise" sub={scope.join(" · ") || "Optional"} onClick={() => open({ page: "scope" })} />
          </>
        )}
        <Row title="Schlusstext und Bedingungen" sub={[conditions > 0 && formatCount(conditions, "Bedingung", "Bedingungen"), draft.closingText.trim() || "Schlusstext aus dem Layout"].filter(Boolean).join(" · ")} onClick={() => open({ page: "closing" })} />
        <Row title="Weitere Angaben" sub={p.moreSummary} onClick={() => open({ page: "more" })} />
      </RowGroup>
      {slots.preview}

      {/* Betrag und nächster Schritt bleiben beim Scrollen in Daumennähe (DESIGN_PRINCIPLES §7a) */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 flex items-center gap-4 border-t bg-background px-4 pt-2 pb-5">
        <p className="min-w-0 flex-1 leading-tight">
          <span className="block text-sm text-muted-foreground">Gesamt</span>
          <span className="num text-xl font-semibold">{formatCurrency(calc.gross)}</span>
        </p>
        <Button className="h-12 px-6 text-base" onClick={() => open({ page: "check" })}>
          Prüfen
        </Button>
      </div>

      <Dialog open={!!view} onOpenChange={(o) => !o && close()}>
        {view && <Page key={view.page === "item" ? view.key : JSON.stringify(view)} {...p} view={view} open={open} close={close} patch={patch} addItem={addItem} />}
      </Dialog>

    </div>
  );
}

const EditButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button variant="outline" size="icon" className="size-11 shrink-0 text-foreground" aria-label={label} onClick={onClick}>
    <Pencil />
  </Button>
);

/** Große Pfeile statt Ziehen, das am Handy dem Scrollen in die Quere kommt */
function Steps({ name, onMove, first, last }: { name: string; onMove: (direction: 1 | -1) => void; first: boolean; last: boolean }) {
  return (
    <>
      <Button variant="outline" size="icon" className="size-11 shrink-0 text-foreground" data-step={-1} disabled={first} onClick={() => onMove(-1)} aria-label={`${name} nach oben`}>
        <ArrowUp />
      </Button>
      <Button variant="outline" size="icon" className="size-11 shrink-0 text-foreground" data-step={1} disabled={last} onClick={() => onMove(1)} aria-label={`${name} nach unten`}>
        <ArrowDown />
      </Button>
    </>
  );
}

/** Zeile beim Sortieren */
function SortRow({ title, ...steps }: { title: string; onMove: (direction: 1 | -1) => void; first: boolean; last: boolean }) {
  return (
    <div className="flex min-h-16 items-center gap-2 py-2 pr-3 pl-4">
      <p className="line-clamp-2 min-w-0 flex-1 text-base leading-snug font-medium break-words">{title}</p>
      <Steps name={title} {...steps} />
    </div>
  );
}

type PageProps = Props & { view: MobileView; open: (v: MobileView) => void; close: () => void; patch: (v: Partial<DocumentDraft>) => void; addItem: (at?: { after?: string; section?: string }) => void };

/** Die geöffnete Seite */
function Page({ view, open, close, patch, addItem, ...p }: PageProps) {
  const { draft, errors, slots } = p;
  const isInvoice = draft.type === "INVOICE";
  const words = docWords(draft.type);
  const done = (
    <Button className="h-12 flex-1 text-base" onClick={close}>
      Fertig
    </Button>
  );

  switch (view.page) {
    case "item": {
      const index = draft.items.findIndex((it) => it.key === view.key);
      const item = draft.items[index];
      if (!item) return null;
      const own = allSections(draft.structure).find((x) => x.section.key === item.section)?.section;
      const update = (v: Partial<DraftItem>) => p.setDraft((d) => ({ ...d, items: d.items.map((it) => (it.key === item.key ? { ...it, ...v } : it)) }));
      // Verschieben innerhalb des Abschnitts, sonst passiert in gegliederten Rechnungen scheinbar nichts
      const siblings = draft.items.map((it, i) => ({ it, i })).filter(({ it }) => it.section === item.section);
      const local = siblings.findIndex(({ i }) => i === index);
      const move = (direction: 1 | -1) => {
        const target = siblings[local + direction];
        if (!target) return;
        const next = [...draft.items];
        [next[index], next[target.i]] = [next[target.i], next[index]];
        patch({ items: next });
      };
      const remove = () => {
        const before = draft.items;
        patch({ items: withoutItem(before, item) });
        close();
        if (!isBlankItem(item)) toast("Position entfernt", { action: { label: "Rückgängig", onClick: () => p.setDraft((d) => ({ ...d, items: withRestoredItem(d.items, item, index) })) } });
      };
      return (
        <ItemPanel
          item={item}
          invoice={isInvoice}
          estimate={estimateOptions(!isInvoice, own, item, draft.items)}
          amount={itemAmount(item, p.calc.lines[index], formatCurrency, own, draft.items)}
          position={local + 1}
          count={siblings.length}
          services={p.catalog}
          smallBusiness={p.smallBusiness}
          reverseCharge={p.reverseCharge}
          zeroRateFields={slots.zeroRateFields}
          sections={allSections(draft.structure).map(({ section }) => ({ value: section.key, label: `${section.key} ${section.title}` }))}
          onChange={update}
          onSection={(section) => p.setDraft((d) => ({ ...d, items: withSection(d.items, item.key, section) }))}
          onMove={move}
          onRemove={remove}
          onNext={() => addItem({ after: item.key })}
          onDone={close}
        />
      );
    }

    case "part":
      return (
        <Panel title={`Teil ${draft.structure?.parts[view.part]?.key ?? ""}`.trim()} description="Überschrift über mehreren Abschnitten" footer={done}>
          <PartFields draft={draft} actions={outlineActions(draft.structure, draft.items, p.onOutline)} part={view.part} touch onRemoved={close} />
        </Panel>
      );

    case "section": {
      const section = draft.structure?.parts[view.part]?.sections[view.index];
      return (
        <Panel
          title={`Abschnitt ${section?.key ?? ""}`.trim()}
          description="Titel, Art und Angaben zum Abschnitt"
          footer={
            <>
              {/* Frisch angelegt: Der nächste Schritt ist fast immer die erste Position */}
              {section && !draft.items.some((it) => it.section === section.key && !isBlankItem(it)) && (
                <Button variant="outline" className="h-12 text-base" onClick={() => addItem({ section: section.key })}>
                  <Plus /> Position
                </Button>
              )}
              {done}
            </>
          }
        >
          <SectionFields draft={draft} actions={outlineActions(draft.structure, draft.items, p.onOutline)} part={view.part} index={view.index} touch onRemoved={close} />
        </Panel>
      );
    }

    case "buyer":
      return <BuyerPage {...p} patch={patch} close={close} done={done} />;

    case "dates":
      return (
        <Panel title="Datum und Frist" description={isInvoice ? "Rechnungsdatum, Leistungszeitraum und Fälligkeit" : "Angebotsdatum, Gültigkeit und Zeitraum"} footer={done}>
          <DateFields draft={draft} patch={patch} errors={errors} id="m" touch />
        </Panel>
      );

    case "text":
      return (
        <Panel title="Betreff und Einleitung" description={`Steht ${words.inside} über den Positionen`} footer={done}>
          <TextFields draft={draft} patch={patch} defaults={p.defaults} onSalutation={p.onSalutation} onAddressForm={p.onAddressForm} id="m" touch />
        </Panel>
      );

    case "closing":
      return (
        <Panel title="Schlusstext und Bedingungen" description={`Steht ${words.inside} unter der Summe`} footer={done}>
          <Field>
            <FieldLabel htmlFor="m-closing">Schlusstext</FieldLabel>
            <Textarea id="m-closing" rows={5} value={draft.closingText} onChange={(e) => patch({ closingText: e.target.value })} placeholder={p.defaults.closing} className="text-base" />
          </Field>
          {slots.conditions}
        </Panel>
      );

    case "plan":
      return (
        <Panel title="Zahlungsplan" description="Abschläge und Schlussrechnung" footer={done}>
          {slots.plan}
        </Panel>
      );

    case "scope":
      return (
        <Panel title="Nicht enthalten und Kostenhinweise" description="Steht im Angebot unter der Summe" footer={done}>
          {slots.scope}
        </Panel>
      );

    case "more":
      return (
        <Panel title="Weitere Angaben" description={isInvoice ? "Sprache, Design, Steuerart und E-Rechnung" : "Sprache, Design und Steuerart"} footer={done}>
          {slots.moreFields}
        </Panel>
      );

    case "check":
      return <CheckPage {...p} open={open} close={close} />;
  }
}

function BuyerPage({ draft, customers, onCustomer, projects, errors, reverseCharge, patch, close, done }: Props & Pick<PageProps, "patch" | "close"> & { done: React.ReactNode }) {
  // Ohne Kunde zuerst die Liste, mit Kunde zuerst seine Angaben
  const [choosing, setChoosing] = useState(!draft.customerId && !draft.buyer.name.trim() && customers.length > 0);
  const name = (c: EditorCustomer) => c.companyName ?? c.contactName ?? c.customerNumber;
  if (choosing)
    return (
      <Panel
        title="Kunde wählen"
        description="Kunde suchen und antippen"
        footer={
          <Button variant="outline" className="h-12 flex-1 text-base" onClick={() => setChoosing(false)}>
            Von Hand eintragen
          </Button>
        }
      >
        <Command className="h-auto rounded-xl border bg-card">
          <CommandInput placeholder="Name, Nummer oder Ort" className="text-base" />
          <CommandList className="max-h-none">
            <CommandEmpty>Kein Kunde gefunden.</CommandEmpty>
            <CommandGroup>
              {customers.map((c) => (
                <CommandItem
                  key={c.id}
                  value={`${name(c)} ${c.customerNumber} ${c.city ?? ""} ${c.contactName ?? ""}`}
                  className="min-h-14 text-base"
                  onSelect={() => {
                    onCustomer(c);
                    close();
                  }}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block">{name(c)}</span>
                    <span className="num block text-sm text-muted-foreground">{[c.customerNumber, c.city].filter(Boolean).join(" · ")}</span>
                  </span>
                  {draft.customerId === c.id && <Check aria-label="gewählt" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </Panel>
    );
  return (
    <Panel title="Kunde" description={docWords(draft.type).recipient} footer={done}>
      {customers.length > 0 && (
        <Button variant="outline" className="h-12 w-full text-base" onClick={() => setChoosing(true)}>
          {draft.customerId ? "Anderen Kunden wählen" : "Aus der Kundenliste wählen"}
        </Button>
      )}
      {errors.buyer?.map((m) => <FieldError key={m}>{m}</FieldError>)}
      {draft.customerId && <p className="text-sm text-muted-foreground">Änderungen gelten nur für {docWords(draft.type).only}, nicht für den Kunden.</p>}
      {reverseCharge && <p className="text-sm text-muted-foreground">Reverse Charge: 0 % Umsatzsteuer, der Hinweis steht {docWords(draft.type).inside}.</p>}
      <BuyerFields draft={draft} patch={patch} projects={projects} id="m" touch />
    </Panel>
  );
}

function CheckPage({ draft, calc, smallBusiness, requirements, slots, onFinalize, pending, open, close }: Props & Pick<PageProps, "open" | "close">) {
  const points = requirements.map((r) => ({ r, target: requirementView(r, draft.items) }));
  const first = points.find((x) => x.target)?.target;
  return (
    <Panel
      title="Vor dem Festschreiben"
      description="Was noch fehlt, Summe und Vorschau"
      footer={
        first ? (
          <Button className="h-12 flex-1 text-base" onClick={() => open(first)}>
            Fehlendes ergänzen
          </Button>
        ) : (
          <Button
            className="h-12 flex-1 text-base"
            disabled={pending || points.length > 0}
            onClick={() => {
              close();
              onFinalize();
            }}
          >
            <Lock /> {docWords(draft.type).finalize}
          </Button>
        )
      }
    >
      {points.length === 0 ? (
        <p className="flex items-center gap-2 text-base font-medium">
          <CheckCircle2 className="size-5 text-status-paid" aria-hidden /> {draft.type === "INVOICE" ? "Alle Pflichtangaben sind da." : "Alles Nötige ist da."}
        </p>
      ) : (
        <div className="space-y-2">
          <p className="text-base font-medium">{points.length === 1 ? "Ein Punkt fehlt noch" : `${points.length} Punkte fehlen noch`}</p>
          <RowGroup>
            {points.map(({ r, target }) =>
              target ? (
                <Row key={r.message} title={r.message} sub={r.ref} onClick={() => open(target)} />
              ) : (
                <div key={r.message} className="space-y-2 px-4 py-3 text-base">
                  <p>{r.message}</p>
                  {r.field === "seller" && (
                    <a href="/einstellungen" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center underline underline-offset-4">
                      Einstellungen öffnen<span className="sr-only"> (neuer Tab)</span>
                    </a>
                  )}
                </div>
              ),
            )}
          </RowGroup>
        </div>
      )}
      <RowGroup>
        <Row empty={!draft.buyer.name.trim()} title={draft.buyer.name.trim() || "Kunde wählen"} sub={[draft.issueDate && `vom ${formatDate(draft.issueDate)}`, draft.type === "INVOICE" ? draft.dueDate && `fällig am ${formatDate(draft.dueDate)}` : draft.validUntil && `gültig bis ${formatDate(draft.validUntil)}`].filter(Boolean).join(", ")} onClick={() => open({ page: "buyer", back: "check" })} />
      </RowGroup>
      <TotalsCard calc={calc} smallBusiness={smallBusiness} extras={draft.type === "INVOICE" ? [] : quoteExtras(draft.structure, draft.items, calc.lines, formatCurrency)} />
      {slots.preview}
      {draft.type === "INVOICE" && slots.eInvoice}
    </Panel>
  );
}

/**
 * Geöffnete Seite, dazu die Zurück-Taste des Handys: Sie schließt die Seite, statt den Entwurf zu verlassen.
 * Dafür liegt genau ein Eintrag im Verlauf, solange eine Seite offen ist.
 */
function usePanels(onClosed: () => void, onPanel: (open: boolean) => void) {
  const [view, setState] = useState<MobileView | null>(null);
  const current = useRef<MobileView | null>(null);
  const setView = useCallback(
    (v: MobileView | null) => {
      current.current = v;
      setState(v);
      onPanel(!!v);
    },
    [onPanel],
  );
  const entry = useRef(false);
  const own = useRef(false);
  const closed = useRef(onClosed);
  useEffect(() => {
    closed.current = onClosed;
  });

  useEffect(() => {
    const onPop = () => {
      if (pickerHistory.entries) return;
      if (own.current) {
        own.current = false;
        return;
      }
      if (!entry.current) return;
      closed.current();
      // Von „Prüfen“ geöffnet: wie „Fertig“ dorthin zurück, der verbrauchte Eintrag im Verlauf kommt wieder dazu
      const back = current.current?.back;
      if (back) {
        window.history.pushState(null, "", window.location.href);
        return setView({ page: back });
      }
      entry.current = false;
      setView(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [setView]);

  const open = (v: MobileView) => {
    if (!entry.current) {
      window.history.pushState(null, "", window.location.href);
      entry.current = true;
    }
    setView(v);
  };
  const close = () => {
    closed.current();
    if (view?.back) return setView({ page: view.back });
    setView(null);
    if (!entry.current) return;
    entry.current = false;
    own.current = true;
    window.history.back();
  };
  return { view, open, close };
}
