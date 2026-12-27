"use client";

import { clearFieldError } from "@/hooks/use-field-errors";
import { useState, useTransition } from "react";
import { Building2, CheckCircle2, Landmark, TriangleAlert, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Disclosure } from "@/components/disclosure";
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { salutationFor } from "@/lib/address-form";
import { DOC_LANGUAGES } from "@/lib/doc-i18n";
import { AddressFormField } from "@/features/documents/editor/address-form-field";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TextField } from "@/components/form/text-field";
import type { FieldErrors } from "@/lib/action-result";
import { isLeitwegChecksumValid, isLeitwegFormat } from "@/lib/validation";
import { saveCustomer } from "./actions";
import type { CustomerRow } from "./queries";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = neuer Kunde */
  customer: CustomerRow | null;
  /** Nach dem Speichern, etwa um einen neuen Kunden gleich auszuwählen */
  onSaved?: (id: string) => void;
};

function LeitwegStatus({ value }: { value: string }) {
  if (!value.trim()) return null;
  if (!isLeitwegFormat(value))
    return (
      <span className="inline-flex items-center gap-1 text-xs text-status-overdue">
        <TriangleAlert className="size-3" /> Format ungültig
      </span>
    );
  if (!isLeitwegChecksumValid(value))
    return (
      <span className="inline-flex items-center gap-1 text-xs text-status-open">
        <TriangleAlert className="size-3" /> Prüfziffer prüfen
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-xs text-status-paid">
      <CheckCircle2 className="size-3" /> Gültig
    </span>
  );
}

/**
 * Kunde anlegen oder bearbeiten. Wie alle Formulare für Einträge ein Dialog in der Mitte (DESIGN_PRINCIPLES §1a);
 * Kopf und Fuß bleiben stehen, nur der Inhalt scrollt.
 */
export function CustomerDialog({ open, onOpenChange, customer, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        {/* key erzwingt frische Formularwerte beim Wechsel des Kunden */}
        <CustomerForm key={customer?.id ?? "new"} customer={customer} onSaved={onSaved} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** Felder, die der Server zusammen prüft (schema.ts): PLZ, USt-IdNr. und Leitweg-ID je nach Land */
const LINKED = { countryCode: ["zip", "vatId", "reverseCharge", "leitwegId"], reverseCharge: ["vatId"] };

function CustomerForm({ customer, onSaved, onDone }: { customer: CustomerRow | null; onSaved?: Props["onSaved"]; onDone: () => void }) {
  const c = customer;
  const [form, setForm] = useState<"SIE" | "DU">(c?.addressForm === "DU" ? "DU" : "SIE");
  const [contact, setContact] = useState(c?.contactName ?? "");
  const [lang, setLang] = useState<"DE" | "EN">(c?.language === "EN" ? "EN" : "DE");
  const [type, setType] = useState<"COMPANY" | "PERSON">(c?.type ?? "COMPANY");
  const [leitweg, setLeitweg] = useState(c?.leitwegId ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();
  const err = (n: string) => errors[n];

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("type", type);
    fd.set("addressForm", form);
    startTransition(async () => {
      const res = await saveCustomer(c?.id ?? null, fd);
      if (res.ok) {
        toast.success(res.message);
        if (res.data) onSaved?.(res.data.id);
        onDone();
      } else {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.message);
      }
    });
  };

  return (
    <form onSubmit={onSubmit} onChange={clearFieldError(setErrors, LINKED)} noValidate className="flex max-h-[calc(100dvh-2rem)] min-h-0 flex-col">
      <DialogHeader className="border-b px-6 pt-6 pb-4">
        <DialogTitle>{c ? (c.companyName ?? c.contactName) : "Neuer Kunde"}</DialogTitle>
        <DialogDescription>
          {c ? (
            <span className="num">Kundennummer {c.customerNumber}</span>
          ) : (
            "Name und Anschrift reichen. Die Kundennummer wird automatisch vergeben."
          )}
        </DialogDescription>
      </DialogHeader>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6">
        <ToggleGroup
          type="single"
          variant="outline"
          value={type}
          onValueChange={(v) => v && setType(v as "COMPANY" | "PERSON")}
          className="w-full"
          aria-label="Kundentyp"
        >
          <ToggleGroupItem value="COMPANY" className="flex-1 gap-2">
            <Building2 className="size-4" /> Firma
          </ToggleGroupItem>
          <ToggleGroupItem value="PERSON" className="flex-1 gap-2">
            <User className="size-4" /> Privatperson
          </ToggleGroupItem>
        </ToggleGroup>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
          {type === "COMPANY" && (
            <TextField name="companyName" label="Firmenname" required defaultValue={c?.companyName ?? ""} errors={err("companyName")} fieldClassName="sm:col-span-6" autoFocus={!c} />
          )}
          <TextField
            name="contactName"
            label={type === "COMPANY" ? "Ansprechpartner" : "Vor- und Nachname"}
            required={type === "PERSON"}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            errors={err("contactName")}
            fieldClassName="sm:col-span-4"
          />
          <TextField
            name="shortCode"
            label="Kürzel"
            numeric
            maxLength={6}
            placeholder="auto"
            defaultValue={c?.shortCode ?? ""}
            errors={err("shortCode")}
            className="uppercase"
            fieldClassName="sm:col-span-2"
          />
          <TextField name="email" type="email" label="E-Mail" defaultValue={c?.email ?? ""} errors={err("email")} fieldClassName="sm:col-span-3" />
          <TextField name="phone" type="tel" label="Telefon" numeric defaultValue={c?.phone ?? ""} errors={err("phone")} fieldClassName="sm:col-span-3" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
          <AddressFormField id="f" value={form} onChange={setForm} className="sm:col-span-3" />
          <TextField
            name="salutation"
            label="Eigene Anrede (optional)"
            maxLength={200}
            placeholder={salutationFor(contact, lang, form)}
            defaultValue={c?.salutation ?? ""}
            errors={err("salutation")}
            fieldClassName="sm:col-span-3"
          />
          <p className="text-sm text-muted-foreground sm:col-span-6">Gilt für neue Angebote, Rechnungen, E-Mails und Zahlungserinnerungen. Ohne eigene Anrede steht dort der graue Text.</p>
        </div>

        <Separator />

        <FieldSet>
          <FieldLegend variant="label">Rechnungsanschrift</FieldLegend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
            <TextField name="street" label="Straße & Hausnummer" defaultValue={c?.street ?? ""} errors={err("street")} fieldClassName="sm:col-span-6" />
            <TextField name="zip" label="PLZ" numeric defaultValue={c?.zip ?? ""} errors={err("zip")} fieldClassName="sm:col-span-2" />
            <TextField name="city" label="Ort" defaultValue={c?.city ?? ""} errors={err("city")} fieldClassName="sm:col-span-3" />
            <TextField name="countryCode" label="Land" maxLength={2} defaultValue={c?.countryCode ?? "DE"} errors={err("countryCode")} className="uppercase" fieldClassName="sm:col-span-1" />
          </div>
        </FieldSet>

        <Disclosure
          title="Steuer & E-Rechnung"
          icon={Landmark}
          summary={
            [
              c?.language === "EN" && "Englisch",
              c?.reverseCharge && "Reverse Charge",
              leitweg.trim() && `Leitweg-ID ${leitweg.trim()}`,
              c?.vatId,
              c?.paymentTermDays != null && `${c.paymentTermDays} Tage Ziel`,
            ]
              .filter(Boolean)
              .join(" · ") || "Standard"
          }
          forceOpen={!!(err("vatId") || err("leitwegId") || err("paymentTermDays") || err("reverseCharge"))}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
            <Field className="sm:col-span-3">
              <FieldLabel htmlFor="f-language">Dokumentsprache</FieldLabel>
              <Select name="language" value={lang} onValueChange={(v) => setLang(v as "DE" | "EN")}>
                <SelectTrigger id="f-language" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOC_LANGUAGES.map((l) => (
                    <SelectItem key={l.value} value={l.value}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>Angebote, Rechnungen und E-Mail-Text in dieser Sprache.</FieldDescription>
            </Field>
            {type === "COMPANY" && (
              <Field className="sm:col-span-3" data-invalid={!!err("reverseCharge") || undefined}>
                <FieldLabel htmlFor="f-reverseCharge">EU Reverse Charge</FieldLabel>
                <div className="flex h-9 items-center gap-2">
                  <Switch id="f-reverseCharge" name="reverseCharge" defaultChecked={!!c?.reverseCharge} />
                  <span className="text-sm text-muted-foreground">0 %, Steuer schuldet der Kunde</span>
                </div>
                {err("reverseCharge") ? <FieldError>{err("reverseCharge")![0]}</FieldError> : <FieldDescription>Für Geschäftskunden im EU-Ausland mit USt-IdNr.</FieldDescription>}
              </Field>
            )}
            {type === "COMPANY" && (
              <TextField
                name="vatId"
                label="USt-IdNr."
                numeric
                placeholder="DE123456789"
                defaultValue={c?.vatId ?? ""}
                errors={err("vatId")}
                className="uppercase"
                description="Pflicht bei Reverse Charge (EU)."
                fieldClassName="sm:col-span-3"
              />
            )}
            <TextField
              name="paymentTermDays"
              type="number"
              min={0}
              max={365}
              label="Zahlungsziel (Tage)"
              numeric
              placeholder="Standard"
              defaultValue={c?.paymentTermDays ?? ""}
              errors={err("paymentTermDays")}
              description="Leer = Firmen-Standard."
              fieldClassName={type === "COMPANY" ? "sm:col-span-3" : "sm:col-span-6"}
            />

            <div className="sm:col-span-6">
              <p className="mb-3 text-xs text-muted-foreground">
                Behörden und andere öffentliche Auftraggeber verlangen eine <span className="font-medium text-foreground">XRechnung</span> mit Leitweg-ID. Trag sie hier einmal ein, dann landet sie automatisch auf jeder Rechnung.
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field data-invalid={!!err("leitwegId") || undefined}>
                  <div className="flex items-center justify-between gap-2">
                    <FieldLabel htmlFor="f-leitwegId">Standard-Leitweg-ID</FieldLabel>
                    <LeitwegStatus value={leitweg} />
                  </div>
                  <Input
                    id="f-leitwegId"
                    name="leitwegId"
                    value={leitweg}
                    onChange={(e) => setLeitweg(e.target.value)}
                    placeholder="04011000-12345-03"
                    className="num uppercase"
                    aria-invalid={!!err("leitwegId") || undefined}
                  />
                  {err("leitwegId") ? <FieldError>{err("leitwegId")![0]}</FieldError> : null}
                </Field>
                <Field>
                  <FieldLabel htmlFor="f-buyerReference">Käuferreferenz</FieldLabel>
                  <Input
                    id="f-buyerReference"
                    name="buyerReference"
                    defaultValue={c?.buyerReference ?? ""}
                    placeholder={leitweg ? "Leitweg-ID wird verwendet" : "z. B. Kostenstelle"}
                    disabled={!!leitweg.trim()}
                  />
                  <FieldDescription>Nur ohne Leitweg-ID.</FieldDescription>
                </Field>
              </div>
            </div>
          </div>
        </Disclosure>

        <Disclosure title="Interne Notizen" summary={c?.notes ? c.notes.slice(0, 48) : "leer"}>
          <Textarea id="f-notes" name="notes" rows={3} defaultValue={c?.notes ?? ""} placeholder="Sieht nur dein Team, nie der Kunde" aria-label="Interne Notizen" />
        </Disclosure>
      </div>

      <div className="flex justify-end gap-2 border-t px-6 py-4 action-row">
        <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
          Abbrechen
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Spinner />}
          {c ? "Speichern" : "Kunde anlegen"}
        </Button>
      </div>
    </form>
  );
}
