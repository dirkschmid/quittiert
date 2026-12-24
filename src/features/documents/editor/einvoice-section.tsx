"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDate } from "@/lib/format";
import { isLeitwegChecksumValid, isLeitwegFormat } from "@/lib/validation";
import { PAYMENT_MEANS } from "../schema";
import type { DocumentDraft } from "../types";

type SetDraft = <K extends keyof DocumentDraft>(key: K, value: DocumentDraft[K]) => void;

/** Wo ein Feld erscheint: auf der Rechnung (PDF) oder nur in der XML-Datei der E-Rechnung */
const WHERE = { pdf: "auf der Rechnung", xml: "nur E-Rechnung" } as const;

function F({ label, where, hint, children, id }: { label: string; where: keyof typeof WHERE; hint?: string; children: React.ReactNode; id: string }) {
  return (
    <Field>
      <FieldLabel htmlFor={id} className="flex items-center justify-between gap-2">
        <span>{label}</span>
        <span className="text-xs font-normal text-muted-foreground">{WHERE[where]}</span>
      </FieldLabel>
      {children}
      {hint && <FieldDescription className="text-xs">{hint}</FieldDescription>}
    </Field>
  );
}

export const leitwegState = (lw: string) => (!lw.trim() ? null : !isLeitwegFormat(lw.trim()) ? "invalid" : isLeitwegChecksumValid(lw.trim()) ? "ok" : "checksum");

/**
 * Angaben für E-Rechnung und Zuordnung beim Kunden, gruppiert nach „Angaben des Kunden“ und „Zahlung“.
 * Die Leitweg-ID (nur öffentliche Auftraggeber) erscheint erst, wenn der Kunde eine hat oder man sie einträgt.
 */
export function EInvoiceFields({ draft, set, customerHasLeitweg }: { draft: DocumentDraft; set: SetDraft; customerHasLeitweg: boolean }) {
  const lw = draft.leitwegId.trim();
  const lwState = leitwegState(lw);
  const [showLeitweg, setShowLeitweg] = useState(false);
  const leitwegVisible = showLeitweg || !!lw || customerHasLeitweg;

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <h3 className="text-sm font-medium">Angaben des Kunden</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <F id="po-ref" label="Bestellnummer" where="pdf">
            <Input id="po-ref" value={draft.purchaseOrderReference} onChange={(e) => set("purchaseOrderReference", e.target.value)} placeholder="falls der Kunde eine nennt" className="num" />
          </F>
          <F
            id="buyer-ref"
            label="Referenz des Kunden"
            where="xml"
            hint={lw ? "Wird durch die Leitweg-ID ersetzt" : `z. B. Kostenstelle. Leer: ${draft.purchaseOrderReference.trim() ? "Bestellnummer" : draft.buyer.customerNumber.trim() ? "Kundennummer" : "Rechnungsnummer"}`}
          >
            <Input id="buyer-ref" value={draft.buyerReference} onChange={(e) => set("buyerReference", e.target.value)} disabled={!!lw} />
          </F>
          <F id="contract-ref" label="Vertragsnummer" where="xml">
            <Input id="contract-ref" value={draft.contractReference} onChange={(e) => set("contractReference", e.target.value)} className="num" />
          </F>
          {leitwegVisible ? (
            <F
              id="leitweg"
              label="Leitweg-ID"
              where="pdf"
              hint={lwState === "invalid" ? "Das Format passt nicht, z. B. 04011000-12345-03" : lwState === "checksum" ? "Prüfziffer stimmt nicht, bitte noch einmal vergleichen" : "Von Behörden und anderen öffentlichen Auftraggebern"}
            >
              <Input
                id="leitweg"
                value={draft.leitwegId}
                onChange={(e) => set("leitwegId", e.target.value.toUpperCase())}
                placeholder="04011000-12345-03"
                className="num"
                aria-invalid={lwState === "invalid" || undefined}
              />
            </F>
          ) : (
            <div className="flex items-end">
              <Button type="button" variant="outline" size="sm" className="h-auto min-h-8 py-1 text-left whitespace-normal" onClick={() => setShowLeitweg(true)}>
                Öffentlicher Auftraggeber? Leitweg-ID eintragen
              </Button>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-sm font-medium">Zahlung</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <F id="pay-means" label="Zahlungsart" where="xml">
            <Select value={draft.paymentMeansCode} onValueChange={(v) => set("paymentMeansCode", v)}>
              <SelectTrigger id="pay-means" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_MEANS.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </F>
          <F id="pay-ref" label="Verwendungszweck" where="xml" hint="Leer: Rechnungsnummer">
            <Input id="pay-ref" value={draft.paymentReference} onChange={(e) => set("paymentReference", e.target.value)} className="num" />
          </F>
          <F id="pay-terms" label="Zahlungsbedingungen" where="xml">
            <Input
              id="pay-terms"
              value={draft.paymentTermsText}
              onChange={(e) => set("paymentTermsText", e.target.value)}
              placeholder={draft.dueDate ? `Zahlbar bis ${formatDate(draft.dueDate)} ohne Abzug.` : "z. B. 14 Tage netto"}
            />
          </F>
          <F id="sales-ref" label="Deine Auftragsnummer" where="xml">
            <Input id="sales-ref" value={draft.salesOrderReference} onChange={(e) => set("salesOrderReference", e.target.value)} className="num" />
          </F>
        </div>
      </section>
    </div>
  );
}
