"use client";

import { clearFieldError } from "@/hooks/use-field-errors";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { TextField } from "@/components/form/text-field";
import type { FieldErrors } from "@/lib/action-result";
import { formatIban } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { TaxProfileField } from "@/features/settings/tax-profile-field";
import type { CompanySettingsData } from "@/features/settings/queries";
import { SampleDataOffer } from "@/features/sample-data/sample-data-button";
import { RestoreBackup } from "@/features/system/restore/restore-dialog";
import { saveSetupBank, saveSetupCompany, saveSetupTax, saveWorkProfile } from "./wizard-actions";
import { WorkProfileFields, type WorkProfile } from "./work-profile-fields";

const STEPS = [
  { title: "Deine Firma", intro: "So stehst du als Absender auf Angeboten und Rechnungen." },
  { title: "Steuern", intro: "Davon hängt ab, wie quittiert Rechnungen, Voranmeldung und EÜR rechnet." },
  { title: "Bankverbindung", intro: "Steht auf deinen Rechnungen, damit Kunden wissen, wohin sie zahlen." },
  { title: "Wie arbeitest du?", intro: "quittiert zeigt nur, was du brauchst. Du kannst das jederzeit in den Einstellungen ändern." },
] as const;

/**
 * Einrichtung in vier Schritten (Entscheidung E5): Firma, Steuern, Bank (überspringbar), Arbeitsweise. Jeder Schritt
 * speichert sofort; wer abbricht, landet beim nächsten Aufruf wieder hier. Eine Hauptaktion je Schritt („Weiter“).
 */
export function SetupWizard({ settings, initialStep, sampleOffer }: { settings: CompanySettingsData | null; initialStep: number; sampleOffer: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState(initialStep);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, start] = useTransition();
  const s = settings;
  const [work, setWork] = useState<WorkProfile>({ usesTime: s?.usesTime ?? true, usesProjects: s?.usesProjects ?? true, usesTrips: s?.usesTrips ?? true, usesRecurring: s?.usesRecurring ?? true });
  const err = (name: string) => errors[name];

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const res = step === 0 ? await saveSetupCompany(fd) : step === 1 ? await saveSetupTax(fd) : step === 2 ? await saveSetupBank(fd) : await saveWorkProfile(fd, { finishSetup: true });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.message);
        const first = Object.keys(res.fieldErrors ?? {})[0];
        if (first) document.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
        return;
      }
      setErrors({});
      // „Da fehlt noch etwas“ gehört zum Schritt davor
      toast.dismiss();
      if (step < STEPS.length - 1) {
        setStep(step + 1);
        router.refresh();
      } else {
        toast.success("Eingerichtet. Los geht's!");
        router.push("/?willkommen=1");
      }
    });
  };

  const current = STEPS[step];
  return (
    <div className="space-y-6">
      {/* Fortschritt: welcher Schritt, wie viele noch */}
      <ol className="grid grid-cols-4 gap-2" aria-label="Schritte der Einrichtung">
        {STEPS.map((x, i) => (
          <li key={x.title} aria-current={i === step ? "step" : undefined} className="relative space-y-1.5">
            <span className={cn("block h-1 rounded-full", i <= step ? "bg-primary" : "bg-muted")} aria-hidden />
            {/* Am Handy ist die Spalte zu schmal, der Titel steht direkt darunter in der Karte */}
            <span className={cn("block text-xs max-sm:sr-only", i === step ? "font-medium text-foreground" : "text-muted-foreground")}>{x.title}</span>
          </li>
        ))}
      </ol>

      <form onSubmit={submit} onChange={clearFieldError(setErrors)} noValidate className="space-y-6 rounded-xl border bg-card p-6 shadow-sm">
        <header className="space-y-1">
          <p className="text-xs text-muted-foreground">
            Schritt {step + 1} von {STEPS.length}
          </p>
          <h2 className="font-heading text-2xl font-medium tracking-[-0.04em]">{current.title}</h2>
          <p className="text-sm text-muted-foreground">{current.intro}</p>
        </header>

        {step === 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
            <TextField name="companyName" label="Firmenname oder dein Name" required autoFocus defaultValue={s?.companyName} errors={err("companyName")} fieldClassName="sm:col-span-4" />
            <TextField name="legalForm" label="Rechtsform" placeholder="leer, e. K., GmbH …" defaultValue={s?.legalForm ?? ""} errors={err("legalForm")} description="Leer: Kundentexte mit „ich“, Firma: mit „wir“." fieldClassName="sm:col-span-2" />
            <TextField name="street" label="Straße & Hausnummer" required defaultValue={s?.street} errors={err("street")} fieldClassName="sm:col-span-6" />
            <TextField name="zip" label="PLZ" required numeric defaultValue={s?.zip} errors={err("zip")} fieldClassName="sm:col-span-2" />
            <TextField name="city" label="Ort" required defaultValue={s?.city} errors={err("city")} fieldClassName="sm:col-span-4" />
            <TextField name="email" type="email" label="E-Mail (optional)" defaultValue={s?.email ?? ""} errors={err("email")} fieldClassName="sm:col-span-6" />
            <TextField name="taxNumber" label="Steuernummer (optional)" numeric placeholder="30/123/45678" defaultValue={s?.taxNumber ?? ""} errors={err("taxNumber")} fieldClassName="sm:col-span-3" />
            <TextField name="vatId" label="USt-IdNr. (optional)" numeric placeholder="DE123456789" defaultValue={s?.vatId ?? ""} errors={err("vatId")} className="uppercase" fieldClassName="sm:col-span-3" />
            <p className="text-sm text-muted-foreground sm:col-span-6">Eine der beiden Nummern brauchst du spätestens für die erste Rechnung. Fehlt sie dann, sagt dir quittiert Bescheid.</p>
          </div>
        )}

        {step === 1 && (
          // Neue Installation: Kleinunternehmer ist der Normalfall bei Gründung und im Nebenberuf
          <TaxProfileField smallBusiness={s?.isSmallBusiness ?? true} method={s?.taxationMethod ?? "IST"} vatPeriod={s?.vatPeriod ?? "MONTHLY"} deadlineExtension={!!s?.vatDeadlineExtension} onChange={() => {}} />
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
            <TextField name="iban" label="IBAN" numeric autoFocus defaultValue={s?.iban ? formatIban(s.iban) : ""} errors={err("iban")} className="uppercase" fieldClassName="sm:col-span-4" />
            <TextField name="bic" label="BIC (optional)" numeric defaultValue={s?.bic ?? ""} errors={err("bic")} className="uppercase" fieldClassName="sm:col-span-2" />
            <TextField name="bankName" label="Bank (optional)" defaultValue={s?.bankName ?? ""} errors={err("bankName")} fieldClassName="sm:col-span-3" />
            <TextField name="accountHolder" label="Kontoinhaber (optional)" defaultValue={s?.accountHolder ?? ""} errors={err("accountHolder")} fieldClassName="sm:col-span-3" />
          </div>
        )}

        {step === 3 && <WorkProfileFields value={work} onChange={setWork} idPrefix="setup" />}

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
          {step > 0 ? (
            <Button type="button" variant="ghost" onClick={() => setStep(step - 1)} disabled={pending}>
              Zurück
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap gap-2">
            {/* Bank ist der einzige Schritt, den man auslassen kann */}
            {step === 2 && (
              <Button type="button" variant="ghost" onClick={() => setStep(3)} disabled={pending}>
                Später
              </Button>
            )}
            <Button type="submit" disabled={pending}>
              {pending && <Spinner />} {step === STEPS.length - 1 ? "Fertig" : "Weiter"}
            </Button>
          </div>
        </footer>
      </form>

      {/* Wer erst schauen will, soll nicht zuerst Formulare füllen */}
      {step === 0 && sampleOffer && (
        <div className="space-y-4 rounded-xl border bg-card p-6">
          {/* Umzug oder Neuanfang nach einem Ausfall: ohne diesen Weg müsste man erst alles ausfüllen */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">Schon eine Sicherung?</span> Spiel sie zurück, und du machst dort weiter, wo du aufgehört hast.
            </p>
            <RestoreBackup />
          </div>
          <SampleDataOffer />
        </div>
      )}
    </div>
  );
}
