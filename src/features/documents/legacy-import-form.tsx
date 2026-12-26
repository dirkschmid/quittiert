"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, FileUp, Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { CustomerDialog } from "@/features/customers/customer-dialog";
import type { FieldErrors } from "@/lib/action-result";
import { parseDecimal } from "@/lib/calc";
import { formatCurrency } from "@/lib/format";
import { LEGACY_TAX_RATES, type LegacyItem, type LegacyKind, type LegacyStatus, MAX_LEGACY_PDF_BYTES } from "@/lib/legacy-import";
import { UNIT_CODES } from "@/lib/units";
import { cn } from "@/lib/utils";
import { CustomerCombobox } from "./editor/customer-combobox";
import { formatOnBlur } from "./editor/items-table";
import { quantityOnBlur } from "./editor/quote-steps";
import type { EditorCustomer } from "./queries";
import { importLegacyDocument } from "./legacy-import";
import { newItem } from "./types";

type Customer = Pick<EditorCustomer, "id" | "type" | "companyName" | "contactName" | "customerNumber" | "city" | "leitwegId">;
type Row = LegacyItem & { key: string };

const newRow = (): Row => {
  const { key, title, description, quantity, quantityMax, unitCode, unitPrice, estimate, taxRate } = newItem();
  return { key, title, description, quantity, quantityMax, unitCode, unitPrice, estimate, taxRate };
};
const STATUS: Record<LegacyKind, { value: LegacyStatus; label: string }[]> = {
  INVOICE: [
    { value: "OPEN", label: "Offen" },
    { value: "PAID", label: "Bezahlt" },
  ],
  QUOTE: [
    { value: "OPEN", label: "Offen" },
    { value: "ACCEPTED", label: "Angenommen" },
    { value: "REJECTED", label: "Abgelehnt" },
  ],
};
const empty = (type: LegacyKind) => ({ type, number: "", customerId: "", issueDate: "", dueDate: "", serviceDate: "", subject: "", status: "OPEN" as LegacyStatus, paidAt: "", bankOnOriginal: true });
type Draft = ReturnType<typeof empty>;

/** Am Handy Felder in Fingergröße (DESIGN_PRINCIPLES §7a) */
const TOUCH = "max-md:[&_[data-slot=input]]:h-11 max-md:[&_[data-slot=select-trigger]]:h-11! max-md:[&_[data-slot=toggle-group-item]]:h-11 max-md:[&_[role=combobox]]:h-11 max-md:[&_[data-slot=textarea]]:text-base";

/** Altbelege: von Hand erstellte, schon verschickte Rechnungen und Angebote mit Original-PDF. */
export function LegacyImportForm({ customers, initialType, smallBusiness }: { customers: Customer[]; initialType: LegacyKind; smallBusiness: boolean }) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => empty(initialType));
  const [items, setItems] = useState<Row[]>(() => [newRow()]);
  const [pdf, setPdf] = useState<File | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failed, setFailed] = useState(0);
  const [newCustomer, setNewCustomer] = useState(false);
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const isInvoice = draft.type === "INVOICE";

  // Nach einem Fehlschlag zum ersten Feld, an dem etwas fehlt
  useEffect(() => {
    if (failed) form.current?.querySelector<HTMLElement>("button[data-invalid], [aria-invalid=true]")?.focus();
  }, [failed]);

  const clear = (match: (key: string) => boolean) => setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !match(k))));
  const set = (v: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...v }));
    clear((k) => k in v);
  };
  const setItem = (index: number, v: Partial<LegacyItem>) => {
    setItems((all) => all.map((it, i) => (i === index ? { ...it, ...v } : it)));
    clear((k) => Object.keys(v).some((f) => k === `items.${index}.${f}`));
  };
  const setType = (type: LegacyKind) => {
    set({ type, status: "OPEN", paidAt: "" });
    // Unverbindlich gibt es nur im Angebot
    if (type === "INVOICE") setItems((all) => all.map((it) => ({ ...it, estimate: false, quantityMax: "" })));
    setErrors({});
  };
  const addItem = () => {
    const row = newRow();
    setItems((all) => [...all, row]);
    clear((k) => k === "items");
    requestAnimationFrame(() => document.getElementById(`f-title-${row.key}`)?.focus());
  };
  const removeItem = (index: number) => {
    setItems((all) => all.filter((_, i) => i !== index));
    clear((k) => k.startsWith("items"));
    requestAnimationFrame(() => document.getElementById("legacy-add")?.focus());
  };

  const submit = () =>
    start(async () => {
      const body = new FormData();
      for (const [k, v] of Object.entries(draft)) if (typeof v === "string") body.set(k, v);
      if (draft.bankOnOriginal) body.set("bankOnOriginal", "on");
      body.set("items", JSON.stringify(items));
      if (pdf) body.set("pdf", pdf);
      const res = await importLegacyDocument(body);
      if (res.ok && res.data) {
        toast.success(res.message);
        // Next hält verlassene Seiten samt Eingaben im Speicher
        setDraft(empty(initialType));
        setItems([newRow()]);
        setPdf(null);
        setErrors({});
        router.push(`/${res.data.type === "QUOTE" ? "angebote" : "rechnungen"}/${res.data.id}`);
      } else {
        setErrors(res.ok ? {} : (res.fieldErrors ?? {}));
        setFailed((n) => n + 1);
        toast.error(res.message);
      }
    });

  const sum = items.reduce((s, it) => s + (it.estimate ? 0 : parseDecimal(it.quantity) * parseDecimal(it.unitPrice)), 0);

  return (
    <>
      <form
        ref={form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className={cn("space-y-6 max-md:pb-16", TOUCH)}
      >
        <Card>
          <CardHeader>
            <CardTitle>Original-PDF</CardTitle>
            <CardDescription>Genau die Datei, die dein Kunde bekommen hat. quittiert bewahrt sie unverändert auf und zeigt sie später genau so an.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <PdfField
              file={pdf}
              error={errors.pdf?.[0]}
              onFile={(file) => {
                const problem = file.type && file.type !== "application/pdf" ? "Das ist keine PDF-Datei" : file.size > MAX_LEGACY_PDF_BYTES ? "PDF ist größer als 1,5 MB" : null;
                setPdf(problem ? null : file);
                clear((k) => k === "pdf");
                if (problem) setErrors((e) => ({ ...e, pdf: [problem] }));
              }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Angaben</CardTitle>
            <CardDescription>Trag alles so ein, wie es auf dem Original steht.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field className="sm:col-span-2">
              <FieldTitle>Art</FieldTitle>
              <Choice label="Art" options={[{ value: "INVOICE", label: "Rechnung" }, { value: "QUOTE", label: "Angebot" }]} value={draft.type} onChange={setType} />
            </Field>
            <Field data-invalid={!!errors.customerId || undefined} className="sm:col-span-2">
              <FieldTitle>Kunde</FieldTitle>
              <div className="flex gap-2 max-sm:flex-col">
                <div className="min-w-0 flex-1">
                  <CustomerCombobox customers={customers} value={draft.customerId || null} onSelect={(c) => set({ customerId: c.id })} invalid={!!errors.customerId} />
                </div>
                <Button type="button" variant="outline" className="h-9 text-foreground max-md:h-11" onClick={() => setNewCustomer(true)}>
                  <UserPlus /> Kunde anlegen
                </Button>
              </div>
              {errors.customerId && <FieldError>{errors.customerId[0]}</FieldError>}
            </Field>
            <TextField name="number" label={isInvoice ? "Rechnungsnummer" : "Angebotsnummer"} value={draft.number} onChange={(e) => set({ number: e.target.value })} errors={errors.number} autoComplete="off" placeholder={isInvoice ? "z. B. 2025-017" : "z. B. A-2025-04"} />
            <TextField name="subject" label="Betreff (optional)" value={draft.subject} onChange={(e) => set({ subject: e.target.value })} maxLength={200} />
            <TextField name="issueDate" type="date" label={isInvoice ? "Rechnungsdatum" : "Angebotsdatum"} value={draft.issueDate} onChange={(e) => set({ issueDate: e.target.value })} errors={errors.issueDate} />
            <TextField name="dueDate" type="date" label={isInvoice ? "Fällig am" : "Gültig bis"} value={draft.dueDate} onChange={(e) => set({ dueDate: e.target.value })} errors={errors.dueDate} />
            {isInvoice && <TextField name="serviceDate" type="date" label="Leistungsdatum (optional)" value={draft.serviceDate} onChange={(e) => set({ serviceDate: e.target.value })} errors={errors.serviceDate} fieldClassName="sm:col-start-1" />}
            <Field className="sm:col-span-2">
              <FieldTitle>Stand heute</FieldTitle>
              <Choice label="Stand heute" options={STATUS[draft.type]} value={draft.status} onChange={(status) => set({ status, paidAt: "" })} />
              {errors.status && <FieldError>{errors.status[0]}</FieldError>}
            </Field>
            {draft.status === "PAID" && <TextField name="paidAt" type="date" label="Bezahlt am" value={draft.paidAt} onChange={(e) => set({ paidAt: e.target.value })} errors={errors.paidAt} />}
            {isInvoice && (
              <label className="flex items-start gap-2.5 py-1 text-sm sm:col-span-2">
                <Checkbox checked={draft.bankOnOriginal} onCheckedChange={(on) => set({ bankOnOriginal: on === true })} className="mt-0.5" />
                <span>
                  Meine Bankverbindung steht auf der Rechnung
                  <span className="block text-muted-foreground">Hat sie gefehlt, nimm den Haken heraus.</span>
                </span>
              </label>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Positionen</CardTitle>
            <CardDescription>{smallBusiness ? "Preise wie auf dem Original." : "Preise netto, also ohne Umsatzsteuer."}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {items.map((it, i) => (
              <ItemFields key={it.key} item={it} index={i} errors={errors} quote={!isInvoice} smallBusiness={smallBusiness} onChange={(v) => setItem(i, v)} onRemove={items.length > 1 ? () => removeItem(i) : undefined} />
            ))}
            {errors.items && <FieldError>{errors.items[0]}</FieldError>}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <Button id="legacy-add" type="button" variant="outline" className="max-md:h-11" onClick={addItem}>
                <Plus /> Position
              </Button>
              <p className="text-sm">
                Summe{!smallBusiness && " netto"} <span className="num ml-2 text-lg font-semibold">{formatCurrency(sum)}</span>
              </p>
            </div>
          </CardContent>
        </Card>

        <p className="text-sm text-muted-foreground">{isInvoice ? "Danach lässt sich die Rechnung nicht mehr ändern. Ist etwas falsch, stornierst du sie." : "Danach lässt sich das Angebot nicht mehr ändern."} Vergleich die Summe deshalb kurz mit dem Original.</p>
        <div className="max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-md:z-20 max-md:border-t max-md:bg-background/95 max-md:px-3 max-md:py-2 max-md:backdrop-blur">
          <Button type="submit" disabled={pending} className="max-md:h-11 max-md:w-full">
            {pending && <Spinner />} {isInvoice ? "Rechnung übernehmen" : "Angebot übernehmen"}
          </Button>
        </div>
      </form>
      {/* Außerhalb des Formulars: Ein Absenden im Dialog stiege sonst über React bis hierher auf */}
      <CustomerDialog open={newCustomer} onOpenChange={setNewCustomer} customer={null} onSaved={(customerId) => set({ customerId })} />
    </>
  );
}

function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <ToggleGroup type="single" variant="outline" value={value} onValueChange={(v) => v && onChange(v as T)} className="w-full" aria-label={label}>
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} className="flex-1">
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** Datei wählen oder hineinziehen; gewählt steht der Name da */
function PdfField({ file, error, onFile }: { file: File | null; error?: string; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
        }}
        data-invalid={!!error || undefined}
        aria-describedby={error ? "legacy-pdf-error" : undefined}
        className={cn("flex w-full items-center gap-4 rounded-xl border-2 border-dashed px-5 py-4 text-left outline-none hover:border-ring hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring/50 data-invalid:border-destructive", dragging && "border-brand bg-brand/5")}
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-background">{file ? <FileText className="size-4" /> : <FileUp className="size-4 text-muted-foreground" />}</span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold break-words">{file ? file.name : dragging ? "Jetzt loslassen" : <><span className="md:hidden">PDF auswählen</span><span className="max-md:hidden">Zieh das PDF hierher oder klick zum Auswählen</span></>}</span>
          <span className="block text-sm text-muted-foreground">{file ? "Andere Datei wählen" : "Höchstens 1,5 MB"}</span>
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="application/pdf"
        aria-label="Original-PDF"
        hidden
        onChange={(e) => {
          if (e.target.files?.[0]) onFile(e.target.files[0]);
          e.target.value = "";
        }}
      />
      {error && <FieldError id="legacy-pdf-error">{error}</FieldError>}
    </div>
  );
}

function ItemFields({ item, index, errors, quote, smallBusiness, onChange, onRemove }: { item: Row; index: number; errors: FieldErrors; quote: boolean; smallBusiness: boolean; onChange: (v: Partial<LegacyItem>) => void; onRemove?: () => void }) {
  const [described, setDescribed] = useState(false);
  const id = (field: string) => `f-${field}-${item.key}`;
  const err = (field: keyof LegacyItem) => errors[`items.${index}.${field}`];
  const text = (field: "title" | "quantity" | "quantityMax" | "unitPrice") => ({ name: `${field}-${item.key}`, value: item[field], errors: err(field), onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange({ [field]: e.target.value }) });
  return (
    <div role="group" aria-label={`Position ${index + 1}`} className="space-y-4 not-first:border-t not-first:pt-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">Position {index + 1}</p>
        {onRemove && (
          <Button type="button" variant="outline" size="icon" className="max-md:size-11" aria-label={`Position ${index + 1} entfernen`} onClick={onRemove}>
            <Trash2 />
          </Button>
        )}
      </div>
      <TextField {...text("title")} label="Bezeichnung" />
      <div className={cn("grid grid-cols-2 items-start gap-4", smallBusiness ? "sm:grid-cols-3" : "sm:grid-cols-4")}>
        <TextField {...text("quantity")} label="Menge" inputMode="decimal" numeric onBlur={(e) => onChange({ quantity: quantityOnBlur(e.target.value) })} />
        <Field data-invalid={!!err("unitCode") || undefined}>
          <FieldLabel htmlFor={id("unit")}>Einheit</FieldLabel>
          <Select value={item.unitCode} onValueChange={(unitCode) => onChange({ unitCode })}>
            <SelectTrigger id={id("unit")} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(UNIT_CODES).map(([code, u]) => (
                <SelectItem key={code} value={code}>
                  {u.long}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <TextField {...text("unitPrice")} label="Einzelpreis in €" inputMode="decimal" numeric placeholder="0,00" onBlur={(e) => onChange({ unitPrice: formatOnBlur(e.target.value, 2) })} fieldClassName={smallBusiness ? "max-sm:col-span-2" : undefined} />
        {!smallBusiness && (
          <Field>
            <FieldLabel htmlFor={id("tax")}>Umsatzsteuer</FieldLabel>
            <Select value={item.taxRate} onValueChange={(taxRate) => onChange({ taxRate })}>
              <SelectTrigger id={id("tax")} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEGACY_TAX_RATES.map((rate) => (
                  <SelectItem key={rate} value={rate}>
                    {rate} %
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
      </div>
      {quote && (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <Switch checked={item.estimate} onCheckedChange={(estimate) => onChange({ estimate, quantityMax: "" })} />
          <span>
            Unverbindlich <span className="block text-muted-foreground">Option oder Schätzung, zählt nicht zur Summe</span>
          </span>
        </label>
      )}
      {quote && item.estimate && (
        <TextField {...text("quantityMax")} label="Menge bis (optional)" inputMode="decimal" numeric placeholder="z. B. 7, wenn 5 bis 7 dasteht" onBlur={(e) => e.target.value.trim() && onChange({ quantityMax: quantityOnBlur(e.target.value) })} />
      )}
      {described ? (
        <Field>
          <FieldLabel htmlFor={id("description")}>Beschreibung</FieldLabel>
          <Textarea id={id("description")} rows={2} autoFocus value={item.description} onChange={(e) => onChange({ description: e.target.value })} />
          <FieldDescription>Steht klein unter der Bezeichnung.</FieldDescription>
        </Field>
      ) : (
        <Button type="button" variant="outline" size="sm" className="max-md:h-11" onClick={() => setDescribed(true)}>
          <Plus /> Beschreibung
        </Button>
      )}
    </div>
  );
}
