"use client";

import { clearFieldError } from "@/hooks/use-field-errors";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { FieldErrors } from "@/lib/action-result";
import { importLegacyDocument } from "./legacy-import";

const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

type Customer = { id: string; label: string };

/** Formular für Altbelege: von Hand erstellte, schon verschickte Rechnungen und Angebote mit Original-PDF. */
export function LegacyImportForm({ customers, initialType }: { customers: Customer[]; initialType: "INVOICE" | "QUOTE" }) {
  const router = useRouter();
  const [type, setType] = useState(initialType);
  const [status, setStatus] = useState("OPEN");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, start] = useTransition();
  const isInvoice = type === "INVOICE";

  const submit = (form: FormData) =>
    start(async () => {
      const res = await importLegacyDocument(form);
      if (res.ok && res.data) {
        toast.success(res.message);
        router.push(`/${res.data.type === "QUOTE" ? "angebote" : "rechnungen"}/${res.data.id}`);
      } else {
        setErrors(res.ok ? {} : (res.fieldErrors ?? {}));
        toast.error("Import nicht möglich", { description: res.message });
      }
    });

  const err = (k: string) => errors[k]?.map((m) => ({ message: m }));

  return (
    <form action={submit} onChange={clearFieldError(setErrors)} className="max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Beleg</CardTitle>
          <CardDescription>Die Nummer bleibt, wie sie auf dem Original steht. Sie muss nur eindeutig sein.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="type">Art</FieldLabel>
            <select
              id="type"
              name="type"
              className={SELECT_CLASS}
              value={type}
              onChange={(e) => (setType(e.target.value as typeof type), setStatus("OPEN"))}
            >
              <option value="INVOICE">Rechnung</option>
              <option value="QUOTE">Angebot</option>
            </select>
          </Field>
          <Field data-invalid={!!errors.number}>
            <FieldLabel htmlFor="number">Nummer laut Original</FieldLabel>
            <Input
              id="number"
              name="number"
              placeholder={isInvoice ? "20260901-2" : "ABC-A-20260929-1"}
              aria-invalid={!!errors.number}
              required
            />
            <FieldError errors={err("number")} />
          </Field>
          <Field data-invalid={!!errors.customerId} className="sm:col-span-2">
            <FieldLabel htmlFor="customerId">Kunde</FieldLabel>
            <select id="customerId" name="customerId" className={SELECT_CLASS} defaultValue="" required>
              <option value="" disabled>
                Kunde wählen
              </option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <FieldDescription>Fehlt der Kunde? Erst unter Kunden anlegen, dann hier importieren.</FieldDescription>
            <FieldError errors={err("customerId")} />
          </Field>
          <Field data-invalid={!!errors.issueDate}>
            <FieldLabel htmlFor="issueDate">{isInvoice ? "Rechnungsdatum" : "Angebotsdatum"}</FieldLabel>
            <Input id="issueDate" name="issueDate" type="date" aria-invalid={!!errors.issueDate} required />
            <FieldError errors={err("issueDate")} />
          </Field>
          <Field data-invalid={!!errors.dueDate}>
            <FieldLabel htmlFor="dueDate">{isInvoice ? "Fällig am" : "Gültig bis"}</FieldLabel>
            <Input id="dueDate" name="dueDate" type="date" aria-invalid={!!errors.dueDate} required />
            <FieldError errors={err("dueDate")} />
          </Field>
          {isInvoice && (
            <Field data-invalid={!!errors.serviceDate}>
              <FieldLabel htmlFor="serviceDate">Leistungsdatum</FieldLabel>
              <Input id="serviceDate" name="serviceDate" type="date" aria-invalid={!!errors.serviceDate} />
              <FieldError errors={err("serviceDate")} />
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor="subject">Betreff (optional)</FieldLabel>
            <Input id="subject" name="subject" maxLength={200} />
          </Field>
          <Field data-invalid={!!errors.status}>
            <FieldLabel htmlFor="status">Status</FieldLabel>
            <select id="status" name="status" className={SELECT_CLASS} value={status} onChange={(e) => setStatus(e.target.value)}>
              {isInvoice ? (
                <>
                  <option value="OPEN">Offen</option>
                  <option value="PAID">Bezahlt</option>
                </>
              ) : (
                <>
                  <option value="OPEN">Gesendet</option>
                  <option value="ACCEPTED">Angenommen</option>
                  <option value="REJECTED">Abgelehnt</option>
                </>
              )}
            </select>
            <FieldError errors={err("status")} />
          </Field>
          {isInvoice && status === "PAID" && (
            <Field data-invalid={!!errors.paidAt}>
              <FieldLabel htmlFor="paidAt">Bezahlt am</FieldLabel>
              <Input id="paidAt" name="paidAt" type="date" aria-invalid={!!errors.paidAt} required />
              <FieldError errors={err("paidAt")} />
            </Field>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Positionen</CardTitle>
          <CardDescription>
            Eine Zeile je Position: Titel | Menge | Einheit | Einzelpreis | Beschreibung (optional). Einheiten: h, Tag, Stk, pauschal.
            {!isInvoice &&
              " Ein ~ vor dem Titel macht die Position unverbindlich (Option oder Richtwert, zählt nicht zur Summe). Spannen wie 11-17 sind dort erlaubt."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Field data-invalid={!!errors.itemsText}>
            <Textarea
              name="itemsText"
              rows={8}
              className="font-mono text-sm"
              placeholder={
                isInvoice
                  ? "Webentwicklung: Wiederherstellung der Website | 2 | h | 100,00"
                  : "Grundpaket | 28,5 | h | 100,00\n~O1 Mobiltaugliche Darstellung | 6 | h | 100,00"
              }
              aria-invalid={!!errors.itemsText}
              required
            />
            <FieldError errors={err("itemsText")} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Original-PDF</CardTitle>
          <CardDescription>
            Wird unverändert archiviert (SHA-256) und später genau so ausgeliefert. Es wird nichts neu erzeugt.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field data-invalid={!!errors.pdf}>
            <Input name="pdf" type="file" accept="application/pdf" aria-invalid={!!errors.pdf} required />
            <FieldError errors={err("pdf")} />
          </Field>
          {isInvoice && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="bankOnOriginal" defaultChecked className="mt-0.5 size-4" />
              <span>
                Bankverbindung stand auf dem Original
                <span className="block text-muted-foreground">
                  Hat sie gefehlt (wie bei einer später stornierten Rechnung), Haken entfernen.
                </span>
              </span>
            </label>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending && <Spinner />} Altbeleg importieren
        </Button>
        <p className="text-sm text-muted-foreground">Danach ist der Beleg festgeschrieben. Korrekturen laufen über Storno.</p>
      </div>
    </form>
  );
}
