"use client";

import { useFieldErrors } from "@/hooks/use-field-errors";
import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Check, ChevronDown, Copy, FileText, MessageCircleQuestion, MoreHorizontal, Plus, RefreshCw, Save, ShieldCheck, Sparkles, Trash2, X, SlidersHorizontal } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuShortcut, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { HelpHint } from "@/components/help/help-hint";
import { FieldLabelWithHelp } from "@/components/help/field-label-with-help";
import { useUnsavedChanges } from "@/components/unsaved-changes";
import { ConfirmRequestDialog } from "@/components/confirm-request-dialog";
import { ChangeLogList } from "@/components/change-log-list";
import type { ChangeLogView } from "@/lib/server/change-log-query";
import type { ConfirmRequest } from "@/lib/action-result";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { parseDecimal } from "@/lib/calc";
import { formatCurrency, formatDate, formatDateTimeShort } from "@/lib/format";
import { formatIban } from "@/lib/validation";
import { receiptHints, REVERSE_CHARGE } from "@/lib/receipt-hints";
import { foreignTotal } from "@/lib/receipt-parser";
import { accountLabel, suggestAccountWithReason } from "@/lib/skr03";
import { historyReason, suggestFromHistory, supplierKey, type SupplierIndex } from "@/lib/supplier-history";
import { cn } from "@/lib/utils";
import { deleteReceipt, saveReceipt } from "./actions";
import { settleAmounts, singleRate, splitGross, suggestReverseCharge } from "./amounts";
import { CategoryPicker } from "./category-picker";
import { fmtAmount, type ReceiptDetail } from "./mappers";
import { ReceiptHead, type Original } from "./receipt-original";
import { ReceiptHintsList } from "./receipt-hints-list";
import type { ReceiptDraft, TaxRateOption } from "./types";

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const CLARIFY_PRESETS = ["Privatanteil prüfen", "Kategorie unklar", "Abschreibung nötig?", "Mit Steuerberatung klären"];

/** Kleines Badge für automatisch erkannte Felder; verschwindet, sobald du den Wert änderst. Töne aus den Badge-Varianten (DESIGN_PRINCIPLES §5). */
function OcrBadge({ show, exact }: { show: boolean; exact?: boolean }) {
  if (!show) return null;
  // Aus einer E-Rechnung übernommene Werte sind nicht „erkannt“, sondern exakt gelesen
  if (exact)
    return (
      // Kurz, damit es neben die Beschriftung passt; woher die Werte kommen, steht im Kasten darüber
      <Badge variant="success" title="Aus der E-Rechnung übernommen">
        <BadgeCheck aria-hidden /> exakt
      </Badge>
    );
  return (
    // Ein Vorschlag der Texterkennung ist ein Hinweis: Sky (info), keine eigene Farbe
    <Badge variant="info">
      <Sparkles aria-hidden /> erkannt
    </Badge>
  );
}

/** Felder, an denen das Verbuchen scheitern kann, in der Reihenfolge des Formulars */
const FIELD_IDS = [
  ["supplierName", "receipt-supplier"],
  ["receiptDate", "receipt-date"],
  ["grossAmount", "receipt-gross"],
  ["skr03Account", "receipt-category"],
  ["entertainmentOccasion", "ent-occasion"],
  ["entertainmentGuests", "ent-guests"],
] as const;

export function ReceiptForm({
  receipt,
  original,
  nextInboxId,
  smallBusiness = false,
  duplicateOf = null,
  hasTrips = false,
  supplierIndex = {},
  changeLog = [],
  billedIn = null,
}: {
  receipt: ReceiptDetail & { asset?: { id: string; name: string } | null };
  original: Original;
  nextInboxId: string | null;
  smallBusiness?: boolean;
  duplicateOf?: string | null;
  /** Gibt es Fahrten mit Kilometerpauschale? (Hinweis bei Tankbelegen) */
  hasTrips?: boolean;
  /** Lieferanten-Gedächtnis: frühere verbuchte Belege je Lieferant */
  supplierIndex?: SupplierIndex;
  /** Änderungsprotokoll dieses Belegs */
  changeLog?: ChangeLogView[];
  /** Rechnung (oder Entwurf), in der dieser Beleg weiterberechnet wird */
  billedIn?: { id: string; number: string | null; buyerName: string | null } | null;
}) {
  const router = useRouter();
  // Offene Belege: fehlende oder (bei Kleinunternehmern unsichtbar) unstimmige Beträge ergänzen, sonst scheitert das Verbuchen
  const [initial] = useState(() => (receipt.status === "INBOX" || receipt.status === "CLARIFY" ? settleAmounts(smallBusiness ? receipt.draft : suggestReverseCharge(receipt.draft, `${receipt.draft.supplierName}\n${receipt.ocr.text ?? ""}\n${receipt.supplier.vatId ?? ""}`), smallBusiness) : { draft: receipt.draft, assumedRate: false }));
  const [d, setD] = useState<ReceiptDraft>(initial.draft);
  const [saved, setSaved] = useState<ReceiptDraft>(initial.draft);
  const [assumedRate, setAssumedRate] = useState(initial.assumedRate);
  const [pending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showText, setShowText] = useState(false);
  // Netto/Vorsteuer ergeben sich aus Brutto + Satz – Felder nur auf Wunsch oder bei Abweichung
  const [showSplit, setShowSplit] = useState(false);
  const [reanalysing, setReanalysing] = useState(false);
  const detected = receipt.ocr.detected;
  const isInbox = receipt.status === "INBOX";
  const isClarify = receipt.status === "CLARIFY";
  // Noch nicht verbucht: zu prüfen oder Klärungsbedarf
  const isOpen = isInbox || isClarify;
  const [clarifyOpen, setClarifyOpen] = useState(false);
  const [clarifyNote, setClarifyNote] = useState(receipt.clarifyNote ?? "");
  const [errors, setErrors] = useFieldErrors({ ...d, clarifyNote }, { netAmount: ["grossAmount"], taxAmount: ["grossAmount"], taxLines: ["grossAmount"] });
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  const ocr = (k: keyof ReceiptDraft) => detected[k] !== undefined && detected[k] === d[k];

  const set = <K extends keyof ReceiptDraft>(k: K, v: ReceiptDraft[K]) => setD((s) => ({ ...s, [k]: v }));

  /* ── Gekoppelte Beträge ── */
  const rate = d.taxRate === "mixed" ? null : Number(d.taxRate);
  const fromGross = (grossStr: string, r: number | null = rate) => {
    // Kleinunternehmer sehen keine Steuersätze: aus mehreren wird beim Ändern des Betrags einer
    if (r === null && smallBusiness) {
      const taxRate = singleRate(d);
      return setD((s) => ({ ...s, grossAmount: grossStr, taxRate, taxLines: [], ...splitGross(grossStr, Number(taxRate)) }));
    }
    if (r === null) return setD((s) => ({ ...s, grossAmount: grossStr }));
    setD((s) => ({ ...s, grossAmount: grossStr, ...splitGross(grossStr, r) }));
  };
  const fromNet = (netStr: string) => {
    if (rate === null) return;
    const n = parseDecimal(netStr);
    const tax = r2((n * rate) / 100);
    setD((s) => ({ ...s, netAmount: netStr, taxAmount: netStr ? fmtAmount(tax) : "", grossAmount: netStr ? fmtAmount(r2(n + tax)) : "" }));
  };
  const fromTax = (taxStr: string) => {
    const g = parseDecimal(d.grossAmount);
    setD((s) => ({ ...s, taxAmount: taxStr, netAmount: s.grossAmount ? fmtAmount(r2(g - parseDecimal(taxStr))) : s.netAmount }));
  };
  const setRate = (v: TaxRateOption) => {
    setAssumedRate(false);
    if (v === "mixed") {
      const lines = d.taxLines.length > 1 ? d.taxLines : [{ rate: 19, net: "", tax: "" }, { rate: 7, net: "", tax: "" }];
      setD((s) => ({ ...s, taxRate: v, taxLines: lines }));
    } else {
      setD((s) => ({ ...s, taxRate: v, taxLines: [] }));
      if (d.grossAmount) fromGross(d.grossAmount, Number(v));
    }
  };
  const setLine = (i: number, patch: Partial<ReceiptDraft["taxLines"][number]>) =>
    setD((s) => {
      const taxLines = s.taxLines.map((l, idx) => {
        if (idx !== i) return l;
        const next = { ...l, ...patch };
        if (patch.net !== undefined || patch.rate !== undefined) next.tax = next.net ? fmtAmount(r2((parseDecimal(next.net) * next.rate) / 100)) : "";
        return next;
      });
      const net = r2(taxLines.reduce((a, l) => a + parseDecimal(l.net), 0));
      const tax = r2(taxLines.reduce((a, l) => a + parseDecimal(l.tax), 0));
      return { ...s, taxLines, netAmount: fmtAmount(net), taxAmount: fmtAmount(tax), grossAmount: fmtAmount(r2(net + tax)) };
    });

  const balance = useMemo(() => {
    if (!d.grossAmount) return null;
    const diff = r2(parseDecimal(d.netAmount) + parseDecimal(d.taxAmount) - parseDecimal(d.grossAmount));
    return Math.abs(diff) <= 0.01 ? null : diff;
  }, [d.grossAmount, d.netAmount, d.taxAmount]);

  // Rückfrage bei gemeldetem Zeitraum: dieselbe Aktion noch einmal mit `confirmed`
  const [confirmReq, setConfirmReq] = useState<{ request: ConfirmRequest; book: boolean; clarify?: string; close?: boolean } | null>(null);
  // `close`: Knopf „Speichern“ bei verbuchten Belegen, danach zurück zur Übersicht (⌘S speichert nur zwischen)
  type SubmitOptions = { clarify?: string; confirmed?: boolean; close?: boolean };
  const store = async (book: boolean, { clarify, confirmed = false, close = false }: SubmitOptions = {}) => {
    const snapshot = d;
    const res = await saveReceipt(receipt.id, snapshot, { book, clarify, confirmed });
    if (!res.ok && res.confirm) {
      setConfirmReq({ request: res.confirm, book, clarify, close });
      return false;
    }
    setConfirmReq(null);
    if (!res.ok) {
      setErrors(res.fieldErrors ?? {});
      toast.error(res.message);
      // Am Handy liegt das offene Feld oft außerhalb des Bildes: hinspringen statt suchen lassen
      const first = FIELD_IDS.find(([k]) => res.fieldErrors?.[k]);
      const el = first && document.getElementById(first[1]);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center" });
      return false;
    }
    setErrors({});
    setSaved(snapshot);
    setClarifyOpen(false);
    toast.success(res.message);
    return true;
  };
  const submit = (book: boolean, options: SubmitOptions = {}) =>
    startTransition(async () => {
      const { clarify, close } = options;
      if (!(await store(book, options))) return;
      if ((book || clarify !== undefined) && isOpen) router.push(nextInboxId ? `/belege/${nextInboxId}` : "/belege");
      else if (close) router.push("/belege");
    });

  const remove = () =>
    startTransition(async () => {
      const res = await deleteReceipt(receipt.id);
      if (res.ok) {
        toast.success(res.message);
        router.push("/belege");
      } else toast.error(res.message);
    });

  const reanalyse = async () => {
    setReanalysing(true);
    try {
      let body: FormData | undefined;
      // PDFs und Fotos im Browser aufbereiten (Zettel ausschneiden, Licht ausgleichen); XML braucht keine Texterkennung
      if (receipt.file.mime === "application/pdf" || receipt.file.mime.startsWith("image/")) {
        const { makeOcrImage } = await import("@/lib/client/pdf");
        const blob = await fetch(`/api/belege/${receipt.id}/datei`).then((r) => r.blob());
        const image = await makeOcrImage(new File([blob], receipt.file.name, { type: receipt.file.mime }));
        if (image) {
          body = new FormData();
          body.set("image", image, "seite-1.png");
        }
      }
      const res = await fetch(`/api/belege/${receipt.id}/analyse`, { method: "POST", body });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(`Analyse abgeschlossen – ${json.detectedCount} Felder erkannt`, { description: "Bereits ausgefüllte Felder wurden nicht überschrieben." });
      router.refresh();
    } catch (e) {
      toast.error("Analyse fehlgeschlagen", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setReanalysing(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Über dem Formular liegt das Original oder eine Rückfrage
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!pending) submit(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && isOpen) {
        e.preventDefault();
        if (!pending) submit(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useUnsavedChanges(dirty, { save: () => store(false), discard: () => setD(saved) });

  const err = (k: string) => errors[k]?.[0];
  // Was als Ausgabe zählt: netto, bei Kleinunternehmern brutto (für GWG-Grenze und Vorschlag)
  const cost = parseDecimal(smallBusiness ? d.grossAmount : d.netAmount || d.grossAmount);
  const ocrText = receipt.ocr.text ?? "";
  const history = useMemo(() => suggestFromHistory(supplierIndex[supplierKey(d.supplierName)] ?? []), [supplierIndex, d.supplierName]);
  const suggestion = useMemo(() => suggestAccountWithReason(ocrText, d.supplierName, cost, history), [ocrText, d.supplierName, cost, history]);
  // Reverse Charge gibt es nur, wenn wirklich keine Umsatzsteuer ausgewiesen ist
  const zeroRate = d.taxRate === "0" && parseDecimal(d.taxAmount) === 0;
  const reverseNote = REVERSE_CHARGE.test(`${d.supplierName}\n${ocrText}\n${d.description}`);
  const foreign = useMemo(() => foreignTotal(ocrText), [ocrText]);
  const gross = parseDecimal(d.grossAmount);
  const allHints = useMemo(
    () => receiptHints({ account: d.skr03Account, cost, supplier: d.supplierName, text: `${ocrText}\n${d.description}`, hasTrips, receiptId: receipt.id, asset: receipt.asset ?? null, foreign, gross, smallBusiness, zeroRate, reverseCharge: d.reverseCharge }),
    [d.skr03Account, cost, d.supplierName, ocrText, d.description, hasTrips, receipt.id, receipt.asset, foreign, gross, smallBusiness, zeroRate, d.reverseCharge],
  );
  // Fremde Währung gehört an den Betrag, der Rest zur Kategorie
  const currencyHints = allHints.filter((h) => h.id === "foreign-currency");
  const hints = allHints.filter((h) => h.id !== "foreign-currency");
  const detectedCount = Object.keys(detected).length;
  const exactSource = receipt.ocr.source === "einvoice";

  return (
    <div className="flex h-full min-h-0 flex-col bg-card max-md:h-auto">
      {/* Kopf */}
      <ReceiptHead original={original} title={d.supplierName || receipt.file.name}>
        {isInbox ? (
          <Badge variant="warning">Zu prüfen</Badge>
        ) : isClarify ? (
          <Badge variant="warning">
            <MessageCircleQuestion className="size-3" /> Klärungsbedarf
          </Badge>
        ) : (
          <Badge variant="success">
            <Check className="size-3" /> Verbucht
          </Badge>
        )}
        <span className="text-xs text-muted-foreground lg:ml-auto">{pending ? "Speichert …" : dirty ? "Noch nicht gespeichert" : ""}</span>
      </ReceiptHead>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6 max-md:flex-none max-md:[&_:is(input,select,textarea,button)]:scroll-mt-36 max-md:overflow-visible max-md:p-4 max-md:pb-24">
        {isClarify && receipt.clarifyNote && (
          <div className="flex items-start gap-2.5 rounded-lg border border-status-open/30 bg-status-open-bg p-3 text-sm">
            <MessageCircleQuestion className="mt-0.5 size-4 shrink-0 text-status-open" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 font-medium">
                Zu klären <HelpHint id="klaerungsbedarf" />
              </p>
              <p className="text-muted-foreground">{receipt.clarifyNote}</p>
            </div>
          </div>
        )}
        {duplicateOf && (
          <div className="flex items-start gap-2.5 rounded-lg border border-status-overdue/30 bg-status-overdue-bg p-3 text-sm text-status-overdue">
            <Copy className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">Den Beleg hast du vielleicht schon</p>
              <p className="text-xs">
                Lieferant, Belegnummer und Betrag gibt es schon einmal.{" "}
                <Link href={`/belege/${duplicateOf}`} className="font-medium underline underline-offset-2">
                  Vergleichen
                </Link>
                {isOpen && " Wenn es derselbe ist, lösch diesen hier einfach."}
              </p>
            </div>
          </div>
        )}
        {receipt.ocr.source === "einvoice" && (
          <div className={cn("flex items-start gap-2.5 rounded-lg border p-3 text-sm", receipt.ocr.confidence === 100 ? "border-status-paid/25 bg-status-paid-bg" : "border-status-open/30 bg-status-open-bg")}>
            <BadgeCheck className={cn("mt-0.5 size-4 shrink-0", receipt.ocr.confidence === 100 ? "text-status-paid" : "text-status-open")} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{receipt.ocr.confidence === 100 ? "E-Rechnung (100 % verifiziert ausgelesen)" : "E-Rechnung ausgelesen, Summen bitte prüfen"}</p>
              <p className="text-xs text-muted-foreground">
                {receipt.einvoiceFormat}: Alle Werte stammen aus der strukturierten Rechnung, nicht aus einer Texterkennung.
              </p>
              {(receipt.supplier.vatId || receipt.supplier.iban || receipt.supplier.dueDate) && (
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                  {receipt.supplier.vatId && (
                    <>
                      <dt className="text-muted-foreground">USt-IdNr.</dt>
                      <dd className="num">{receipt.supplier.vatId}</dd>
                    </>
                  )}
                  {receipt.supplier.iban && (
                    <>
                      <dt className="text-muted-foreground">IBAN</dt>
                      <dd className="num">{formatIban(receipt.supplier.iban)}</dd>
                    </>
                  )}
                  {receipt.supplier.dueDate && (
                    <>
                      <dt className="text-muted-foreground">Fällig am</dt>
                      <dd className="num">{formatDate(receipt.supplier.dueDate)}</dd>
                    </>
                  )}
                </dl>
              )}
            </div>
          </div>
        )}
        {detectedCount > 0 && receipt.ocr.source !== "einvoice" && (
          <div className="flex items-start gap-2.5 rounded-lg border border-violet-500/20 bg-violet-500/5 p-3 text-sm">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-violet-600 dark:text-violet-300" />
            <div className="flex-1">
              <p className="font-medium">
                {detectedCount} Felder automatisch erkannt
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · {receipt.ocr.source === "pdf-text" ? "aus der PDF-Textebene" : `per OCR (${Math.round(receipt.ocr.confidence ?? 0)} % Konfidenz)`}
                </span>
              </p>
              <p className="text-xs text-muted-foreground">Kurz mit dem Beleg vergleichen, dann verbuchen.</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2" data-invalid={!!err("supplierName") || undefined}>
            <FieldLabel htmlFor="receipt-supplier" className="justify-between">
              Lieferant <OcrBadge exact={exactSource} show={ocr("supplierName")} />
            </FieldLabel>
            <Input id="receipt-supplier" value={d.supplierName} onChange={(e) => set("supplierName", e.target.value)} placeholder="z. B. Büromarkt Böttcher AG" />
            {err("supplierName") && <FieldError>{err("supplierName")}</FieldError>}
          </Field>
          <Field data-invalid={!!err("receiptDate") || undefined}>
            <FieldLabel htmlFor="receipt-date" className="justify-between">
              Belegdatum <OcrBadge exact={exactSource} show={ocr("receiptDate")} />
            </FieldLabel>
            <Input id="receipt-date" type="date" value={d.receiptDate} onChange={(e) => set("receiptDate", e.target.value)} className="num" />
            {err("receiptDate") && <FieldError>{err("receiptDate")}</FieldError>}
          </Field>
          <Field>
            <FieldLabel htmlFor="receipt-number" className="justify-between">
              Belegnummer <OcrBadge exact={exactSource} show={ocr("receiptNumber")} />
            </FieldLabel>
            <Input id="receipt-number" value={d.receiptNumber} onChange={(e) => set("receiptNumber", e.target.value)} className="num" placeholder="Rechnungs-/Bon-Nr." />
          </Field>
        </div>

        <ReceiptHintsList hints={currencyHints} label="Hinweis zum Betrag" />
        {/* Beträge */}
        <div className="space-y-4 rounded-lg border p-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field data-invalid={!!err("grossAmount") || undefined}>
              <FieldLabelWithHelp htmlFor="receipt-gross" help={smallBusiness ? "kleinunternehmer" : undefined} aside={<OcrBadge exact={exactSource} show={ocr("grossAmount")} />}>
                {smallBusiness ? "Betrag" : "Bruttobetrag"}
              </FieldLabelWithHelp>
              <div className="relative">
                <Input id="receipt-gross"
                  value={d.grossAmount}
                  inputMode="decimal"
                  onChange={(e) => fromGross(e.target.value)}
                  onBlur={(e) => e.target.value && fromGross(fmtAmount(parseDecimal(e.target.value)))}
                  className="num h-10 pr-8 text-right text-base font-semibold"
                  placeholder="0,00"
                  readOnly={d.taxRate === "mixed" && !smallBusiness}
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">€</span>
              </div>
              {err("grossAmount") && <FieldError>{err("grossAmount")}</FieldError>}
            </Field>
            {/* Kleinunternehmer ziehen keine Vorsteuer ab: Steuersatz und Aufteilung bleiben im Alltag verborgen */}
            {!smallBusiness && (
            <Field>
              <FieldLabelWithHelp htmlFor="receipt-tax-rate" help="vorsteuer" aside={<OcrBadge exact={exactSource} show={ocr("taxRate")} />}>
                Steuersatz
              </FieldLabelWithHelp>
              <Select value={d.taxRate} onValueChange={(v) => setRate(v as TaxRateOption)}>
                <SelectTrigger id="receipt-tax-rate" className="num h-10 w-full" aria-describedby={assumedRate ? "receipt-tax-rate-hint" : undefined}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="19">19 %</SelectItem>
                  <SelectItem value="7">7 %</SelectItem>
                  <SelectItem value="0">0 % (keine Umsatzsteuer)</SelectItem>
                  <SelectItem value="mixed">Mehrere Steuersätze</SelectItem>
                </SelectContent>
              </Select>
              {assumedRate && (
                <p id="receipt-tax-rate-hint" className="text-xs text-status-open">
                  Steuersatz nicht erkannt, {d.taxRate} % angenommen. Vergleich ihn mit dem Beleg.
                </p>
              )}
            </Field>
            )}
          </div>

          {!smallBusiness && zeroRate && (
            <Field>
              <FieldLabelWithHelp htmlFor="receipt-reverse-charge" help="reverse-charge-eingang">
                Reverse Charge
              </FieldLabelWithHelp>
              <Select value={d.reverseCharge || (reverseNote ? "" : "NONE")} onValueChange={(v) => set("reverseCharge", v as ReceiptDraft["reverseCharge"])}>
                <SelectTrigger id="receipt-reverse-charge" className="h-10 w-full">
                  <SelectValue placeholder="Wo sitzt der Anbieter?" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Nein, ohne Umsatzsteuer</SelectItem>
                  <SelectItem value="EU">Ja, Anbieter in der EU (z. B. Irland)</SelectItem>
                  <SelectItem value="NON_EU">Ja, Anbieter außerhalb der EU (z. B. USA)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          )}

          {smallBusiness ? null : d.taxRate === "mixed" ? (
            <div className="space-y-2">
              <div className="grid grid-cols-[88px_1fr_1fr_32px] gap-2 text-xs text-muted-foreground">
                <span>Satz</span>
                <span className="text-right">Netto</span>
                <span className="text-right">Vorsteuer</span>
                <span />
              </div>
              {d.taxLines.map((l, i) => (
                <div key={i} className="grid grid-cols-[88px_1fr_1fr_32px] gap-2">
                  <Select value={String(l.rate)} onValueChange={(v) => setLine(i, { rate: Number(v) })}>
                    <SelectTrigger className="num w-full" aria-label={`Steuersatz Zeile ${i + 1}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[19, 7, 0].map((r) => (
                        <SelectItem key={r} value={String(r)} className="num">
                          {r} %
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input value={l.net} inputMode="decimal" onChange={(e) => setLine(i, { net: e.target.value })} className="num text-right" aria-label={`Netto ${l.rate} %`} />
                  <Input value={l.tax} inputMode="decimal" onChange={(e) => setLine(i, { tax: e.target.value })} className="num text-right" aria-label={`Vorsteuer ${l.rate} %`} />
                  <Button variant="ghost" size="icon" className="size-9" disabled={d.taxLines.length <= 2} onClick={() => setD((s) => ({ ...s, taxLines: s.taxLines.filter((_, x) => x !== i) }))} aria-label="Zeile entfernen">
                    <X />
                  </Button>
                </div>
              ))}
              {d.taxLines.length < 4 && (
                <Button variant="outline" size="sm" onClick={() => setD((s) => ({ ...s, taxLines: [...s.taxLines, { rate: 0, net: "", tax: "" }] }))}>
                  <Plus /> Steuersatz hinzufügen
                </Button>
              )}
            </div>
          ) : !(showSplit || balance !== null) ? null : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="receipt-net" className="justify-between">
                  Netto <OcrBadge exact={exactSource} show={ocr("netAmount")} />
                </FieldLabel>
                <Input id="receipt-net" value={d.netAmount} inputMode="decimal" onChange={(e) => fromNet(e.target.value)} className="num text-right" placeholder="0,00" />
              </Field>
              <Field>
                <FieldLabel htmlFor="receipt-tax" className="justify-between">
                  Vorsteuer <OcrBadge exact={exactSource} show={ocr("taxAmount")} />
                </FieldLabel>
                <Input id="receipt-tax" value={d.taxAmount} inputMode="decimal" onChange={(e) => fromTax(e.target.value)} className="num text-right" placeholder="0,00" />
              </Field>
            </div>
          )}

          {!smallBusiness && (
          <div className="flex items-center justify-between border-t pt-3 text-sm">
            <span className="num text-muted-foreground">
              Netto {formatCurrency(parseDecimal(d.netAmount))} + Vorsteuer {formatCurrency(parseDecimal(d.taxAmount))}
            </span>
            {balance === null ? (
              d.taxRate !== "mixed" ? (
                <Button type="button" variant="outline" size="sm" onClick={() => setShowSplit((v) => !v)} aria-expanded={showSplit}>
                  <SlidersHorizontal /> {showSplit ? "Ausblenden" : "Anpassen"}
                </Button>
              ) : d.grossAmount ? (
                <span className="inline-flex items-center gap-1 text-status-paid">
                  <Check className="size-3.5" /> stimmt
                </span>
              ) : null
            ) : (
              <span className="num text-status-overdue">Differenz {formatCurrency(balance)}</span>
            )}
          </div>
          )}
        </div>

        <div className="flex min-h-14 items-center justify-between gap-4 rounded-lg border px-4 py-3">
          <div className="flex items-center gap-3">
            <Switch id="paid" checked={d.paid} onCheckedChange={(v) => setD((s) => ({ ...s, paid: v, paidAt: v ? s.paidAt || s.receiptDate : "" }))} />
            {/* Feste Beschriftung: Ein Schalter, dessen Text mit dem Zustand wechselt, liest sich aus als doppelte Verneinung */}
            <label htmlFor="paid" className="text-sm">
              <span className="font-medium">Bezahlt</span>
              {!d.paid && <span className="block text-xs text-status-open">Noch offen, steht unter „Offen“ und im Bankabgleich</span>}
            </label>
          </div>
          {d.paid && <Input type="date" value={d.paidAt} onChange={(e) => set("paidAt", e.target.value)} className="num h-8 w-40" aria-label="Bezahlt am" />}
        </div>

        <div className="space-y-3">
          <Field data-invalid={!!err("skr03Account") || undefined}>
            <FieldLabelWithHelp htmlFor="receipt-category" help="kategorie" aside={<OcrBadge exact={exactSource} show={ocr("skr03Account")} />}>
              Kategorie
            </FieldLabelWithHelp>
            <CategoryPicker id="receipt-category" value={d.skr03Account} onChange={(v) => set("skr03Account", v)} invalid={!!err("skr03Account")} />
            {err("skr03Account") ? (
              <FieldError>{err("skr03Account")}</FieldError>
            ) : (
              suggestion &&
              suggestion.code === d.skr03Account && (
                <p className="flex items-center gap-1 text-xs text-muted-foreground" data-testid="suggestion-reason">
                  <Sparkles className="size-3 shrink-0" aria-hidden />
                  <span>
                    {suggestion.source === "history" && history
                      ? `Vorschlag: ${accountLabel(suggestion.code)}, ${historyReason(history, d.supplierName)}${history.taxRate != null && !smallBusiness ? ` (meist ${history.taxRate} %)` : ""}.`
                      : `Vorschlag: ${accountLabel(suggestion.code)}, weil ${suggestion.source === "supplier" ? "der Lieferant" : "im Belegtext"} „${suggestion.term}“ ${suggestion.source === "supplier" ? "enthält" : "steht"}.`}
                  </span>
                  <HelpHint id="vorschlag" />
                </p>
              )
            )}
          </Field>
          <ReceiptHintsList hints={hints} />
          {d.skr03Account === "4650" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field data-invalid={!!err("entertainmentOccasion") || undefined}>
                <FieldLabel htmlFor="ent-occasion">Anlass</FieldLabel>
                <Input id="ent-occasion" value={d.entertainmentOccasion} onChange={(e) => set("entertainmentOccasion", e.target.value)} placeholder="z. B. Projektbesprechung Relaunch" />
                {err("entertainmentOccasion") && <FieldError>{err("entertainmentOccasion")}</FieldError>}
                {/* Nie automatisch: jedes Essen hat seinen eigenen Anlass. Ein Klick übernimmt den letzten. */}
                {!d.entertainmentOccasion.trim() && history?.lastOccasion && (
                  <button type="button" onClick={() => set("entertainmentOccasion", history.lastOccasion!)} className="w-fit rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                    Wie zuletzt: {history.lastOccasion}
                  </button>
                )}
              </Field>
              <Field data-invalid={!!err("entertainmentGuests") || undefined}>
                <FieldLabel htmlFor="ent-guests">Gäste</FieldLabel>
                <Input id="ent-guests" value={d.entertainmentGuests} onChange={(e) => set("entertainmentGuests", e.target.value)} placeholder="z. B. Anna Muster (Muster GmbH)" />
                {err("entertainmentGuests") && <FieldError>{err("entertainmentGuests")}</FieldError>}
              </Field>
            </div>
          )}
        </div>

        <Field>
          <FieldLabel htmlFor="receipt-note">Notiz (optional)</FieldLabel>
          <Textarea id="receipt-note" rows={2} value={d.description} onChange={(e) => set("description", e.target.value)} placeholder="z. B. 50 % betrieblich genutzt" />
        </Field>

        {/* Erkannter Text & Datei */}
        <div className="rounded-lg border">
          <button type="button" onClick={() => setShowText((v) => !v)} className="flex w-full items-center gap-2 rounded-lg px-4 py-3 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-expanded={showText}>
            <FileText className="size-4 text-muted-foreground" />
            <span className="flex-1 font-medium">Erkannter Text</span>
            {!showText && <span className="text-xs text-muted-foreground">Rohtext der Texterkennung</span>}
            <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", showText && "rotate-180")} />
          </button>
          {showText && (
            <div className="space-y-3 border-t p-4">
              <pre className="max-h-56 overflow-auto rounded-md bg-muted/50 p-2.5 font-mono text-xs whitespace-pre-wrap">{receipt.ocr.text || "Für diesen Beleg wurde noch kein Text erkannt."}</pre>
              <Button variant="outline" size="sm" onClick={reanalyse} disabled={reanalysing || !receipt.file.available}>
                {reanalysing ? <Spinner /> : <RefreshCw />} Erneut analysieren
              </Button>
            </div>
          )}
        </div>

        {/* Weiterberechnen: nur verbuchte Belege mit Betrag; Anlagen bleiben im Betrieb */}
        {!isOpen && (billedIn || (!receipt.asset && parseDecimal(saved.grossAmount) > 0)) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
            <p className="min-w-0 flex-1 basis-48 text-sm">
              <span className="font-medium">{billedIn ? "Weiterberechnet" : "Für einen Kunden ausgelegt?"}</span>
              <span className="block text-xs text-muted-foreground">
                {billedIn
                  ? [billedIn.number ? `Rechnung ${billedIn.number}` : "Rechnungsentwurf", billedIn.buyerName].filter(Boolean).join(" · ")
                  : "Legt eine neue Rechnung mit diesem Beleg an. In einem Entwurf geht es über „Beleg übernehmen“."}
              </span>
            </p>
            {billedIn || !dirty ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={billedIn ? `/rechnungen/${billedIn.id}` : `/rechnungen/neu?beleg=${receipt.id}`}>{billedIn ? "Rechnung öffnen" : "In Rechnung übernehmen"}</Link>
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">Erst speichern</p>
            )}
          </div>
        )}

        <ChangeLogList entries={changeLog} />

        {receipt.file.available && (
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Original unverändert archiviert · {receipt.file.name} · {(receipt.file.size / 1024).toFixed(0)} KB · SHA-256{" "}
              <span className="font-mono">{receipt.file.sha256.slice(0, 12)}…</span>
              {receipt.bookedAt && <> · verbucht {formatDateTimeShort(receipt.bookedAt)}</>}
            </span>
          </p>
        )}
      </div>

      {/* Aktionen: eine Hauptaktion (Verbuchen bzw. Speichern), Klärungsbedarf leiser daneben.
          Handy: fest über der Tab-Leiste, eine Zeile, Knöpfe mindestens 44 px hoch */}
      <div className={cn("flex shrink-0 flex-wrap items-center gap-2 border-t bg-card px-6 py-3.5 max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-md:z-20 max-md:flex-nowrap max-md:px-4 max-md:py-2.5", !isOpen && !dirty && "max-md:hidden")}>
        {isOpen && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-9 max-md:size-11" aria-label="Weitere Aktionen" disabled={pending}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top">
              <DropdownMenuItem onSelect={() => submit(false)} disabled={!dirty}>
                <Save /> Zwischenspeichern
                <DropdownMenuShortcut>⌘S</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                <Trash2 /> Löschen
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2 max-md:flex-1 max-md:flex-nowrap">
          {isOpen && (
            <Popover open={clarifyOpen} onOpenChange={setClarifyOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="max-md:h-11" aria-label={isClarify ? "Notiz ändern" : "Klärungsbedarf"} disabled={pending}>
                  <MessageCircleQuestion /> <span className="max-[400px]:sr-only">{isClarify ? "Notiz ändern" : "Klärungsbedarf"}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 space-y-3">
                <div className="space-y-1">
                  <p className="flex items-center gap-1 text-sm font-medium">
                    Was ist noch zu klären? <HelpHint id="klaerungsbedarf" />
                  </p>
                  <p className="text-xs text-muted-foreground">Der Beleg bleibt gesichert und zählt erst nach dem Verbuchen. Eine Kategorie brauchst du dafür nicht.</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CLARIFY_PRESETS.map((p) => (
                    <button key={p} type="button" onClick={() => setClarifyNote(p)} className="rounded-full border px-2.5 py-1 text-xs outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                      {p}
                    </button>
                  ))}
                </div>
                <Field data-invalid={!!err("clarifyNote") || undefined}>
                  <Textarea rows={2} value={clarifyNote} onChange={(e) => setClarifyNote(e.target.value)} placeholder="z. B. Privatanteil prüfen" aria-label="Was ist zu klären?" autoFocus />
                  {err("clarifyNote") && <FieldError>{err("clarifyNote")}</FieldError>}
                </Field>
                <div className="flex justify-end">
                  <Button size="sm" variant="outline" onClick={() => submit(false, { clarify: clarifyNote })} disabled={pending}>
                    {pending && <Spinner />} Markieren{nextInboxId ? " & weiter" : ""}
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          )}
          {isOpen ? (
            <Button onClick={() => submit(true)} className="max-md:h-11 max-md:flex-1" disabled={pending}>
              {pending ? <Spinner /> : <Check />} Verbuchen{nextInboxId ? " & weiter" : ""}
            </Button>
          ) : (
            <Button onClick={() => submit(false, { close: true })} className="max-md:h-11 max-md:flex-1" disabled={pending || !dirty}>
              {pending && <Spinner />} Speichern
            </Button>
          )}
        </div>
      </div>

      <ConfirmRequestDialog
        request={confirmReq?.request ?? null}
        pending={pending}
        onCancel={() => setConfirmReq(null)}
        onConfirm={() => confirmReq && submit(confirmReq.book, { clarify: confirmReq.clarify, close: confirmReq.close, confirmed: true })}
      />
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Beleg löschen?</AlertDialogTitle>
            <AlertDialogDescription>Der Beleg ist noch nicht verbucht. Die Datei und alles, was du eingetragen hast, wird entfernt. Unsicher, ob er dazugehört? Markier ihn lieber als Klärungsbedarf.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>
              Löschen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
