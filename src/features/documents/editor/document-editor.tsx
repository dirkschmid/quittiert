"use client";

import { useFieldErrors } from "@/hooks/use-field-errors";
import { useCallback, useEffect, useId, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, CheckCircle2, Eye, EyeOff, FileCode2, FileDown, FileUp, ListTree, Lock, Maximize2, Minimize2, MoreHorizontal, Pencil, Repeat, Settings2, Timer, Trash2, Monitor, Smartphone, Sparkles, Info } from "lucide-react";
import { useStoredPreference } from "@/lib/client/use-stored-preference";
import { draftToYaml } from "@/lib/document-yaml";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { BackButton } from "@/components/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Disclosure } from "@/components/disclosure";
import { Field, FieldError, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { buildRenderModel } from "@/features/templates/render-model";
import { salutationFor } from "@/lib/address-form";
import { presetOf, TEMPLATE_DEFAULTS, TEMPLATE_PRESETS } from "@/features/templates/types";
import { TemplateThumb } from "@/features/templates/template-thumb";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DOC_LANGUAGES } from "@/lib/doc-i18n";
import { calculate } from "@/lib/calc";
import { addDays, fromDateInput, previousMonthRange, todayInput } from "@/lib/dates";
import { formatHours } from "@/lib/duration";
import { renderNumber } from "@/lib/number-format";
import type { BillingLine } from "@/lib/time-billing";
import { BillTimeDialog } from "@/features/time/bill-time-dialog";
import { checkXRechnung } from "@/lib/xrechnung-check";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { HelpHint } from "@/components/help/help-hint";
import { FieldLabelWithHelp } from "@/components/help/field-label-with-help";
import { convertQuoteToInvoice, deleteDraft, finalizeDocument, saveDocument } from "../actions";
import { draftItemsToCalc, draftToRenderInput, draftToXRechnungInput } from "../mappers";
import type { EditorContext, EditorCustomer } from "../queries";
import { applyAddressForm, applyCustomer, applyLanguage, applyTaxMode, customerNotes } from "../draft-customer";
import { AddressFormField } from "./address-form-field";
import { type DocumentDraft, newItem, ZERO_RATE_CATEGORIES } from "../types";
import { finalizeRequirements, type Requirement, requirementsToFieldErrors } from "../requirements";
import { useUnsavedChanges } from "@/components/unsaved-changes";
import { addReceiptItem, type BillableReceipt, receiptToItem } from "../receipt-lines";
import { XRechnungCheckList } from "../xrechnung-check-list";
import { CustomerCombobox } from "./customer-combobox";
import { EInvoiceFields, leitwegState } from "./einvoice-section";
import { LinesField } from "./lines-field";
import { ReceiptPicker } from "./receipt-picker";
import { ConditionsList } from "@/features/conditions/conditions-list";
import { fillPlaceholders, type PlaceholderValues } from "@/features/conditions/blocks";
import { formatCurrency, formatDate } from "@/lib/format";
import { FitPreview } from "./fit-preview";
import { SaveAsRecurringDialog } from "@/features/recurring/save-as-recurring-dialog";
import { ItemsTable } from "./items-table";
import { OutlineEditor } from "./outline-editor";
import { YamlImportDialog } from "./yaml-import-dialog";
import { allSections, EMPTY_STRUCTURE, isEmptyStructure, newPart, newSection, normalizeOutline, type DocumentStructure } from "../structure";
import { TotalsCard } from "./totals-card";
import { isBlankItem, withoutBlankItems } from "./mobile/draft-steps";
import { DocumentMobile } from "./mobile/document-mobile";
import { DocumentDesktop } from "./desktop/document-desktop";
import type { DocumentViewProps } from "./view-fields";
import { PaymentPlanField } from "./payment-plan-field";
import { planLines } from "../payment-plan";
import { withSectionKinds } from "./quote-steps";
import { SmallBusinessNotice } from "./small-business-notice";
import { forecastSmallBusiness } from "@/lib/small-business-guard";
import { switchToRegularTaxation } from "@/features/settings/actions";
import { useLimitExceedance, WeeklyLimitNotice } from "@/features/limits/weekly-limit-notice";
import { formatLimitHours, isoWeek } from "@/features/limits/weekly-hours";
import { localizeCatalog } from "@/features/services/catalog-language";
import { templateText } from "@/features/templates/default-texts";
import { trackDemo } from "@/lib/demo-track";

type Props = {
  id: string | null;
  initial: DocumentDraft;
  context: EditorContext;
  /** Herkunft: Angebot (Rechnung aus Angebot) oder stornierte Rechnung (korrigierte Rechnung) */
  source?: { id: string; number: string | null; type?: string; sectionKeys?: string[] } | null;
  /** Rechnungen: stornierte Rechnung, die dieser Entwurf ersetzt */
  corrects?: { id: string; number: string | null } | null;
  /** Name des KI-Zugangs, der den Entwurf angelegt hat (MCP) */
  createdVia?: string | null;
  /** Angebote: Dieser Entwurf ist eine neue Fassung des genannten Angebots */
  revisionOf?: { id: string; number: string | null } | null;
};

export function DocumentEditor({ id: savedId, initial, context, source, corrects, createdVia, revisionOf }: Props) {
  const router = useRouter();
  // Beim Verlassen von „Neu“ gespeichert: Über Zurück kommt dieselbe Seite wieder und darf keinen zweiten Entwurf anlegen
  const [createdId, setCreatedId] = useState<string | null>(null);
  const id = savedId ?? createdId;
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useFieldErrors(draft);
  const [saved, setSaved] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);
  /** Aus der Zeiterfassung übernommene Einträge – werden beim Speichern verknüpft und als abgerechnet markiert */
  const [pendingEntries, setPendingEntries] = useState<string[]>([]);

  const isInvoice = draft.type === "INVOICE";
  const base = isInvoice ? "/rechnungen" : "/angebote";
  // Nach dem Schnellweg „Auf Regelbesteuerung umstellen“ sofort ohne Kleinunternehmer weiterrechnen, auch bevor der Server neu liefert
  const [regularOverride, setRegularOverride] = useState(false);
  const company = useMemo(() => (regularOverride && context.company ? { ...context.company, isSmallBusiness: false } : context.company), [context.company, regularOverride]);
  const smallBusiness = !!company?.isSmallBusiness;
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved) || pendingEntries.length > 0, [draft, saved, pendingEntries]);

  // Neuer Entwurf: Speichern erst, wenn etwas drinsteht (eingegeben oder vom Kunden, Projekt, Angebot mitgebracht)
  const canSave = dirty || (!id && (!!draft.customerId || !!draft.buyer.name.trim() || draft.items.some((it) => !isBlankItem(it))));

  // Nummernvorschau: für heute die exakte nächste Nummer, für ein anderes Rechnungsdatum der Aufbau mit diesem Datum
  const customerCode = context.customers.find((c) => c.id === draft.customerId)?.shortCode;
  const issue = draft.issueDate ? fromDateInput(draft.issueDate) : null;
  const expectedNumber =
    !issue || draft.issueDate === todayInput()
      ? context.nextNumber
      : renderNumber(context.numberTemplate, { company: context.companyCode, customer: customerCode, date: issue }, "…");

  const set = useCallback(<K extends keyof DocumentDraft>(key: K, value: DocumentDraft[K]) => setDraft((d) => ({ ...d, [key]: value })), []);
  const setBuyer = (patch: Partial<DocumentDraft["buyer"]>) => setDraft((d) => ({ ...d, buyer: { ...d.buyer, ...patch } }));

  const limitExceedance = useLimitExceedance(draft, isInvoice ? context.weeklyLimit : null);
  // Leistungskatalog in der Sprache des Dokuments (englische Fassung, falls vorhanden)
  const catalog = useMemo(() => localizeCatalog(context.services, draft.language), [context.services, draft.language]);
  const calc = useMemo(() => calculate(draftItemsToCalc(draft.items), { smallBusiness }), [draft.items, smallBusiness]);
  // Kleinunternehmer-Grenze: vorsichtige Prognose mit dieser Rechnung (nur im Jahr der Zahlenbasis)
  const sbForecast = useMemo(
    () => (isInvoice && smallBusiness && context.smallBusinessBasis ? forecastSmallBusiness(context.smallBusinessBasis, calc.net, Number((draft.issueDate || todayInput()).slice(0, 4))) : null),
    [isInvoice, smallBusiness, context.smallBusinessBasis, calc.net, draft.issueDate],
  );
  const [switching, startSwitch] = useTransition();
  const switchToRegular = () =>
    startSwitch(async () => {
      const res = await switchToRegularTaxation();
      if (!res.ok) return void toast.error(res.message);
      setRegularOverride(true);
      // Positionen ohne Umsatzsteuer (Kleinunternehmer) bekommen den Standardsatz; Reverse Charge bleibt
      const rate = String(context.company?.defaultTaxRate ?? 19) as DocumentDraft["items"][number]["taxRate"];
      setDraft((d) => ({ ...d, items: d.items.map((it) => (it.taxCategory === "E" && it.taxRate === "0" ? { ...it, taxRate: rate, taxCategory: "S" } : it)) }));
      setConfirmFinalize(false);
      toast.success(res.message, {
        description: `Die Positionen sind mit Umsatzsteuer neu berechnet. Prüf sie und schreib dann fest. ${res.data?.method === "SOLL" ? "Soll" : "Ist"}-Versteuerung, ${res.data?.vatPeriod === "QUARTERLY" ? "vierteljährlich" : "monatlich"}: bitte in den Einstellungen bestätigen.`,
        duration: 12000,
      });
    });
  const template = context.templates.find((t) => t.id === draft.templateId)?.config ?? context.templates.find((t) => t.isDefault)?.config ?? TEMPLATE_DEFAULTS;
  const model = useMemo(() => buildRenderModel(template, company, draftToRenderInput(draft, null)), [template, company, draft]);
  const checks = useMemo(() => (isInvoice ? checkXRechnung(draftToXRechnungInput(draft, null, company)) : []), [draft, company, isInvoice]);
  const sectionList = useMemo(() => allSections(draft.structure).map(({ section }) => ({ key: section.key, title: section.title })), [draft.structure]);
  const hasParts = !!draft.structure?.parts.length;
  // Anrede und die Listen unter der Summe liegen in der Gliederung (JSON), auch ohne Teile
  const structure = draft.structure ?? EMPTY_STRUCTURE;
  const setStructure = (patch: Partial<DocumentStructure>) =>
    setDraft((d) => {
      const next = { ...(d.structure ?? EMPTY_STRUCTURE), ...patch };
      // Alles wieder leer: zurück zu „keine Gliederung“, damit der Entwurf nicht als geändert gilt
      return { ...d, structure: isEmptyStructure(next) && !next.notIncludedIntro.trim() ? null : next };
    });
  /** Gliederung und Positionen zusammen ändern: Kennungen im Angebot aus der Reihenfolge, in Rechnungen bleiben die des Angebots */
  const setOutline = (next: DocumentStructure, items: DocumentDraft["items"]) =>
    setDraft((d) => {
      const n = normalizeOutline(next, items, d.type === "INVOICE" ? { reserved: source?.sectionKeys ?? [] } : undefined);
      const empty = isEmptyStructure(n.structure) && !n.structure.notIncludedIntro.trim();
      return { ...d, structure: empty ? null : n.structure, items: n.items };
    });
  /** Erster Teil mit einem Abschnitt; vorhandene Positionen wandern hinein. Teil "" = nur Abschnitte, ohne eigene Überschrift */
  const splitIntoParts = (part = "A") =>
    setOutline({ ...structure, parts: [{ ...newPart(part), sections: [newSection("A1")] }] }, draft.items.map((it) => ({ ...it, section: "A1" })));
  const hasZeroRate = !smallBusiness && draft.items.some((it) => it.taxRate === "0");
  const zeroCategory = draft.items.find((it) => it.taxRate === "0")?.taxCategory ?? "E";

  // EU Reverse Charge: alle Positionen 0 % mit Steuerkategorie AE (Steuerschuldnerschaft des Leistungsempfängers)
  const reverseCharge = draft.items.length > 0 && draft.items.every((it) => it.taxCategory === "AE");
  const withTaxMode = (items: DocumentDraft["items"], rc: boolean) => applyTaxMode(items, rc, smallBusiness);
  const setReverseCharge = (on: boolean) => setDraft((d) => ({ ...d, items: withTaxMode(d.items, on) }));

  const selectCustomer = (c: EditorCustomer) => {
    setDraft((d) => applyCustomer(d, c, { ...context, company }));
    for (const n of customerNotes(c)) toast.info(n);
  };

  const withLanguage = (d: DocumentDraft, language: DocumentDraft["language"]) => applyLanguage(d, language, context);

  const persist = useCallback(
    async (snapshot: DocumentDraft): Promise<string | null> => {
      // Eine gerade erst geöffnete, leere Zeile der neuen Ansichten gehört nicht in den gespeicherten Entwurf
      const content = { ...snapshot, items: withoutBlankItems(snapshot.items) };
      const res = await saveDocument(id, content, { timeEntryIds: pendingEntries });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        const detail = [...new Set(Object.values(res.fieldErrors ?? {}).flatMap((v) => v ?? []))];
        toast.error(res.message, { description: detail.length ? <ErrorList items={detail} /> : undefined });
        return null;
      }
      setErrors({});
      setSaved(snapshot);
      setPendingEntries([]);
      setCreatedId(res.data!.id);
      return res.data!.id;
    },
    [id, pendingEntries, setErrors],
  );

  /** Zeiten aus der Zeiterfassung als Positionen übernehmen (Kunde wird ggf. mit übernommen). */
  const insertTime = (lines: BillingLine[], entryIds: string[], customerId: string) => {
    const customer = context.customers.find((c) => c.id === customerId);
    if (customer && draft.customerId !== customerId) selectCustomer(customer);
    const fmt = (v: number, min = 2) => v.toLocaleString("de-DE", { minimumFractionDigits: min, maximumFractionDigits: 4 });
    const newItems = lines.map((l) => ({
      ...newItem(smallBusiness ? "0" : (String(l.taxRate) as "19" | "7" | "0")),
      title: l.title,
      description: l.description,
      quantity: fmt(l.quantity, 0),
      unitCode: "HUR",
      unitPrice: fmt(l.unitPrice),
    }));
    setDraft((d) => {
      const empty = d.items.filter((it) => it.title.trim() || it.unitPrice.trim());
      const dates = lines.flatMap((l) => l.description.match(/\d{2}\.\d{2}\.\d{4}/g) ?? []);
      return { ...d, items: [...empty, ...newItems], serviceDateStart: d.serviceDateStart || (dates[0] ? dates[0].split(".").reverse().join("-") : d.serviceDateStart) };
    });
    setPendingEntries((p) => [...new Set([...p, ...entryIds])]);
  };
  /** Belege, die in keiner anderen Rechnung und noch nicht in diesem Entwurf stehen */
  const openReceipts = context.billableReceipts.filter((r) => !draft.items.some((it) => it.receiptId === r.id));
  const insertReceipt = (r: BillableReceipt) =>
    setDraft((d) => ({
      ...d,
      items: addReceiptItem(d.items, receiptToItem(r, { items: d.items, smallBusiness, reverseCharge, defaultRate: company?.defaultTaxRate, language: d.language })),
    }));
  const customerProjects = draft.customerId ? context.projects.filter((p) => p.customerId === draft.customerId) : [];
  const openMinutes = draft.customerId
    ? (context.customers.find((c) => c.id === draft.customerId)?.openMinutes ?? 0)
    : context.customers.reduce((s, c) => s + c.openMinutes, 0);

  const save = useCallback(() => {
    const snapshot = draft;
    startTransition(async () => {
      const newId = await persist(snapshot);
      if (!newId) return;
      toast.success(id ? "Entwurf gespeichert" : "Entwurf angelegt");
      if (!savedId) router.replace(`${base}/${newId}`);
    });
  }, [draft, persist, id, savedId, router, base]);

  const finalize = () =>
    startTransition(async () => {
      const docId = dirty || !id ? await persist(draft) : id;
      if (!docId) return;
      const res = await finalizeDocument(docId);
      if (!res.ok) {
        // Betroffene Felder markieren; die Liste nennt jeden fehlenden Punkt mit Rechtsgrundlage
        setErrors(res.fieldErrors ?? {});
        const items = Object.values(res.fieldErrors ?? {}).flatMap((v) => v ?? []);
        toast.error("Festschreiben nicht möglich", { description: items.length ? <ErrorList items={items} /> : res.message, duration: 12000 });
        setConfirmFinalize(false);
        if (!savedId) router.replace(`${base}/${docId}`);
        return;
      }
      trackDemo(isInvoice ? "rechnung-festgeschrieben" : "angebot-festgeschrieben");
      toast.success(res.message);
      setConfirmFinalize(false);
      if (!savedId) router.replace(`${base}/${docId}`);
      else router.refresh();
    });

  const convert = () =>
    startTransition(async () => {
      const docId = dirty || !id ? await persist(draft) : id;
      if (!docId) return;
      const res = await convertQuoteToInvoice(docId);
      if (res.ok && res.data) {
        trackDemo("angebot-zu-rechnung");
        toast.success(res.message);
        router.push(`/rechnungen/${res.data.id}`);
      } else toast.error(res.message);
    });

  /** Rückweg zum Chat: derselbe Entwurf als YAML Format 3 */
  const copyYaml = async () => {
    const { yaml, warnings } = draftToYaml(draft, {
      blocks: context.conditionBlocks,
      customerShortCode: context.customers.find((c) => c.id === draft.customerId)?.shortCode,
      sourceNumber: source && source.type !== "INVOICE" ? source.number : null,
    });
    try {
      await navigator.clipboard.writeText(yaml);
      toast.success("YAML kopiert", { description: warnings.length ? warnings.join(" ") : "Im Chat einfügen und weiterbearbeiten, danach wieder importieren." });
    } catch {
      toast.error("Kopieren nicht möglich");
    }
  };

  const remove = () =>
    startTransition(async () => {
      if (!id) return router.push(base);
      const res = await deleteDraft(id);
      if (res.ok) {
        toast.success(res.message);
        router.push(base);
      } else toast.error(res.message);
    });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirty && !pending) save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dirty, pending, save]);

  useUnsavedChanges(dirty, {
    save: async () => {
      if (!(await persist(draft))) return false;
      toast.success("Entwurf gespeichert");
      return true;
    },
    discard: () => {
      setDraft(saved);
      setPendingEntries([]);
    },
  });

  // Platzhalter der Konditionen wie im Dokument (render-model.ts): fertig ausgefüllt anzeigen
  const termDays = isInvoice && draft.issueDate && draft.dueDate ? Math.round((Date.parse(draft.dueDate) - Date.parse(draft.issueDate)) / 86_400_000) : (context.company?.paymentTermDays ?? 14);
  const hourly = context.company?.defaultHourlyRate ?? 95;
  const placeholders: PlaceholderValues = {
    zahlungsziel: String(termDays),
    stundensatz: formatCurrency(hourly),
    tagessatz: formatCurrency(context.company?.rateDaily ?? hourly * 8),
    gueltig_bis: draft.validUntil ? formatDate(draft.validUntil) : "",
  };
  const addressSummary = [draft.buyer.contact, draft.buyer.street, [draft.buyer.zip, draft.buyer.city].filter(Boolean).join(" ")].filter(Boolean).join("\n");
  const checksOpen = checks.filter((c) => !c.ok).length;
  const checksBlocked = checks.some((c) => !c.ok && c.level === "error");
  // XRechnung ist Pflicht bei Behörden (Leitweg-ID); sonst bleibt der Check grau und unaufgeregt
  const xrechnungRequired = !!draft.leitwegId.trim();
  // Verknüpfung Editor ↔ Vorschau: Feld im Fokus → Bereich markieren; Klick in der Vorschau → Feld
  const [activeAnchor, setActiveAnchor] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useStoredPreference<"normal" | "wide" | "hidden">("editor-vorschau", "normal");
  const jumpTo = (anchor: string) => {
    const selector = JUMP_TARGETS[anchor] ?? (anchor.startsWith("item-") ? `[data-field="${anchor}"] input[data-title]` : `[data-field="${anchor}"]`);
    const target = document.querySelector<HTMLElement>(selector) ?? document.querySelector<HTMLElement>(JUMP_FALLBACK[anchor.split("-")[0]] ?? "");
    if (!target) return;
    target.scrollIntoView({ block: "center", behavior: "smooth" });
    // Summe und Gliederung: nur hinscrollen und markieren, kein Feld fokussieren
    const focusable = NO_FOCUS.has(anchor) ? null : target.matches(FOCUSABLE) ? target : target.querySelector<HTMLElement>(FOCUSABLE);
    if (focusable) focusable.focus({ preventScroll: true });
    else {
      // Ohne Feld: kurz aufleuchten lassen, damit die Markierung nicht stehen bleibt
      setActiveAnchor(anchor);
      window.setTimeout(() => setActiveAnchor((a) => (a === anchor ? null : a)), 1200);
    }
  };

  const requirements = finalizeRequirements(draft, company);
  /** Fehlt etwas, erst gar nicht nachfragen: alles nennen und zum ersten offenen Feld springen */
  const requestFinalize = () => {
    if (!requirements.length) {
      setErrors({});
      return setConfirmFinalize(true);
    }
    setErrors(requirementsToFieldErrors(requirements));
    toast.error("Das fehlt noch zum Festschreiben", { description: <ErrorList items={requirements.map((r) => r.message)} />, duration: 12000 });
    const first = requirements.find((r) => r.field !== "seller");
    // Erst wenn die Meldung am Feld steht und ein eingeklappter Bereich offen ist
    if (first) requestAnimationFrame(() => jumpTo(requirementAnchor(first)));
  };

  const moreSummary = [
    DOC_LANGUAGES.find((l) => l.value === draft.language)?.label,
    context.templates.find((t) => t.id === draft.templateId)?.name ?? "Standardvorlage",
    reverseCharge && "Reverse Charge",
    draft.leitwegId.trim() && `Leitweg-ID ${draft.leitwegId.trim()}`,
    draft.purchaseOrderReference.trim() && `Bestellung ${draft.purchaseOrderReference.trim()}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const title = isInvoice ? (id ? "Rechnungsentwurf" : "Neue Rechnung") : id ? "Angebotsentwurf" : "Neues Angebot";

  const originLine = (source || corrects || revisionOf) && (
    <>
      {corrects && (
        <>
          {"Korrektur zu "}
          <Link href={`/rechnungen/${corrects.id}`} className="num underline-offset-2 hover:underline">
            {corrects.number ?? "Rechnung"}
          </Link>
          {(source?.type === "QUOTE" || revisionOf) && " · "}
        </>
      )}
      {source?.type === "QUOTE" && (
        <>
          {"aus "}
          <Link href={`/angebote/${source.id}`} className="num underline-offset-2 hover:underline">
            {source.number ?? "Angebotsentwurf"}
          </Link>
        </>
      )}
      {revisionOf && (
        <>
          {source && " · "}
          {"neue Fassung von "}
          <Link href={`/angebote/${revisionOf.id}`} className="num underline-offset-2 hover:underline">
            {revisionOf.number}
          </Link>
        </>
      )}
    </>
  );
  const itemNotices = (
    <>
      {limitExceedance && <WeeklyLimitNotice exceedance={limitExceedance} />}
      {errors.items?.[0] && <FieldError>{errors.items[0]}</FieldError>}
      {pendingEntries.length > 0 && (
        <p className="text-xs text-muted-foreground">
          <span className="num">{pendingEntries.length}</span> Zeiteinträge gelten nach dem Speichern als abgerechnet.
        </p>
      )}
    </>
  );
  /** Frische Installation: ohne Firmendaten kein Absender und keine gewählte Besteuerung */
  const companyNotice = !company && (
    <div role="status" className="flex flex-wrap items-start gap-3 rounded-lg border border-status-open/30 bg-status-open-bg p-3 text-sm">
      <Info className="mt-0.5 size-4 shrink-0 text-status-open" aria-hidden />
      <p className="min-w-0 flex-1">
        <span className="font-medium">Erst noch deine Firmendaten.</span> Ohne sie fehlt der Absender, und die App weiß nicht, ob du Kleinunternehmer bist (Rechnungen ohne Umsatzsteuer) oder 19 % ausweist. Den Entwurf kannst du schon anlegen und speichern.
      </p>
      <Button asChild size="sm" variant="outline">
        <Link href="/einstellungen">Firmendaten eintragen</Link>
      </Button>
    </div>
  );
  const buyerFields = (
    <div className="grid grid-cols-6 gap-2">
      <Input className="col-span-6" value={draft.buyer.name} onChange={(e) => setBuyer({ name: e.target.value })} placeholder="Firma / Name" aria-label="Empfänger" aria-invalid={!!errors.buyer || undefined} />
      <Input className="col-span-6" value={draft.buyer.contact} onChange={(e) => setBuyer({ contact: e.target.value })} placeholder="z. Hd. Ansprechpartner" aria-label="Ansprechpartner" />
      <Input className="col-span-6" value={draft.buyer.street} onChange={(e) => setBuyer({ street: e.target.value })} placeholder="Straße & Hausnummer" aria-label="Straße" />
      <Input className="num col-span-2" value={draft.buyer.zip} onChange={(e) => setBuyer({ zip: e.target.value })} placeholder="PLZ" aria-label="PLZ" />
      <Input className="col-span-3" value={draft.buyer.city} onChange={(e) => setBuyer({ city: e.target.value })} placeholder="Ort" aria-label="Ort" />
      <Input className="col-span-1 uppercase" value={draft.buyer.countryCode} maxLength={2} onChange={(e) => setBuyer({ countryCode: e.target.value.toUpperCase() })} aria-label="Land" />
      <Input className="col-span-3" type="email" value={draft.buyer.email} onChange={(e) => setBuyer({ email: e.target.value })} placeholder="E-Mail" aria-label="E-Mail" />
      <Input className="num col-span-3 uppercase" value={draft.buyer.vatId} onChange={(e) => setBuyer({ vatId: e.target.value.toUpperCase() })} placeholder="USt-IdNr." aria-label="USt-IdNr. Käufer" />
    </div>
  );
  const timeImport = isInvoice && openMinutes > 0 && (
    <BillTimeDialog
      ctx={{
        customers: context.customers
          .filter((c) => c.openMinutes > 0 && (!draft.customerId || c.id === draft.customerId))
          .map((c) => ({ id: c.id, name: c.companyName ?? c.contactName ?? c.customerNumber, shortCode: c.shortCode })),
      }}
      initialCustomerId={draft.customerId}
      smallBusiness={smallBusiness}
      language={draft.language}
      onInsert={insertTime}
      trigger={
        <Button type="button" variant="outline" size="sm">
          <Timer /> Zeiten übernehmen <span className="num text-muted-foreground">{formatHours(openMinutes, 1)}</span>
        </Button>
      }
    />
  );
  const receiptImport = isInvoice && openReceipts.length > 0 && (
    <ReceiptPicker receipts={openReceipts} smallBusiness={smallBusiness} onPick={insertReceipt} />
  );
  /** Grund für 0 % USt., wenn eine Position ohne Steuer steht */
  const zeroRateFields = hasZeroRate && (
    <div className="grid grid-cols-1 gap-4 rounded-lg border bg-muted/40 p-4 sm:grid-cols-2">
      <Field>
        <FieldLabel htmlFor="zero-rate-reason">Grund für 0 % USt.</FieldLabel>
        <Select
          value={zeroCategory}
          onValueChange={(v) => set("items", draft.items.map((it) => (it.taxRate === "0" ? { ...it, taxCategory: v as typeof it.taxCategory } : it)))}
        >
          <SelectTrigger id="zero-rate-reason" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ZERO_RATE_CATEGORIES.map((z) => (
              <SelectItem key={z.value} value={z.value}>
                {z.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {zeroCategory === "E" && (
        <Field>
          <FieldLabel htmlFor="tax-exemption-reason">Befreiungsgrund (erscheint auf dem Dokument)</FieldLabel>
          <Input id="tax-exemption-reason" value={draft.taxExemptionReason} onChange={(e) => set("taxExemptionReason", e.target.value)} placeholder="Steuerfrei nach § 4 Nr. … UStG" aria-invalid={!!errors.taxExemptionReason || undefined} />
          {errors.taxExemptionReason && <FieldError>{errors.taxExemptionReason[0]}</FieldError>}
        </Field>
      )}
    </div>
  );
  /** Selten geändert: Sprache, Design, Steuerart, E-Rechnung */
  const moreFields = (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field>
          <FieldTitle>Sprache</FieldTitle>
          <ToggleGroup type="single" variant="outline" aria-label="Sprache" value={draft.language} onValueChange={(v) => v && setDraft((d) => withLanguage(d, v as DocumentDraft["language"]))} className="w-full">
            {DOC_LANGUAGES.map((l) => (
              <ToggleGroupItem key={l.value} value={l.value} className="flex-1">
                {l.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>
        <Field>
          <FieldLabel htmlFor="doc-template">Design</FieldLabel>
          <Select value={draft.templateId ?? ""} onValueChange={(v) => set("templateId", v)}>
            <SelectTrigger id="doc-template" className="w-full">
              <SelectValue placeholder="Standardvorlage" />
            </SelectTrigger>
            <SelectContent>
              {context.templates.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {/* Mini-Vorschau der Design-Variante in der Farbe der Vorlage */}
                  <TemplateThumb preset={presetOf(t.config)} color={t.config.primaryColor} className="w-3.5 shrink-0" />
                  {t.name}
                  <span className="text-xs text-muted-foreground">
                    {TEMPLATE_PRESETS[presetOf(t.config)].label}
                    {t.isDefault && " · Standard"}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {/* Kleinunternehmer: Reverse Charge nur zeigen, wenn es der Kunde schon mitbringt */}
        {(!smallBusiness || reverseCharge) && (
          <Field>
            <FieldLabelWithHelp htmlFor="tax-mode" help="reverse-charge">
              Steuerart
            </FieldLabelWithHelp>
            <Select value={reverseCharge ? "RC" : "STD"} onValueChange={(v) => setReverseCharge(v === "RC")}>
              <SelectTrigger id="tax-mode" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="STD">{smallBusiness ? "Kleinunternehmer" : "Umsatzsteuer"}</SelectItem>
                <SelectItem value="RC">Reverse Charge (Firma im EU-Ausland)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        )}
      </div>
      {isInvoice && (
        <div className="space-y-4 border-t pt-6">
          <p className="text-sm text-muted-foreground">
            Für E-Rechnung und Zuordnung beim Kunden. Nur nötig, wenn dein Kunde danach fragt.
          </p>
          <EInvoiceFields draft={draft} set={set} customerHasLeitweg={!!context.customers.find((c) => c.id === draft.customerId)?.leitwegId} />
        </div>
      )}
    </div>
  );
  const conditionsList = (
    <ConditionsList id="doc-conditions" lines={structure.conditions} onChange={(v) => setStructure({ conditions: v })} blocks={context.conditionBlocks} lang={draft.language} informal={draft.addressForm === "DU"} placeholders={placeholders} />
  );
  const planField = <PaymentPlanField plan={structure.paymentPlan} quoteNet={calc.net} onChange={(paymentPlan) => setStructure({ paymentPlan })} />;
  const notIncludedField = <LinesField id="doc-not-included" label="Nicht enthalten" value={structure.notIncluded} onChange={(v) => setStructure({ notIncluded: v })} placeholder="z. B. Lizenzkosten für Tools" />;
  const costNotesField = <LinesField id="doc-cost-notes" label="Hinweise zu den Kosten" value={structure.costNotes} onChange={(v) => setStructure({ costNotes: v })} placeholder="z. B. Reisekosten kommen nach Beleg hinzu." />;
  const notIncludedIntro = structure.notIncluded.length > 0 && (
    <Field className="lg:col-span-2" data-field="extra-notIncluded">
      <FieldLabel htmlFor="doc-not-included-intro">Satz über „Nicht enthalten“</FieldLabel>
      <Input id="doc-not-included-intro" value={structure.notIncludedIntro} onChange={(e) => setStructure({ notIncludedIntro: e.target.value })} placeholder="z. B. Diese Leistungen biete ich bei Bedarf gesondert an:" />
    </Field>
  );
  const scopeFields = (
    <>
      {notIncludedField}
      {notIncludedIntro}
      {costNotesField}
    </>
  );
  const menuItems = (
    <>
      {id && (
        <DropdownMenuItem asChild>
          <a href={`/api/dokumente/${id}/pdf?inline`} target="_blank" rel="noreferrer">
            <FileDown /> PDF-Vorschau öffnen
          </a>
        </DropdownMenuItem>
      )}
      {context.advanced && (
        <DropdownMenuItem onSelect={copyYaml}>
          <FileCode2 /> Als YAML kopieren
        </DropdownMenuItem>
      )}
      {!isInvoice && (
        <DropdownMenuItem onSelect={convert} disabled={pending}>
          <ArrowRightLeft /> Abrechnen
        </DropdownMenuItem>
      )}
      {/* Abos nur, wenn sie zur Arbeitsweise gehören (Entscheidung E5) */}
      {isInvoice && company?.usesRecurring !== false && (
        <DropdownMenuItem onSelect={() => setRecurringOpen(true)}>
          <Repeat /> Als Abo speichern
        </DropdownMenuItem>
      )}
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
        <Trash2 /> {id ? "Entwurf löschen" : "Verwerfen"}
      </DropdownMenuItem>
    </>
  );
  const yamlImport = !id && context.advanced && (
    <YamlImportDialog
      blocks={context.conditionBlocks}
      trigger={
        <Button variant="outline" className="max-md:hidden">
          <FileUp /> Aus YAML importieren
        </Button>
      }
    />
  );
  /** Rückfragen, für alle Ansichten dieselben */
  const dialogs = (
    <>
      {isInvoice && recurringOpen && (
        <SaveAsRecurringDialog open={recurringOpen} onOpenChange={setRecurringOpen} draft={draft} customerName={context.customers.find((c) => c.id === draft.customerId)?.companyName ?? draft.buyer.name} />
      )}
      <AlertDialog open={confirmFinalize} onOpenChange={setConfirmFinalize}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-1">
              {isInvoice ? "Rechnung festschreiben?" : "Angebot festschreiben?"}
              {isInvoice && <HelpHint id="festschreiben" />}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  {isInvoice ? "Die Rechnung" : "Das Angebot"} bekommt die Nummer <span className="num font-medium text-foreground">{expectedNumber}</span>
                  {isInvoice ? ". Danach ist die Rechnung amtlich. Vertippt? Kein Problem: Storno und neue Rechnung, so ist es vorgesehen." : ". Danach steht der Inhalt fest und du kannst es versenden."}
                </p>
                {revisionOf && (
                  <p>
                    <span className="num font-medium text-foreground">{revisionOf.number}</span> gilt danach als ersetzt und zählt nicht mehr in deine Annahmequote.
                  </p>
                )}
                {sbForecast && <SmallBusinessNotice forecast={sbForecast} onSwitch={switchToRegular} switching={switching} />}
                {limitExceedance && (
                  <p className="rounded-md bg-status-open-bg p-2 text-status-open">
                    Wochenlimit: In KW {limitExceedance.over.map((w) => isoWeek(w.week)).join(", ")} liegst du mit dieser Rechnung über {formatLimitHours(limitExceedance.limit)} h. Du kannst trotzdem festschreiben.
                  </p>
                )}
                {isInvoice && xrechnungRequired && checks.some((c) => !c.ok && c.level === "error") && (
                  <p className={cn("rounded-md bg-status-open-bg p-2 text-status-open")}>
                    Der E-Rechnung-Check hat noch offene Punkte. Das PDF ist trotzdem gültig, als E-Rechnung (ZUGFeRD und XRechnung) gibt es die Rechnung erst, wenn alles passt.
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                finalize();
              }}
              disabled={pending}
            >
              {pending && <Spinner />} Festschreiben
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{id ? "Entwurf löschen?" : "Änderungen verwerfen?"}</AlertDialogTitle>
            <AlertDialogDescription>Der Entwurf hat noch keine Nummer. Du kannst ihn bedenkenlos löschen, im Nummernkreis entsteht keine Lücke.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>
              {id ? "Löschen" : "Verwerfen"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );

  // Standard: am Handy Schritt für Schritt, am großen Bildschirm direkt im Dokument. Die bisherige Ansicht bleibt über
  // das Menü erreichbar (Merker pro Browser; neue Namen, damit ein „zurück“ aus der Probezeit nicht mehr gilt)
  const [mobileEditor, setMobileEditor] = useStoredPreference<boolean>("ansicht-handy", true);
  const [desktopEditor, setDesktopEditor] = useStoredPreference<boolean>("ansicht-desktop", true);
  const isMobile = useIsMobile();
  const [panelOpen, setPanelOpen] = useState(false);
  const showMobile = mobileEditor && (isMobile || panelOpen);
  const showDesktop = desktopEditor && !isMobile && !showMobile;
  if (showMobile || showDesktop) {
    const view: DocumentViewProps = {
      draft,
      // Angebot: Positionen übernehmen die Art (fest, Richtwert, Option, laufend) des Abschnitts, in den sie kommen
      setDraft: isInvoice
        ? setDraft
        : (action) =>
            setDraft((d) => {
              const next = typeof action === "function" ? action(d) : action;
              return { ...next, items: withSectionKinds(d.items, next.items, next.structure) };
            }),
      errors,
      calc,
      requirements,
      smallBusiness,
      reverseCharge,
      customers: context.customers,
      onCustomer: selectCustomer,
      projects: customerProjects,
      catalog,
      defaults: {
        salutation: salutationFor(draft.buyer.contact, draft.language, draft.addressForm),
        intro: templateText(template, "intro", isInvoice, draft.language, company?.legalForm, draft.addressForm === "DU"),
        closing: templateText(template, "closing", isInvoice, draft.language, company?.legalForm, draft.addressForm === "DU"),
      },
      onSalutation: (salutation) => setStructure({ salutation }),
      onAddressForm: (form) => setDraft((d) => applyAddressForm(d, form)),
      slots: {
        origin: (originLine || createdVia) && (
          <>
            {originLine}
            {createdVia && `${originLine ? " · " : ""}von ${createdVia} angelegt, bitte vor dem Festschreiben ansehen`}
          </>
        ),
        menu: menuItems,
        companyNotice,
        moreFields,
        zeroRateFields,
        conditions: conditionsList,
        imports: (
          <>
            {timeImport}
            {receiptImport}
          </>
        ),
        notices: itemNotices,
        eInvoice: <XRechnungCheckList results={checks} optional={!xrechnungRequired} />,
        preview: showMobile ? <FitPreview mobileButton="Vorschau ansehen" inlineHidden template={template} model={model} label={isInvoice ? "Rechnung, Vorschau" : "Angebot, Vorschau"} /> : <FitPreview template={template} model={model} label={isInvoice ? "Rechnung, Vorschau" : "Angebot, Vorschau"} />,
        plan: planField,
        scope: scopeFields,
      },
      planLines: structure.paymentPlan ? planLines(structure.paymentPlan, calc.net, formatCurrency) : [],
      moreSummary,
      status: pending ? "Speichert …" : dirty ? "Noch nicht gespeichert" : id ? "Entwurf, gespeichert" : "Neuer Entwurf",
      canSave: !pending && canSave,
      pending,
      onSave: save,
      onFinalize: () => setConfirmFinalize(true),
      onClassic: () => (showMobile ? setMobileEditor(false) : setDesktopEditor(false)),
    };
    return (
      <>
        {showMobile ? (
          <DocumentMobile {...view} onOutline={setOutline} onSplit={() => splitIntoParts("")} onPanel={setPanelOpen} />
        ) : (
          // Der Server kennt die Breite nicht: Am Handy bleibt seine Fassung unsichtbar, bis die richtige da ist. Grenze in
          // Pixeln wie in useIsMobile: `max-md` rechnet in rem und versteckte bei großer Schrift die falsche Ansicht.
          <div className="contents [@media(max-width:767px)]:hidden">
            <DocumentDesktop {...view} onOutline={setOutline} onSplit={() => splitIntoParts("")} conditionLines={structure.conditions.filter((x) => x.trim()).map((x) => fillPlaceholders(x, placeholders))} yamlImport={yamlImport} />
          </div>
        )}
        {dialogs}
      </>
    );
  }

  return (
    <div className="space-y-6 max-md:pb-16" onFocusCapture={(e) => setActiveAnchor(fieldOf(e.target))} onBlurCapture={() => setActiveAnchor(null)}>
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center gap-3">
        <BackButton
          href={base}
          label="Zurück zur Übersicht"
        />
        <div className="mr-auto min-w-0 flex-1 basis-72">
          <div className="flex items-center gap-2">
            <h1 className="font-heading truncate text-2xl font-medium tracking-[-0.035em]">{title}</h1>
            <Badge variant="secondary" className="gap-1">
              <Pencil className="size-3" /> Entwurf
            </Badge>
            {createdVia && (
              <Badge variant="outline" className="gap-1" title="Über den KI-Zugang angelegt (Einstellungen › KI-Assistenten). Prüf den Entwurf, bevor du ihn festschreibst.">
                <Sparkles className="size-3" /> von {createdVia} angelegt
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground md:truncate">
            {/* Ohne Firmendaten steht das Firmenkürzel der Nummer noch nicht fest */}
            {company ? (
              <>
                Die Nummer gibt es beim Festschreiben, voraussichtlich <span className="num font-medium text-foreground">{expectedNumber}</span>
              </>
            ) : (
              "Die Nummer gibt es beim Festschreiben."
            )}
            {originLine && <> · {originLine}</>}
          </p>
        </div>
        {/* Handy: feste Leiste über der Tab-Leiste, damit Speichern und Festschreiben beim Scrollen erreichbar bleiben */}
        <div className="flex items-center gap-2 md:shrink-0 max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-md:z-20 max-md:border-t max-md:bg-background/95 max-md:px-3 max-md:py-2 max-md:backdrop-blur">
          {yamlImport}
          <span className="hidden text-xs text-muted-foreground lg:inline" aria-live="polite">
            {pending ? "Speichert …" : dirty ? "Noch nicht gespeichert" : id ? "Alles gespeichert" : canSave ? "" : "Noch nichts eingetragen"}
          </span>
          {/* Eine Hauptaktion (Festschreiben), Speichern leise daneben, Seltenes im Menü */}
          <Button variant="outline" onClick={save} disabled={pending || !canSave} className="max-md:shrink-0">
            {pending && <Spinner />} Speichern <Kbd className="ml-1 hidden lg:inline-flex">⌘S</Kbd>
          </Button>
          <Button onClick={requestFinalize} disabled={pending} className="max-md:min-w-0 max-md:flex-1">
            <Lock /> <span className="truncate">Festschreiben</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Weitere Aktionen" className="max-md:shrink-0">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {menuItems}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-6", previewMode === "wide" ? "xl:grid-cols-[minmax(0,1fr)_480px] 2xl:grid-cols-[minmax(0,1fr)_600px]" : "xl:grid-cols-[minmax(0,1fr)_380px]")}>
        <div className="min-w-0 space-y-6">
          {/* Frische Installation: ohne Firmendaten kein Absender und keine gewählte Besteuerung */}
          {companyNotice}
          <div className="flex items-center gap-3 rounded-lg border bg-card p-3 text-sm">
            {isMobile ? <Smartphone className="size-5 shrink-0 text-muted-foreground" aria-hidden /> : <Monitor className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
            <p className="min-w-0 flex-1">Das ist die bisherige Ansicht. {isMobile ? "Die neue führt dich Schritt für Schritt, fürs Handy gemacht." : `In der neuen schreibst du ${isInvoice ? "die Rechnung" : "das Angebot"} direkt im Dokument.`}</p>
            <Button type="button" variant="outline" onClick={() => (isMobile ? setMobileEditor(true) : setDesktopEditor(true))}>
              Zur neuen Ansicht
            </Button>
          </div>
          {/* 1. Empfänger und Daten (Kopf des Dokuments) */}
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>{isInvoice ? "An wen geht die Rechnung?" : "An wen geht das Angebot?"}</CardTitle>
              <CardDescription>{isInvoice ? "Kunde wählen, Anschrift, Zahlungsziel und Steuerart kommen von selbst." : "Kunde wählen, Anschrift und Steuerart kommen von selbst."}</CardDescription>
            </CardHeader>
            {/* Zweispaltig nach Kartenbreite (nicht Fensterbreite): mit breiter Vorschau wird die Spalte schmaler */}
            <CardContent className="@container">
              <div className="grid grid-cols-1 gap-x-8 gap-y-6 @xl:grid-cols-2">
              <div className="space-y-3" data-field="buyer">
                <Field>
                  <FieldTitle>Kunde</FieldTitle>
                  <CustomerCombobox customers={context.customers} value={draft.customerId} onSelect={selectCustomer} />
                  {errors.buyer?.map((m) => (
                    <FieldError key={m}>{m}</FieldError>
                  ))}
                </Field>
                {/* Anschrift kommt aus dem Kunden. Anpassen nur bei Bedarf (z. B. abweichende Rechnungsadresse). */}
                {draft.customerId && addressSummary && (
                  <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">{addressSummary}</p>
                )}
                {reverseCharge && (
                  <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                    <Badge variant="secondary">Reverse Charge</Badge> 0 % USt., der Hinweis steht auf dem Dokument
                    <HelpHint id="reverse-charge" />
                  </p>
                )}
                <Disclosure
                  key={draft.customerId ? "customer" : "free"}
                  variant="plain"
                  title={draft.customerId ? "Anschrift für dieses Dokument anpassen" : "Oder Empfänger von Hand eintragen"}
                  defaultOpen={!draft.customerId && !!draft.buyer.name}
                  forceOpen={!!errors.buyer}
                  className="border-t-0"
                >
                  {buyerFields}
                </Disclosure>
                {/* Projekt nur, wenn der Kunde welche hat (DESIGN_PRINCIPLES §2); nach der Anschrift, die zum Kunden gehört (§5) */}
                {customerProjects.length > 0 && (
                  <Field>
                    <FieldLabel htmlFor="doc-project">Projekt</FieldLabel>
                    <Select value={draft.projectId ?? NO_PROJECT} onValueChange={(v) => setDraft((d) => ({ ...d, projectId: v === NO_PROJECT ? null : v }))}>
                      <SelectTrigger id="doc-project" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_PROJECT}>Ohne Projekt</SelectItem>
                        {customerProjects.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            <span className="size-2 shrink-0 rounded-full" style={{ background: p.color }} aria-hidden />
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              </div>

              <div className="grid grid-cols-1 content-start gap-4 sm:grid-cols-2" data-field="info">
                <DateField label={isInvoice ? "Rechnungsdatum" : "Angebotsdatum"} value={draft.issueDate} onChange={(v) => set("issueDate", v)} />
                {isInvoice ? (
                  <Field>
                    {/* Schnellwahl außerhalb des <label> (interaktive Elemente in Labels sind ungültig) */}
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                      <FieldLabel htmlFor="due-date">Fällig am</FieldLabel>
                      <span className="flex gap-1">
                        {[14, 30].map((d) => (
                          <QuickPick key={d} onClick={() => set("dueDate", addDays(draft.issueDate, d))} label={`Fällig in ${d} Tagen`}>
                            +{d}
                          </QuickPick>
                        ))}
                      </span>
                    </div>
                    <Input id="due-date" type="date" value={draft.dueDate} onChange={(e) => set("dueDate", e.target.value)} className="num" aria-invalid={!!errors.dueDate || undefined} />
                    {errors.dueDate && <FieldError>{errors.dueDate[0]}</FieldError>}
                  </Field>
                ) : (
                  <DateField label="Gültig bis" value={draft.validUntil} onChange={(v) => set("validUntil", v)} error={errors.validUntil?.[0]} />
                )}
                <Field className="sm:col-span-2" data-invalid={!!(errors.serviceDateStart || errors.serviceDateEnd) || undefined}>
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <FieldLabel htmlFor="service-start">{isInvoice ? "Leistungszeitraum" : "Leistungszeitraum (optional)"}</FieldLabel>
                    {isInvoice && draft.issueDate && (
                      <span className="flex gap-1">
                        <QuickPick onClick={() => setDraft((d) => ({ ...d, serviceDateStart: d.issueDate, serviceDateEnd: "" }))} label="Leistung am Rechnungsdatum">
                          am Rechnungsdatum
                        </QuickPick>
                        <QuickPick onClick={() => setDraft((d) => ({ ...d, ...previousMonthRange(d.issueDate) }))} label="Leistung im Vormonat">
                          Vormonat
                        </QuickPick>
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                    <Input id="service-start" type="date" value={draft.serviceDateStart} onChange={(e) => set("serviceDateStart", e.target.value)} className="num" aria-label="Leistung von" aria-invalid={!!errors.serviceDateStart || undefined} />
                    <span className="text-sm text-muted-foreground">bis</span>
                    <Input type="date" value={draft.serviceDateEnd} min={draft.serviceDateStart || undefined} onChange={(e) => set("serviceDateEnd", e.target.value)} className="num" aria-label="Leistung bis" aria-invalid={!!errors.serviceDateEnd || undefined} />
                  </div>
                  {(errors.serviceDateStart || errors.serviceDateEnd) && <FieldError>{(errors.serviceDateStart ?? errors.serviceDateEnd)![0]}</FieldError>}
                </Field>
              </div>
              </div>
            </CardContent>
          </Card>

          {/* 2. Betreff, Anrede, Einleitung: steht im Dokument über den Positionen */}
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Betreff und Einleitung</CardTitle>
              <CardDescription>Steht im Dokument über den Positionen. Leere Felder nehmen Anrede und Text aus dem Layout.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Field data-field="subject">
                <FieldLabel htmlFor="doc-subject">Betreff</FieldLabel>
                <Input id="doc-subject" value={draft.subject} maxLength={200} onChange={(e) => set("subject", e.target.value)} placeholder={isInvoice ? "z. B. Betreuung der Website, November 2026" : "z. B. Relaunch der Vereinswebsite"} />
              </Field>
              {draft.language === "DE" && <AddressFormField id="doc" value={draft.addressForm} onChange={(form) => setDraft((d) => applyAddressForm(d, form))} className="lg:col-start-1" />}
              <Field data-field="salutation">
                <FieldLabel htmlFor="doc-salutation">Anrede</FieldLabel>
                <Input id="doc-salutation" value={draft.structure?.salutation ?? ""} maxLength={200} onChange={(e) => setStructure({ salutation: e.target.value })} placeholder={salutationFor(draft.buyer.contact, draft.language, draft.addressForm)} />
              </Field>
              <Field className="lg:col-span-2" data-field="intro">
                <FieldLabel htmlFor="doc-intro">Einleitung</FieldLabel>
                <Textarea id="doc-intro" rows={3} value={draft.introText} onChange={(e) => set("introText", e.target.value)} placeholder={templateText(template, "intro", isInvoice, draft.language, company?.legalForm, draft.addressForm === "DU")} />
              </Field>
            </CardContent>
          </Card>

          {/* 3. Positionen */}
          <Card className="shadow-none" data-section="items">
            <CardHeader>
              <CardTitle>Positionen</CardTitle>
              <CardDescription>
                {hasParts
                  ? isInvoice
                    ? "Gegliedert in Teile und Abschnitte wie das Angebot."
                    : "Gegliedert in Teile und Abschnitte. Jeder Abschnitt hat seine Positionen und eine Art: fest, Richtwert, Option oder laufend."
                  : "Was hast du geleistet? Der kleine Pfeil links öffnet den Detailtext."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {hasParts && draft.structure ? (
                <OutlineEditor
                  structure={draft.structure}
                  items={draft.items}
                  lines={calc.lines}
                  onChange={setOutline}
                  isQuote={!isInvoice}
                  table={{ smallBusiness, services: catalog, reverseCharge }}
                />
              ) : (
              <ItemsTable
                items={draft.items}
                lines={calc.lines}
                onChange={(items) => set("items", items)}
                smallBusiness={smallBusiness}
                services={catalog}
                sections={sectionList}
                allowEstimates={!isInvoice}
                reverseCharge={reverseCharge}
                extraActions={
                  <>
                    {timeImport}
                    {receiptImport}
                    {!isInvoice && !hasParts && (
                      <Button type="button" variant="outline" size="sm" onClick={() => splitIntoParts()}>
                        <ListTree /> In Teile gliedern
                      </Button>
                    )}
                  </>
                }
              />
              )}
              {hasParts && receiptImport}
              {hasParts && timeImport}
              {itemNotices}
              {zeroRateFields}
            </CardContent>
          </Card>

          {/* 4. Unter der Summe: Bedingungen und Schlusstext */}
          <Card className="shadow-none" data-section="closing">
            <CardHeader>
              <CardTitle>{isInvoice ? "Zum Schluss" : "Bedingungen und Schluss"}</CardTitle>
              <CardDescription>Steht im Dokument unter der Summe.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {!isInvoice && (
                <>
                  <div className="lg:col-span-2" data-field="extra-conditions">
                    <ConditionsList id="doc-conditions" lines={structure.conditions} onChange={(v) => setStructure({ conditions: v })} blocks={context.conditionBlocks} lang={draft.language} informal={draft.addressForm === "DU"} placeholders={placeholders} />
                  </div>
                  {/* Projektangebote brauchen „Nicht enthalten“ und Kostenhinweise, ein einfaches Angebot meist nicht:
                      eingeklappt, außer das Angebot ist gegliedert oder die Listen sind schon gefüllt */}
                  <div className="lg:col-span-2">
                    <Disclosure
                      variant="plain"
                      title="Nicht enthalten und Hinweise zu den Kosten"
                      summary={structure.notIncluded.length + structure.costNotes.length ? `${structure.notIncluded.length + structure.costNotes.length} Punkte` : "optional"}
                      defaultOpen={structure.notIncluded.length > 0 || structure.costNotes.length > 0}
                      forceOpen={hasParts}
                      className="border-t-0"
                    >
                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <div data-field="extra-notIncluded">
                        {notIncludedField}
                      </div>
                      <div data-field="extra-costNotes">
                        {costNotesField}
                      </div>
                      {notIncludedIntro}
                      </div>
                    </Disclosure>
                  </div>
                  {/* Abschläge und Schlussrechnung: nur wer sie braucht, klappt auf (DESIGN_PRINCIPLES §2) */}
                  <div className="lg:col-span-2" data-field="extra-paymentPlan">
                    <Disclosure
                      variant="plain"
                      title="Zahlungsplan mit Abschlägen"
                      summary={structure.paymentPlan ? `${structure.paymentPlan.rates.length} ${structure.paymentPlan.rates.length === 1 ? "Abschlag" : "Abschläge"}, Rest mit der Schlussrechnung` : "optional"}
                      defaultOpen={!!structure.paymentPlan}
                      className="border-t-0"
                    >
                      {planField}
                    </Disclosure>
                  </div>
                </>
              )}
              {isInvoice && (
                <div className="lg:col-span-2" data-field="extra-conditions">
                  <Disclosure variant="plain" title="Hinweise und Bedingungen ergänzen" defaultOpen={structure.conditions.length > 0} className="border-t-0">
                    {conditionsList}
                  </Disclosure>
                </div>
              )}
              <Field className="lg:col-span-2" data-field="closing">
                <FieldLabel htmlFor="doc-closing">Schlusstext</FieldLabel>
                <Textarea id="doc-closing" rows={3} value={draft.closingText} onChange={(e) => set("closingText", e.target.value)} placeholder={templateText(template, "closing", isInvoice, draft.language, company?.legalForm, draft.addressForm === "DU")} />
              </Field>
            </CardContent>
          </Card>

          {/* 5. Selten geändert: Sprache, Design, Steuerart, E-Rechnung */}
          <Disclosure
            title="Weitere Angaben"
            icon={Settings2}
            summary={moreSummary}
            forceOpen={leitwegState(draft.leitwegId) === "invalid" || EINVOICE_FIELDS.some((k) => errors[k])}
            className="[&>button]:px-6 [&>button]:py-4 [&>div]:px-6 [&>div]:pb-6"
          >
            {moreFields}
          </Disclosure>
        </div>

        {/* Seitenleiste */}
        <aside className="space-y-6 xl:sticky xl:top-20 xl:self-start">
          <TotalsCard calc={calc} smallBusiness={smallBusiness} estimate={model.estimate} />
          {isInvoice && (
            <Disclosure
              title="E-Rechnung-Check"
              icon={FileCode2}
              defaultOpen={false}
              summary={
                checksOpen > 0 ? (
                  xrechnungRequired ? (
                    <span className={checksBlocked ? "text-status-overdue" : "text-status-open"}>
                      {checksOpen} {checksOpen === 1 ? "Punkt" : "Punkte"} offen
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{checksBlocked ? "sonst normale PDF" : `${checksOpen} ${checksOpen === 1 ? "Hinweis" : "Hinweise"}`}</span>
                  )
                ) : (
                  <span className="inline-flex items-center gap-1 text-status-paid">
                    <CheckCircle2 className="size-3.5" /> bereit
                  </span>
                )
              }
              className="[&>button]:px-6 [&>button]:py-4 [&>div]:px-6 [&>div]:pb-6"
            >
              <p className="mb-3 flex items-center gap-1 text-xs text-muted-foreground">
                {xrechnungRequired ? "Für diesen Kunden ist die XRechnung Pflicht." : "Pflicht bei Behörden; für Firmen ab 2027/2028, für Privatkunden nie."}
                <HelpHint id="xrechnung" />
              </p>
              <XRechnungCheckList results={checks} optional={!xrechnungRequired} />
            </Disclosure>
          )}
          {/* Vorschau: verknüpft mit dem Editor (Fokus markiert, Klick springt), breiter oder ausblendbar.
              Handy: nur der Knopf „Vorschau ansehen“; A4 in Handybreite wäre eingebettet unlesbar */}
          <div className="space-y-2">
            <div className="flex items-center gap-1 max-md:hidden">
              <p className="mr-auto text-sm font-medium">
                Vorschau
                {previewMode !== "hidden" && <span className="ml-2 hidden text-xs font-normal text-muted-foreground xl:inline">Klick springt zum Feld</span>}
              </p>
              {previewMode !== "hidden" && (
                <Button type="button" variant="ghost" size="icon" className="hidden size-7 text-muted-foreground xl:inline-flex" onClick={() => setPreviewMode(previewMode === "wide" ? "normal" : "wide")} aria-label={previewMode === "wide" ? "Vorschau schmaler" : "Vorschau breiter"} title={previewMode === "wide" ? "Schmaler" : "Breiter"}>
                  {previewMode === "wide" ? <Minimize2 /> : <Maximize2 />}
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-muted-foreground"
                onClick={() => setPreviewMode(previewMode === "hidden" ? "normal" : "hidden")}
                aria-label={previewMode === "hidden" ? "Vorschau einblenden" : "Vorschau ausblenden"}
              >
                {previewMode === "hidden" ? (
                  <>
                    <Eye /> Einblenden
                  </>
                ) : (
                  <>
                    <EyeOff /> Ausblenden
                  </>
                )}
              </Button>
            </div>
            {(
              <FitPreview
                mobileButton="Vorschau ansehen"
                inlineHidden={previewMode === "hidden"}
                template={template}
                model={model}
                label={`${title} – Vorschau`}
                highlight={activeAnchor}
                onPick={jumpTo}
                className="p-1 xl:max-h-[calc(100svh-22rem)] xl:min-h-80 xl:overflow-y-auto"
              />
            )}
          </div>
        </aside>
      </div>

      {dialogs}
    </div>
  );
}

/** Bereich der Vorschau, zu dem ein Element im Editor gehört (über `data-field`) */
const fieldOf = (el: EventTarget | null) => (el instanceof Element ? (el.closest("[data-field]")?.getAttribute("data-field") ?? null) : null);
const FOCUSABLE = "input:not([type=hidden]):not([disabled]), textarea, [role=combobox]";
const NO_FOCUS = new Set(["totals", "structure"]);
const NO_PROJECT = "__none__";
/** Klick in der Vorschau → Feld im Editor (sonst `[data-field=…]`) */
const JUMP_TARGETS: Record<string, string> = {
  subject: "#doc-subject",
  salutation: "#doc-salutation",
  intro: "#doc-intro",
  closing: "#doc-closing",
  totals: "[data-section=items]",
  serviceDateStart: "#service-start",
  dueDate: "#due-date",
  validUntil: "[data-field=info]",
  structure: "[data-section=structure]",
  "extra-conditions": "#doc-conditions",
  "extra-notIncluded": "#doc-not-included",
  "extra-costNotes": "#doc-cost-notes",
};
/** Fehlende Pflichtangabe → Feld */
const requirementAnchor = (r: Requirement) => {
  const position = r.message.match(/^Position (\d+)/);
  if (position) return `item-${Number(position[1]) - 1}`;
  if (r.message.startsWith("Zahlungsplan")) return "extra-paymentPlan";
  return r.field === "items" || r.field === "taxExemptionReason" || r.field === "total" ? "totals" : r.field;
};
/** Falls das Feld gerade eingeklappt ist: zum umgebenden Bereich */
const JUMP_FALLBACK: Record<string, string> = { extra: "[data-field=extra-conditions]", item: "[data-section=items]" };

/** Felder im Bereich „Weitere Angaben“: Fehler dort klappen ihn auf */
const EINVOICE_FIELDS = ["leitwegId", "buyerReference", "purchaseOrderReference", "salesOrderReference", "contractReference", "paymentTermsText", "paymentMeansCode", "paymentReference", "language", "templateId"];

function QuickPick({ onClick, label, children }: { onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button type="button" className="tap-target num rounded border px-1 text-xs whitespace-nowrap text-muted-foreground hover:bg-accent" onClick={onClick} aria-label={label}>
      {children}
    </button>
  );
}

function DateField({ label, value, onChange, min, error }: { label: string; value: string; onChange: (v: string) => void; min?: string; error?: string }) {
  const id = useId();
  return (
    <Field data-invalid={!!error || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} type="date" value={value} min={min || undefined} onChange={(e) => onChange(e.target.value)} className="num" aria-invalid={!!error || undefined} />
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}

function ErrorList({ items }: { items: string[] }) {
  return (
    <ul className="mt-1 list-disc space-y-1 pl-4">
      {items.map((m) => (
        <li key={m}>{m}</li>
      ))}
    </ul>
  );
}
