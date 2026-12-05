"use client";

import { useState } from "react";
import { BadgePercent, Receipt } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { HelpHint } from "@/components/help/help-hint";
import type { HelpId } from "@/lib/help";

type Method = "IST" | "SOLL";
type VatPeriod = "MONTHLY" | "QUARTERLY";

/** „Woher weiß ich das?“: ein kurzer Satz unter jeder Frage, Details im Hilfe-Panel. */
function Source({ children, help }: { children: React.ReactNode; help: HelpId }) {
  return (
    <p className="flex items-start gap-1 text-xs text-muted-foreground">
      <span>
        <span className="font-medium text-foreground/80">Woher weiß ich das?</span> {children}
      </span>
      <HelpHint id={help} className="-mt-0.5" />
    </p>
  );
}

const card =
  "flex min-w-0 items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring/60 data-[state=checked]:border-foreground data-[state=checked]:bg-accent/40";

/**
 * Besteuerungsstatus: Kleinunternehmer (§ 19 UStG) oder Regelbesteuerung mit Ist-/Soll-Versteuerung.
 * Schreibt dieselben Formularfelder wie vorher (isSmallBusiness, taxationMethod, vatPeriod, vatDeadlineExtension).
 * Bereits festgeschriebene Rechnungen behalten ihren Status (Snapshot am Dokument).
 */
export function TaxProfileField({
  smallBusiness: initialSmallBusiness,
  method: initialMethod,
  vatPeriod: initialVatPeriod,
  deadlineExtension: initialExtension = false,
  onChange,
}: {
  smallBusiness: boolean;
  method: Method;
  vatPeriod: VatPeriod;
  deadlineExtension?: boolean;
  onChange: () => void;
}) {
  const [smallBusiness, setSmallBusiness] = useState(initialSmallBusiness);
  const [method, setMethod] = useState<Method>(initialMethod);
  const [vatPeriod, setVatPeriod] = useState<VatPeriod>(initialVatPeriod);
  const [extension, setExtension] = useState(initialExtension);

  return (
    <div className="grid gap-4 sm:col-span-6">
      {smallBusiness && <input type="hidden" name="isSmallBusiness" value="on" />}
      <input type="hidden" name="taxationMethod" value={method} />
      <input type="hidden" name="vatPeriod" value={vatPeriod} />
      {!smallBusiness && extension && <input type="hidden" name="vatDeadlineExtension" value="on" />}

      <Source help="kleinunternehmer">Du hast es im Fragebogen zur steuerlichen Erfassung angekreuzt. Grenzen: 25.000 € Umsatz im Vorjahr, 100.000 € im laufenden Jahr.</Source>
      <RadioGroup.Root
        value={smallBusiness ? "small" : "regular"}
        onValueChange={(v) => {
          setSmallBusiness(v === "small");
          onChange();
        }}
        aria-label="Besteuerungsstatus"
        className="grid grid-cols-1 gap-3 md:grid-cols-2"
      >
        <RadioGroup.Item value="small" className={card}>
          <Receipt className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0">
            <span className="block font-medium">Kleinunternehmer</span>
            <span className="mt-1 block text-sm text-muted-foreground">
              Rechnungen ohne Umsatzsteuer, mit Pflichthinweis. Keine Voranmeldung, kein Vorsteuerabzug.
            </span>
          </span>
        </RadioGroup.Item>
        <RadioGroup.Item value="regular" className={card}>
          <BadgePercent className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0">
            <span className="block font-medium">Regelbesteuerung</span>
            <span className="mt-1 block text-sm text-muted-foreground">Rechnungen mit 19 % oder 7 % Umsatzsteuer, Voranmeldung ans Finanzamt, Vorsteuerabzug.</span>
          </span>
        </RadioGroup.Item>
      </RadioGroup.Root>

      {!smallBusiness && (
        <div className="grid grid-cols-1 gap-4 rounded-xl border bg-muted/30 p-4 sm:grid-cols-6">
          <div className="grid gap-2 sm:col-span-4">
            <span className="text-sm font-medium">Wann wird die Umsatzsteuer fällig?</span>
            <RadioGroup.Root
              value={method}
              onValueChange={(v) => {
                setMethod(v as Method);
                onChange();
              }}
              aria-label="Versteuerungsart"
              className="grid grid-cols-1 gap-2 sm:grid-cols-2"
            >
              {(
                [
                  { value: "IST", label: "Ist-Versteuerung", hint: "Wenn das Geld eingeht (bei Freelancern üblich)" },
                  { value: "SOLL", label: "Soll-Versteuerung", hint: "Schon mit dem Rechnungsdatum" },
                ] as const
              ).map((o) => (
                <RadioGroup.Item key={o.value} value={o.value} className={cn(card, "p-3")}>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{o.label}</span>
                    <span className="block text-xs text-muted-foreground">{o.hint}</span>
                  </span>
                </RadioGroup.Item>
              ))}
            </RadioGroup.Root>
            <Source help="ist-soll">Steht im Bescheid des Finanzamts zu deinem Fragebogen.</Source>
          </div>
          <div className="grid content-start gap-2 sm:col-span-2">
            <label htmlFor="f-vatPeriod" className="text-sm font-medium">
              Voranmeldung
            </label>
            <Select
              value={vatPeriod}
              onValueChange={(v) => {
                setVatPeriod(v as VatPeriod);
                onChange();
              }}
            >
              <SelectTrigger id="f-vatPeriod" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MONTHLY">Monatlich</SelectItem>
                <SelectItem value="QUARTERLY">Vierteljährlich</SelectItem>
              </SelectContent>
            </Select>
            <Source help="voranmeldung-zeitraum">Steht im Schreiben mit deiner Steuernummer.</Source>
          </div>
          <div className="flex items-start justify-between gap-4 sm:col-span-6">
            <div className="space-y-1">
              <label htmlFor="f-vatDeadlineExtension" className="text-sm font-medium">
                Dauerfristverlängerung
              </label>
              <p className="text-sm text-muted-foreground">Voranmeldung und Zahlung jeweils einen Monat später, zum Beispiel Januar erst am 10. März.</p>
              <Source help="dauerfristverlaengerung">Du hast sie in ELSTER beantragt. Ohne Antrag bleibt es aus.</Source>
            </div>
            <Switch
              id="f-vatDeadlineExtension"
              checked={extension}
              onCheckedChange={(v) => {
                setExtension(v);
                onChange();
              }}
            />
          </div>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Gilt für neue Angebote und Rechnungen. Festgeschriebene Rechnungen behalten den Status, mit dem sie ausgestellt wurden.
      </p>
    </div>
  );
}
