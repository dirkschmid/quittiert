"use client";

import { clearFieldError } from "@/hooks/use-field-errors";
import { useRef, useState, useTransition } from "react";
import { ROUNDING_MODE_LABELS, ROUNDING_MODES, ROUNDING_STEPS } from "@/lib/time-rounding";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Disclosure } from "@/components/disclosure";
import { Spinner } from "@/components/ui/spinner";
import { FormSection } from "@/components/form/form-section";
import { TextField } from "@/components/form/text-field";
import type { FieldErrors } from "@/lib/action-result";
import { formatIban } from "@/lib/validation";
import { saveCompanySettings } from "./actions";
import type { SettingsSection } from "./schema";
import { useUnsavedChanges } from "@/components/unsaved-changes";
import { TaxProfileField } from "./tax-profile-field";
import { TaxReserveField } from "./tax-reserve-field";
import { WorkProfileFields, type WorkProfile } from "@/features/setup/work-profile-fields";
import { HelpHint } from "@/components/help/help-hint";
import { Switch } from "@/components/ui/switch";
import { NumberingFields } from "./numbering-fields";
import { DEFAULT_NUMBER_TEMPLATES } from "@/lib/number-format";
import type { CompanySettingsData } from "./queries";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TAX_STATES } from "@/lib/elster/tax-number";

const rateInput = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rate = (v: number) => `${rateInput(v)} €`;

/**
 * Ein Bereich der Firmeneinstellungen je Seite. Jede Seite schickt und speichert nur ihre eigenen Felder.
 * „Unternehmen“ bündelt, was auf der Rechnung steht: Dorthin führen alle Hinweise auf fehlende Pflichtangaben.
 */
export function CompanySettingsForm({ settings, section }: { settings: CompanySettingsData | null; section: SettingsSection }) {
  const [version, setVersion] = useState(0);
  // Nach dem Speichern und Verwerfen baut sich das Formular aus dem gespeicherten Stand neu auf. form.reset() reicht nicht:
  // Schalter und Auswahlen sprängen auf den Stand beim Öffnen der Seite, eigene Felder (Rücklage, Nummern) gar nicht zurück
  return <SectionForm key={`${version}-${settings?.updatedAt.getTime() ?? 0}`} settings={settings} section={section} onDiscard={() => setVersion((v) => v + 1)} />;
}

function SectionForm({ settings, section, onDiscard }: { settings: CompanySettingsData | null; section: SettingsSection; onDiscard: () => void }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dirty, setDirty] = useState(false);
  // Gespeichert, aber das Formular ist noch nicht neu aufgebaut
  const [stored, setStored] = useState(false);
  const markDirty = () => {
    setDirty(true);
    setStored(false);
  };
  const [pending, startTransition] = useTransition();
  const s = settings;
  const [advanced, setAdvanced] = useState(!!s?.advancedFeatures);
  const [work, setWork] = useState<WorkProfile>({ usesTime: s?.usesTime ?? true, usesProjects: s?.usesProjects ?? true, usesTrips: s?.usesTrips ?? true, usesRecurring: s?.usesRecurring ?? true });
  const [structured, setStructured] = useState(!!s?.quoteStartStructured);
  const [english, setEnglish] = useState(!!s?.documentsEnglish);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    startTransition(async () => {
      await store();
    });
  };
  const store = async () => {
    const res = await saveCompanySettings(section, new FormData(formRef.current!));
    if (res.ok) {
      setErrors({});
      // Die Leiste bleibt, bis der gespeicherte Stand da ist und das Formular neu aufbaut; nachfragen muss niemand mehr
      setStored(true);
      toast.success(res.message);
    } else {
      const fieldErrors = res.fieldErrors ?? {};
      setErrors(fieldErrors);
      // Fehler ohne sichtbares Feld (z. B. Switches) zumindest im Toast nennen
      const form = formRef.current;
      const unshown = Object.entries(fieldErrors)
        .filter(([name]) => !form?.querySelector(`#f-${name}-error`) && !form?.querySelector(`input[name="${name}"]:not([type=hidden])`))
        .map(([, msgs]) => msgs?.[0]);
      toast.error(res.message, { description: unshown.filter(Boolean).join(" · ") || undefined });
      const first = Object.keys(fieldErrors)[0];
      if (first) form?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    }
    return res.ok;
  };
  useUnsavedChanges(dirty && !stored, { save: store, discard: onDiscard });

  const err = (name: string) => errors[name];

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      onChange={(e) => {
        markDirty();
        clearFieldError(setErrors)(e);
      }}
      className="space-y-8 pb-24"
      noValidate
    >
      {section === "unternehmen" && (
        <>
          <FormSection title="Unternehmen" description="So erscheinst du als Absender auf Angeboten und Rechnungen.">
            <TextField name="companyName" label="Firmenname" required defaultValue={s?.companyName} errors={err("companyName")} fieldClassName="sm:col-span-4" />
            <TextField name="legalForm" label="Rechtsform" placeholder="GmbH, UG, e. K. …" defaultValue={s?.legalForm ?? ""} errors={err("legalForm")} description="Leer oder e. K.: Kundentexte mit „ich“, Firma: mit „wir“." fieldClassName="sm:col-span-2" />
            <TextField name="ownerName" label="Inhaber / Geschäftsführung" defaultValue={s?.ownerName ?? ""} errors={err("ownerName")} description="Bei GmbH und UG gehört der Name in die Fußzeile." fieldClassName="sm:col-span-6" />
          </FormSection>

          <FormSection title="Anschrift & Kontakt" description="Die vollständige Anschrift muss auf jeder Rechnung stehen.">
            <TextField name="street" label="Straße & Hausnummer" required defaultValue={s?.street} errors={err("street")} fieldClassName="sm:col-span-6" />
            <TextField name="zip" label="PLZ" required numeric defaultValue={s?.zip} errors={err("zip")} fieldClassName="sm:col-span-2" />
            <TextField name="city" label="Ort" required defaultValue={s?.city} errors={err("city")} fieldClassName="sm:col-span-3" />
            <TextField name="countryCode" label="Land" maxLength={2} defaultValue={s?.countryCode ?? "DE"} errors={err("countryCode")} className="uppercase" fieldClassName="sm:col-span-1" />
            <TextField name="email" type="email" label="E-Mail" defaultValue={s?.email ?? ""} errors={err("email")} fieldClassName="sm:col-span-3" />
            <TextField name="phone" type="tel" label="Telefon" numeric defaultValue={s?.phone ?? ""} errors={err("phone")} fieldClassName="sm:col-span-3" />
            <TextField name="website" label="Website" placeholder="www.beispiel.de" defaultValue={s?.website ?? ""} errors={err("website")} fieldClassName="sm:col-span-6" />
          </FormSection>

          <FormSection title="Steuernummern" description="Eine von beiden Nummern muss auf jede Rechnung: Steuernummer oder USt-IdNr. Das gilt auch für Kleinunternehmer.">
            <TextField name="taxNumber" label="Steuernummer" numeric placeholder="30/123/45678" defaultValue={s?.taxNumber ?? ""} errors={err("taxNumber")} fieldClassName="sm:col-span-3" />
            <TextField name="vatId" label="USt-IdNr." numeric placeholder="DE123456789" defaultValue={s?.vatId ?? ""} errors={err("vatId")} className="uppercase" fieldClassName="sm:col-span-3" />
            <TextField name="taxOffice" label="Finanzamt" placeholder="Musterstadt" defaultValue={s?.taxOffice ?? ""} errors={err("taxOffice")} description="Erscheint in der Fußzeile „Editorial“ als „FA Musterstadt“." fieldClassName="sm:col-span-3" />
            <Field className="sm:col-span-3" data-invalid={!!err("taxState") || undefined}>
              <FieldLabel htmlFor="f-taxState">Bundesland des Finanzamts</FieldLabel>
              <Select name="taxState" defaultValue={s?.taxState ?? undefined} onValueChange={() => markDirty()}>
                <SelectTrigger id="f-taxState" className="w-full" aria-invalid={!!err("taxState") || undefined}>
                  <SelectValue placeholder="Auswählen" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Keine Angabe</SelectItem>
                  {TAX_STATES.map((t) => (
                    <SelectItem key={t.code} value={t.code}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>Damit quittiert die Voranmeldung als Datei für Mein ELSTER schreiben kann.</FieldDescription>
              {err("taxState") && <FieldError id="f-taxState-error">{err("taxState")?.[0]}</FieldError>}
            </Field>
            <Disclosure
              variant="plain"
              title="Handelsregister"
              summary={[s?.registerCourt, s?.registerNumber].filter(Boolean).join(" · ") || "nur für eingetragene Firmen"}
              forceOpen={!!(err("registerCourt") || err("registerNumber"))}
              className="sm:col-span-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
                <TextField name="registerCourt" label="Registergericht" placeholder="Amtsgericht Berlin-Charlottenburg" defaultValue={s?.registerCourt ?? ""} errors={err("registerCourt")} fieldClassName="sm:col-span-4" />
                <TextField name="registerNumber" label="Registernummer" numeric placeholder="HRB 123456 B" defaultValue={s?.registerNumber ?? ""} errors={err("registerNumber")} fieldClassName="sm:col-span-2" />
              </div>
            </Disclosure>
          </FormSection>

          <FormSection title="Bankverbindung" description="Dorthin überweisen deine Kunden. Steht auf jeder Rechnung und in der XRechnung.">
            <TextField name="accountHolder" label="Kontoinhaber" defaultValue={s?.accountHolder ?? ""} errors={err("accountHolder")} fieldClassName="sm:col-span-3" />
            <TextField name="bankName" label="Bank" defaultValue={s?.bankName ?? ""} errors={err("bankName")} fieldClassName="sm:col-span-3" />
            <TextField name="iban" label="IBAN" numeric placeholder="DE00 0000 0000 0000 0000 00" defaultValue={s?.iban ? formatIban(s.iban) : ""} errors={err("iban")} className="uppercase" fieldClassName="sm:col-span-4" />
            <TextField name="bic" label="BIC" numeric defaultValue={s?.bic ?? ""} errors={err("bic")} className="uppercase" fieldClassName="sm:col-span-2" />
          </FormSection>
        </>
      )}

      {/* Beim allerersten Speichern gehört die Besteuerung dazu: Sie entscheidet, ob Rechnungen Umsatzsteuer ausweisen */}
      {(section === "steuern" || !s) && (
          <FormSection title="Besteuerung" description="Bestimmt, ob deine Rechnungen Umsatzsteuer ausweisen und welche Berichte du unter „Berichte“ siehst.">
            {/* Neue Installation: Kleinunternehmer ist der Normalfall bei Gründung und im Nebenberuf */}
            <TaxProfileField
              smallBusiness={s ? s.isSmallBusiness : true}
              method={s?.taxationMethod ?? "IST"}
              vatPeriod={s?.vatPeriod ?? "MONTHLY"}
              deadlineExtension={!!s?.vatDeadlineExtension}
              onChange={markDirty}
            />
          </FormSection>
      )}

      {section === "steuern" && (
        <>
          <FormSection title="Rücklage" description="Damit das Geld für die Steuer da ist, wenn sie fällig wird.">
            <TaxReserveField initial={s?.taxReservePercent ?? 35} errors={err("taxReservePercent")} onChange={() => {
              markDirty();
              setErrors((x) => ({ ...x, taxReservePercent: undefined }));
            }} />
          </FormSection>

          <FormSection title="Für die Steuerkanzlei" description="Brauchst du erst, wenn du Daten an DATEV übergibst. Mit beiden Nummern erscheint „DATEV-Export“ bei Rechnungen und Belegen.">
            <Disclosure
              variant="plain"
              title="DATEV"
              summary={s?.datevConsultantNumber ? `Berater ${s.datevConsultantNumber} · Mandant ${s.datevClientNumber ?? "–"}` : "noch nicht eingerichtet"}
              forceOpen={!!(err("datevConsultantNumber") || err("datevClientNumber"))}
              className="border-t-0 sm:col-span-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
                <TextField name="datevConsultantNumber" label="DATEV-Beraternummer" numeric inputMode="numeric" placeholder="z. B. 1234567" defaultValue={s?.datevConsultantNumber ?? ""} errors={err("datevConsultantNumber")} description="Bekommst du von deiner Steuerkanzlei." fieldClassName="sm:col-span-3" />
                <TextField name="datevClientNumber" label="DATEV-Mandantennummer" numeric inputMode="numeric" placeholder="z. B. 10001" defaultValue={s?.datevClientNumber ?? ""} errors={err("datevClientNumber")} fieldClassName="sm:col-span-3" />
              </div>
            </Disclosure>
          </FormSection>
        </>
      )}

      {section === "dokumente" && (
        <>
          <FormSection title="Neue Dokumente" description="Damit starten neue Angebote und Rechnungen.">
            <TextField name="paymentTermDays" type="number" min={0} max={365} label="Zahlungsziel (Tage)" numeric defaultValue={s?.paymentTermDays ?? 14} errors={err("paymentTermDays")} fieldClassName="sm:col-span-3" />
            <TextField name="quoteValidityDays" type="number" min={1} max={365} label="Angebot gültig (Tage)" numeric defaultValue={s?.quoteValidityDays ?? 30} errors={err("quoteValidityDays")} fieldClassName="sm:col-span-3" />
            <div className="flex items-start justify-between gap-4 sm:col-span-6">
              <div className="space-y-1">
                <label htmlFor="f-quoteStartStructured" className="text-sm font-medium">
                  Neue Angebote gegliedert beginnen
                </label>
                <p className="text-sm text-muted-foreground">
                  Für Projektangebote mit Teilen und Abschnitten. Aus: Ein neues Angebot ist eine einfache Liste von Positionen; gliedern kannst du es jederzeit.
                </p>
              </div>
              {structured && <input type="hidden" name="quoteStartStructured" value="on" />}
              <Switch
                id="f-quoteStartStructured"
                checked={structured}
                onCheckedChange={(v) => {
                  setStructured(v);
                  markDirty();
                }}
              />
            </div>
            <div className="flex items-start justify-between gap-4 sm:col-span-6">
              <div className="space-y-1">
                <label htmlFor="f-documentsEnglish" className="text-sm font-medium">
                  Dokumente auch auf Englisch
                </label>
                <p className="text-sm text-muted-foreground">
                  Zeigt bei Textbausteinen, Leistungen und Vorlagen die englische Fassung. Schaltet sich von selbst ein, sobald ein Kunde oder ein Dokument auf Englisch steht.
                </p>
              </div>
              {english && <input type="hidden" name="documentsEnglish" value="on" />}
              <Switch
                id="f-documentsEnglish"
                checked={english}
                onCheckedChange={(v) => {
                  setEnglish(v);
                  markDirty();
                }}
              />
            </div>
          </FormSection>

          <FormSection title="Nummern" description="Rechnungen, Angebote und Stornorechnungen zählen getrennt und fortlaufend.">
            <NumberingFields
              companyName={s?.companyName ?? ""}
              initial={{
                code: s?.companyShortCode ?? null,
                templates: {
                  INVOICE: s?.invoiceNumberTemplate ?? DEFAULT_NUMBER_TEMPLATES.INVOICE,
                  QUOTE: s?.quoteNumberTemplate ?? DEFAULT_NUMBER_TEMPLATES.QUOTE,
                  CANCELLATION: s?.cancellationNumberTemplate ?? DEFAULT_NUMBER_TEMPLATES.CANCELLATION,
                },
              }}
              errors={err}
              onChange={markDirty}
            />
          </FormSection>

          <FormSection title="Mahnwesen" description="Gebühren und Frist, wenn eine Rechnung überfällig ist.">
            <TextField name="dunningFeeLevel2" label="Gebühr 1. Mahnung (€)" numeric inputMode="decimal" defaultValue={(s?.dunningFeeLevel2 ?? 5).toLocaleString("de-DE", { minimumFractionDigits: 2 })} errors={err("dunningFeeLevel2")} fieldClassName="sm:col-span-2" />
            <TextField name="dunningFeeLevel3" label="Gebühr 2. Mahnung (€)" numeric inputMode="decimal" defaultValue={(s?.dunningFeeLevel3 ?? 5).toLocaleString("de-DE", { minimumFractionDigits: 2 })} errors={err("dunningFeeLevel3")} fieldClassName="sm:col-span-2" />
            <TextField name="dunningDays" type="number" min={3} max={60} label="Neue Frist (Tage)" numeric defaultValue={s?.dunningDays ?? 7} errors={err("dunningDays")} fieldClassName="sm:col-span-2" />
            <p className="text-xs text-muted-foreground sm:col-span-6">Die Zahlungserinnerung ist immer kostenlos. Mahngebühren sind nur in Höhe tatsächlicher Kosten durchsetzbar, üblich sind 1 bis 5 €.</p>
          </FormSection>
        </>
      )}

      {section === "arbeitsweise" && (
        <>
          {/* Arbeitsweise (Entscheidung E5): blendet Bereiche ein oder aus, Daten bleiben erhalten */}
          <FormSection title="Bereiche" description="Was du hier ausschaltest, verschwindet aus Menü und Seiten. Deine Daten bleiben erhalten, und du kannst es jederzeit wieder einschalten.">
            <div className="sm:col-span-6">
              <WorkProfileFields
                value={work}
                onChange={(next) => {
                  setWork(next);
                  markDirty();
                }}
              />
            </div>
          </FormSection>

          <FormSection title="Zeiten" description="Satz und Rundung für neue Zeiteinträge.">
            <TextField name="defaultHourlyRate" label="Stundensatz (netto)" numeric inputMode="decimal" defaultValue={s?.defaultHourlyRate ?? 95} errors={err("defaultHourlyRate")} description="Gilt in der Zeiterfassung, wenn weder Projekt noch Leistung einen eigenen Satz haben." fieldClassName="sm:col-span-6" />
            {/* Zeiten runden: eine Regel für alle Einträge, beim Speichern (src/lib/time-rounding.ts) */}
            <Field className="sm:col-span-3">
              <FieldLabel htmlFor="f-timeRoundingStep">Zeiten runden auf</FieldLabel>
              <Select name="timeRoundingStep" defaultValue={String(s?.timeRoundingStep ?? 1)} onValueChange={() => markDirty()}>
                <SelectTrigger id="f-timeRoundingStep" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROUNDING_STEPS.map((step) => (
                    <SelectItem key={step} value={String(step)}>
                      {step === 1 ? "ganze Minuten (nicht runden)" : `${step} Minuten`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>Gilt beim Speichern jeder Zeit, auch von der Stoppuhr. Von und Bis bleiben, wie sie sind.</FieldDescription>
            </Field>
            <Field className="sm:col-span-3">
              <FieldLabel htmlFor="f-timeRoundingMode">Richtung</FieldLabel>
              <Select name="timeRoundingMode" defaultValue={s?.timeRoundingMode ?? "nearest"} onValueChange={() => markDirty()}>
                <SelectTrigger id="f-timeRoundingMode" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROUNDING_MODES.map((m) => (
                    <SelectItem key={m} value={m}>
                      {ROUNDING_MODE_LABELS[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>Kaufmännisch: zur näheren Stufe. Ein angefangener Eintrag zählt mindestens eine Stufe.</FieldDescription>
            </Field>
          </FormSection>

          <FormSection title="Erweiterte Funktionen" description="Spezialfunktionen, die die meisten nicht brauchen. Ausgeschaltet bleiben sie unsichtbar, deine Daten bleiben erhalten.">
            <div className="flex items-start justify-between gap-4 sm:col-span-6">
              <div className="space-y-1">
                <p className="flex items-center gap-1 text-sm font-medium">
                  <label htmlFor="f-advancedFeatures">Erweiterte Funktionen einblenden</label>
                  <HelpHint id="erweiterte-funktionen" />
                </p>
                <p className="text-sm text-muted-foreground">Angebote aus YAML, Altbelege nachtragen, Wochenlimit für Stunden.</p>
              </div>
              {advanced && <input type="hidden" name="advancedFeatures" value="on" />}
              <Switch
                id="f-advancedFeatures"
                checked={advanced}
                onCheckedChange={(v) => {
                  setAdvanced(v);
                  markDirty();
                }}
              />
            </div>
            {/* Felder bleiben im Formular (auch ausgeblendet), damit Speichern nichts löscht */}
            <div hidden={!advanced} className="grid grid-cols-1 gap-4 sm:col-span-6 sm:grid-cols-6">
            <TextField
              name="weeklyHourLimit"
              label="Stundenlimit pro Woche (optional)"
              numeric
              inputMode="decimal"
              placeholder="kein Limit"
              defaultValue={s?.weeklyHourLimit != null ? rateInput(s.weeklyHourLimit).replace(/,00$/, "") : ""}
              errors={err("weeklyHourLimit")}
              description="Für Nebentätigkeit, z. B. 8. Die App warnt, wenn abgerechnete Stunden das Limit in einer Woche übersteigen. Rechnungen mit längerem Leistungszeitraum verteilen ihre Stunden auf die Wochen. Es ist ein Hinweis, gesperrt wird nichts."
              fieldClassName="sm:col-span-6"
            />
            <Disclosure
              variant="plain"
              title="Weitere Sätze für Angebote mit KI-Assistent"
              summary={[
                `Veranstaltungen ${rate(s?.rateEventHourly ?? s?.defaultHourlyRate ?? 95)}/h`,
                `Beratung ${rate(s?.rateConsultingHourly ?? s?.defaultHourlyRate ?? 95)}/h`,
                `Tag ${rate(s?.rateDaily ?? (s?.defaultHourlyRate ?? 95) * 8)}`,
              ].join(" · ")}
              forceOpen={!!(err("rateEventHourly") || err("rateConsultingHourly") || err("rateDaily"))}
              className="sm:col-span-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
                <TextField name="rateEventHourly" label="Stundensatz Veranstaltungen (€)" numeric inputMode="decimal" placeholder={rateInput(s?.defaultHourlyRate ?? 95)} defaultValue={s?.rateEventHourly != null ? rateInput(s.rateEventHourly) : ""} errors={err("rateEventHourly")} fieldClassName="sm:col-span-2" />
                <TextField name="rateConsultingHourly" label="Stundensatz Beratung (€)" numeric inputMode="decimal" placeholder={rateInput(s?.defaultHourlyRate ?? 95)} defaultValue={s?.rateConsultingHourly != null ? rateInput(s.rateConsultingHourly) : ""} errors={err("rateConsultingHourly")} fieldClassName="sm:col-span-2" />
                <TextField name="rateDaily" label="Tagessatz (€)" numeric inputMode="decimal" placeholder={rateInput((s?.defaultHourlyRate ?? 95) * 8)} defaultValue={s?.rateDaily != null ? rateInput(s.rateDaily) : ""} errors={err("rateDaily")} fieldClassName="sm:col-span-2" />
                <p className="text-xs text-muted-foreground sm:col-span-6">
                  Angebote, die ein KI-Assistent oder der YAML-Import anlegt, nutzen diese Sätze, wenn sie keine eigenen nennen (im YAML <code>stundensatz_event</code>, <code>stundensatz_beratung</code>, <code>tagessatz</code>). Leer heißt: Stundensatz bzw. 8 Stunden als Tagessatz.
                </p>
              </div>
            </Disclosure>
            </div>
          </FormSection>
        </>
      )}

      {/* Sticky Speichern-Leiste */}
      <div className="sticky bottom-4 z-10 flex justify-end max-md:bottom-[calc(5rem+env(safe-area-inset-bottom))]">
        <div
          className={`flex items-center gap-3 rounded-xl border bg-card/95 py-2 pr-2 pl-4 shadow-lg backdrop-blur transition-all ${
            dirty ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"
          }`}
        >
          <span className="text-sm text-muted-foreground">Noch nicht gespeichert</span>
          <Button type="button" variant="ghost" disabled={pending} onClick={onDiscard}>
            Verwerfen
          </Button>
          <Button type="submit" disabled={pending}>
            {pending && <Spinner />} Speichern
          </Button>
        </div>
      </div>
    </form>
  );
}
