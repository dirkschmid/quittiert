"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, CheckCircle2, Lock, MoreHorizontal, Plus, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { pickerHistory } from "@/components/picker";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field, FieldError, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CalcResult } from "@/lib/calc";
import { addDays, previousMonthRange } from "@/lib/dates";
import { formatCount, formatCurrency, formatDate } from "@/lib/format";
import type { EditorCustomer } from "../../queries";
import type { Requirement } from "../../requirements";
import { allSections } from "../../structure";
import type { DocumentDraft, DraftItem } from "../../types";
import type { CatalogService } from "../catalog-picker";
import { TotalsCard } from "../totals-card";
import { isBlankItem, itemSummary, type MobileView, requirementView, withNewItem, withoutBlankItems, withRestoredItem, withSection } from "./draft-steps";
import { ItemPanel } from "./item-panel";
import { Chips, Panel, Row, RowGroup } from "./panel";

type Props = {
  draft: DocumentDraft;
  setDraft: React.Dispatch<React.SetStateAction<DocumentDraft>>;
  errors: Record<string, string[] | undefined>;
  calc: CalcResult;
  requirements: Requirement[];
  smallBusiness: boolean;
  reverseCharge: boolean;
  customers: EditorCustomer[];
  onCustomer: (c: EditorCustomer) => void;
  projects: { id: string; name: string }[];
  catalog: CatalogService[];
  /** Vorgabetexte aus dem Layout, solange die Felder leer sind */
  defaults: { salutation: string; intro: string; closing: string };
  onSalutation: (v: string) => void;
  /** Bausteine, die beide Ansichten teilen (siehe document-editor.tsx) */
  slots: Record<"origin" | "menu" | "companyNotice" | "moreFields" | "zeroRateFields" | "conditions" | "imports" | "notices" | "eInvoice" | "preview", React.ReactNode>;
  moreSummary: string;
  status: string;
  canSave: boolean;
  pending: boolean;
  dirty: boolean;
  onSave: () => void;
  /** Zurück zur Liste, auf Wunsch vorher speichern */
  onLeave: (save: boolean) => void;
  onFinalize: () => void;
  onClassic: () => void;
  /** Seite offen? Dann bleibt diese Ansicht auch im Querformat stehen */
  onPanel: (open: boolean) => void;
};

/**
 * Rechnung am Handy: Die Übersicht liest sich wie die Rechnung selbst, ein Tipp auf eine Zeile öffnet eine eigene Seite
 * mit nur diesen Feldern. Der Entwurf, das Rechnen und das Speichern gehören dem DocumentEditor.
 */
export function InvoiceMobile(p: Props) {
  const { draft, setDraft, calc, requirements, slots } = p;
  const { view, open, close } = usePanels(() => setDraft((d) => ({ ...d, items: withoutBlankItems(d.items) })), p.onPanel);
  const [leaving, setLeaving] = useState(false);
  const patch = (v: Partial<DocumentDraft>) => setDraft((d) => ({ ...d, ...v }));
  const missing = (...fields: Requirement["field"][]) => requirements.some((r) => fields.includes(r.field));

  const sections = allSections(draft.structure);
  const rows = draft.items.map((item, index) => ({ item, index })).filter(({ item }) => !(draft.items.length === 1 && isBlankItem(item)));
  const known = new Set(sections.map((x) => x.section.key));
  const free = rows.filter((r) => !known.has(r.item.section));
  // Auch leere Abschnitte zeigen: Dort lässt sich direkt eine Position anlegen
  const groups = [
    ...sections.map(({ part, section }, i) => ({
      key: section.key,
      part: part !== sections[i - 1]?.part ? `${part.key} ${part.title}`.trim() : "",
      title: `${section.key} ${section.title}`,
      rows: rows.filter((r) => r.item.section === section.key),
    })),
    ...(free.length ? [{ key: "", part: "", title: sections.length ? "Ohne Abschnitt" : "", rows: free }] : []),
  ];

  const addItem = (at: { after?: string; section?: string } = {}) => {
    // Beim Weiterblättern leere Zeilen aufräumen, damit keine halbe Position stehen bleibt
    const next = withNewItem(draft.items, { smallBusiness: p.smallBusiness, reverseCharge: p.reverseCharge, ...at });
    patch({ items: next.items });
    open({ page: "item", key: next.key });
  };

  const service = !draft.serviceDateStart ? "" : draft.serviceDateEnd && draft.serviceDateEnd !== draft.serviceDateStart ? `${formatDate(draft.serviceDateStart)} bis ${formatDate(draft.serviceDateEnd)}` : formatDate(draft.serviceDateStart);
  const place = [draft.buyer.street, [draft.buyer.zip, draft.buyer.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const conditions = draft.structure?.conditions.length ?? 0;

  return (
    <div className="space-y-5 pb-20">
      <header className="flex items-start gap-1">
        {p.dirty ? (
          <Button variant="ghost" size="icon" className="-ml-2 size-11" aria-label="Zurück zur Übersicht" onClick={() => setLeaving(true)}>
            <ArrowLeft />
          </Button>
        ) : (
          <Button variant="ghost" size="icon" className="-ml-2 size-11" asChild>
            <Link href="/rechnungen" aria-label="Zurück zur Übersicht">
              <ArrowLeft />
            </Link>
          </Button>
        )}
        <div className="min-w-0 flex-1 pt-1">
          <h1 className="font-heading text-2xl font-medium tracking-[-0.035em]">Rechnung</h1>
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
        <Row title={draft.buyer.name.trim() || "Kunde wählen"} sub={place || (draft.buyer.name ? null : "Anschrift und Zahlungsziel kommen von selbst")} open={draft.buyer.name.trim() && missing("buyer") ? "Angaben zum Kunden fehlen noch" : null} onClick={() => open({ page: "buyer" })} />
        <Row
          title={draft.issueDate ? `Rechnung vom ${formatDate(draft.issueDate)}` : "Rechnungsdatum"}
          sub={[draft.dueDate && `Fällig am ${formatDate(draft.dueDate)}`, service && `Leistung ${service}`].filter(Boolean).join(" · ")}
          open={missing("dueDate") ? "Fälligkeit fehlt noch" : missing("serviceDateStart", "serviceDateEnd") ? "Leistungszeitraum fehlt noch" : null}
          onClick={() => open({ page: "dates" })}
        />
        <Row title={draft.subject.trim() || "Betreff und Einleitung"} sub={draft.introText.trim() || "Einleitung aus dem Layout"} onClick={() => open({ page: "text" })} />
      </RowGroup>

      <section aria-labelledby="m-items" className="space-y-3">
        <h2 id="m-items" className="text-lg font-medium">
          Positionen
        </h2>
        {groups.map((g) => (
          <div key={g.key} className="space-y-1.5">
            {g.part && <p className="px-1 pt-2 text-base font-medium">{g.part}</p>}
            {g.title && (
              <div className="flex items-baseline justify-between gap-3 px-1 text-sm text-muted-foreground">
                <h3 className="min-w-0 font-medium">{g.title}</h3>
                {g.rows.length > 1 && <p className="num shrink-0">{formatCurrency(g.rows.reduce((sum, r) => sum + (calc.lines[r.index]?.net ?? 0), 0))}</p>}
              </div>
            )}
            <RowGroup>
              {g.rows.map(({ item, index }) => (
                <Row key={item.key} title={item.title.trim() || "Ohne Bezeichnung"} sub={itemSummary(item, formatCurrency)} amount={formatCurrency(calc.lines[index]?.net ?? 0)} onClick={() => open({ page: "item", key: item.key })} />
              ))}
              {g.key && (
                <button
                  type="button"
                  onClick={() => addItem({ section: g.key })}
                  className="flex min-h-12 w-full items-center gap-2 px-4 text-left text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-accent"
                >
                  <Plus className="size-4" aria-hidden /> Position<span className="sr-only"> in {g.title}</span>
                </button>
              )}
            </RowGroup>
          </div>
        ))}
        <Button variant="outline" className="h-12 w-full text-base" onClick={() => addItem()}>
          <Plus /> {sections.length ? "Position ohne Abschnitt" : "Position hinzufügen"}
        </Button>
        {sections.length > 0 && <p className="px-1 text-sm text-muted-foreground">Teile und Abschnitte änderst du am großen Bildschirm.</p>}
        <div className="flex flex-wrap gap-2 empty:hidden">
          {slots.imports}
        </div>
        {slots.notices}
      </section>

      {rows.length > 0 && <TotalsCard calc={calc} smallBusiness={p.smallBusiness} />}

      <RowGroup>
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
        {view && <Page key={view.page === "item" ? view.key : view.page} {...p} view={view} open={open} close={close} patch={patch} addItem={addItem} />}
      </Dialog>

      <AlertDialog open={leaving} onOpenChange={setLeaving}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Entwurf speichern?</AlertDialogTitle>
            <AlertDialogDescription>Deine letzten Änderungen sind noch nicht gespeichert.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Weiter bearbeiten</AlertDialogCancel>
            <Button variant="outline" disabled={p.pending} onClick={() => p.onLeave(false)}>
              Nicht speichern
            </Button>
            <AlertDialogAction disabled={p.pending} onClick={() => p.onLeave(true)}>
              Speichern
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

type PageProps = Props & { view: MobileView; open: (v: MobileView) => void; close: () => void; patch: (v: Partial<DocumentDraft>) => void; addItem: (at?: { after?: string; section?: string }) => void };

/** Die geöffnete Seite */
function Page({ view, open, close, patch, addItem, ...p }: PageProps) {
  const { draft, errors, slots } = p;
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
        const rest = before.filter((it) => it.key !== item.key);
        // Die letzte Zeile bleibt leer stehen, daran hängt die Steuerart
        patch({ items: rest.length ? rest : [{ ...item, title: "", description: "", unitPrice: "", quantity: "1", quantityMax: "", discountPercent: "", articleNumber: "", receiptId: undefined }] });
        close();
        if (!isBlankItem(item)) toast("Position entfernt", { action: { label: "Rückgängig", onClick: () => p.setDraft((d) => ({ ...d, items: withRestoredItem(d.items, item, index) })) } });
      };
      return (
        <ItemPanel
          item={item}
          line={p.calc.lines[index]}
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

    case "buyer":
      return <BuyerPage {...p} patch={patch} close={close} done={done} />;

    case "dates": {
      const days = draft.issueDate && draft.dueDate ? Math.round((Date.parse(draft.dueDate) - Date.parse(draft.issueDate)) / 86_400_000) : null;
      const month = draft.issueDate ? previousMonthRange(draft.issueDate) : null;
      const servicePick = !draft.serviceDateStart ? null : draft.serviceDateStart === draft.issueDate && !draft.serviceDateEnd ? "day" : month && draft.serviceDateStart === month.serviceDateStart && draft.serviceDateEnd === month.serviceDateEnd ? "month" : null;
      return (
        <Panel title="Datum und Frist" description="Rechnungsdatum, Leistungszeitraum und Fälligkeit" footer={done}>
          <DateInput id="m-issue" label="Rechnungsdatum" value={draft.issueDate} onChange={(issueDate) => patch({ issueDate })} />
          <Field>
            <FieldTitle>Wann hast du geleistet?</FieldTitle>
            {draft.issueDate && (
              <Chips
                label="Leistungszeitraum"
                options={[
                  { value: "day", label: "Am Rechnungsdatum" },
                  { value: "month", label: "Im Vormonat" },
                ]}
                value={servicePick}
                onChange={(v) => patch(v === "day" ? { serviceDateStart: draft.issueDate, serviceDateEnd: "" } : previousMonthRange(draft.issueDate))}
              />
            )}
            <div className="space-y-3">
              <DateInput id="m-service-start" label="Von" value={draft.serviceDateStart} onChange={(serviceDateStart) => patch({ serviceDateStart })} error={errors.serviceDateStart?.[0]} />
              <DateInput id="m-service-end" label="Bis (optional)" value={draft.serviceDateEnd} min={draft.serviceDateStart} onChange={(serviceDateEnd) => patch({ serviceDateEnd })} error={errors.serviceDateEnd?.[0]} />
            </div>
          </Field>
          <Field>
            <FieldTitle>Zahlungsziel</FieldTitle>
            {draft.issueDate && (
              <Chips label="Zahlungsziel" options={["7", "14", "30"].map((value) => ({ value, label: `${value} Tage` }))} value={days === null ? null : String(days)} onChange={(v) => patch({ dueDate: addDays(draft.issueDate, Number(v)) })} />
            )}
            <DateInput id="m-due" label="Fällig am" value={draft.dueDate} onChange={(dueDate) => patch({ dueDate })} error={errors.dueDate?.[0]} />
          </Field>
        </Panel>
      );
    }

    case "text":
      return (
        <Panel title="Betreff und Einleitung" description="Steht in der Rechnung über den Positionen" footer={done}>
          <Field>
            <FieldLabel htmlFor="m-subject">Betreff</FieldLabel>
            <Textarea id="m-subject" rows={1} maxLength={200} value={draft.subject} onChange={(e) => patch({ subject: e.target.value.replace(/\n/g, " ") })} placeholder="z. B. Betreuung der Website, November 2026" className="min-h-12 py-3 text-base" />
          </Field>
          <Field>
            <FieldLabel htmlFor="m-salutation">Anrede</FieldLabel>
            <Input id="m-salutation" maxLength={200} value={draft.structure?.salutation ?? ""} onChange={(e) => p.onSalutation(e.target.value)} placeholder={p.defaults.salutation} className="h-12 text-base" />
          </Field>
          <Field>
            <FieldLabel htmlFor="m-intro">Einleitung</FieldLabel>
            <Textarea id="m-intro" rows={5} value={draft.introText} onChange={(e) => patch({ introText: e.target.value })} placeholder={p.defaults.intro} className="text-base" />
          </Field>
          <p className="text-sm text-muted-foreground">Leere Felder nehmen den grauen Text aus deinem Layout.</p>
        </Panel>
      );

    case "closing":
      return (
        <Panel title="Schlusstext und Bedingungen" description="Steht in der Rechnung unter der Summe" footer={done}>
          <Field>
            <FieldLabel htmlFor="m-closing">Schlusstext</FieldLabel>
            <Textarea id="m-closing" rows={5} value={draft.closingText} onChange={(e) => patch({ closingText: e.target.value })} placeholder={p.defaults.closing} className="text-base" />
          </Field>
          {slots.conditions}
        </Panel>
      );

    case "more":
      return (
        <Panel title="Weitere Angaben" description="Sprache, Design, Steuerart und E-Rechnung" footer={done}>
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
    <Panel title="Kunde" description="Empfänger der Rechnung" footer={done}>
      {customers.length > 0 && (
        <Button variant="outline" className="h-12 w-full text-base" onClick={() => setChoosing(true)}>
          {draft.customerId ? "Anderen Kunden wählen" : "Aus der Kundenliste wählen"}
        </Button>
      )}
      {errors.buyer?.map((m) => <FieldError key={m}>{m}</FieldError>)}
      {draft.customerId && <p className="text-sm text-muted-foreground">Änderungen gelten nur für diese Rechnung, nicht für den Kunden.</p>}
      {reverseCharge && <p className="text-sm text-muted-foreground">Reverse Charge: 0 % Umsatzsteuer, der Hinweis steht auf der Rechnung.</p>}
      <div className="grid grid-cols-6 gap-x-3 gap-y-4">
        {BUYER_FIELDS.map((f) => (
          <Field key={f.key} className={f.span}>
            <FieldLabel htmlFor={`m-buyer-${f.key}`}>{f.label}</FieldLabel>
            <Input
              id={`m-buyer-${f.key}`}
              type={f.key === "email" ? "email" : "text"}
              inputMode={f.key === "zip" ? "numeric" : undefined}
              maxLength={f.key === "countryCode" ? 2 : undefined}
              value={draft.buyer[f.key]}
              onChange={(e) => patch({ buyer: { ...draft.buyer, [f.key]: f.upper ? e.target.value.toUpperCase() : e.target.value } })}
              className="h-12 text-base"
            />
          </Field>
        ))}
      </div>
      {projects.length > 0 && (
        <Field>
          <FieldTitle>Projekt</FieldTitle>
          <Chips label="Projekt" options={[{ value: "", label: "Ohne Projekt" }, ...projects.map((x) => ({ value: x.id, label: x.name }))]} value={draft.projectId ?? ""} onChange={(v) => patch({ projectId: v || null })} />
        </Field>
      )}
    </Panel>
  );
}

const BUYER_FIELDS: { key: keyof DocumentDraft["buyer"]; label: string; span: string; upper?: boolean }[] = [
  { key: "name", label: "Firma oder Name", span: "col-span-6" },
  { key: "contact", label: "Ansprechpartner (optional)", span: "col-span-6" },
  { key: "street", label: "Straße und Hausnummer", span: "col-span-6" },
  { key: "zip", label: "PLZ", span: "col-span-2" },
  { key: "city", label: "Ort", span: "col-span-4" },
  { key: "email", label: "E-Mail (optional)", span: "col-span-6" },
  { key: "vatId", label: "USt-IdNr. (optional)", span: "col-span-4", upper: true },
  { key: "countryCode", label: "Land", span: "col-span-2", upper: true },
];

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
            <Lock /> Festschreiben
          </Button>
        )
      }
    >
      {points.length === 0 ? (
        <p className="flex items-center gap-2 text-base font-medium">
          <CheckCircle2 className="size-5 text-status-paid" aria-hidden /> Alle Pflichtangaben sind da.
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
        <Row title={draft.buyer.name.trim() || "Kunde wählen"} sub={[draft.issueDate && `vom ${formatDate(draft.issueDate)}`, draft.dueDate && `fällig am ${formatDate(draft.dueDate)}`].filter(Boolean).join(", ")} onClick={() => open({ page: "buyer", back: "check" })} />
      </RowGroup>
      <TotalsCard calc={calc} smallBusiness={smallBusiness} />
      {slots.preview}
      {slots.eInvoice}
    </Panel>
  );
}

function DateInput({ id, label, value, min, error, onChange }: { id: string; label: string; value: string; min?: string; error?: string; onChange: (v: string) => void }) {
  return (
    <Field data-invalid={!!error || undefined}>
      {/* Name links, Datum rechts, je eine Zeile. Safari gibt Datumsfeldern eine eigene Mindestbreite, zwei nebeneinander
          überlappen dort; appearance-none und die feste Breite halten sie im Rahmen. */}
      <div className="flex items-center justify-between gap-3">
        <FieldLabel htmlFor={id} className="min-w-0 flex-1 font-normal">
          {label}
        </FieldLabel>
        <Input id={id} type="date" value={value} min={min || undefined} onChange={(e) => onChange(e.target.value)} className="num w-44 shrink-0 appearance-none [&::-webkit-date-and-time-value]:text-left" aria-invalid={!!error || undefined} />
      </div>
      {error && <FieldError>{error}</FieldError>}
    </Field>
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
