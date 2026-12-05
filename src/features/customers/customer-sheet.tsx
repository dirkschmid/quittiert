"use client";

import { useState, useTransition } from "react";
import { Building2, CheckCircle2, Landmark, Plus, TriangleAlert, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Disclosure } from "@/components/disclosure";
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { DOC_LANGUAGES } from "@/lib/doc-i18n";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TextField } from "@/components/form/text-field";
import type { FieldErrors } from "@/lib/action-result";
import { isLeitwegChecksumValid, isLeitwegFormat } from "@/lib/validation";
import { CustomerHistorySection } from "./customer-history";
import { BudgetProgress, newProjectState, ProjectDialog, type ProjectDialogState, projectToState, ProjectStatusBadge } from "@/features/projects/project-components";
import type { ProjectRow } from "@/features/projects/queries";
import { saveCustomer } from "./actions";
import type { CustomerRow } from "./queries";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = neuer Kunde */
  customer: CustomerRow | null;
  projects?: ProjectRow[];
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

export function CustomerSheet({ open, onOpenChange, customer, projects = [] }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-xl">
        {/* key erzwingt frische Formularwerte beim Wechsel des Kunden */}
        <CustomerForm key={customer?.id ?? "new"} customer={customer} projects={projects.filter((p) => p.customerId === customer?.id)} onDone={() => onOpenChange(false)} />
      </SheetContent>
    </Sheet>
  );
}

function CustomerForm({ customer, projects, onDone }: { customer: CustomerRow | null; projects: ProjectRow[]; onDone: () => void }) {
  const [projectDialog, setProjectDialog] = useState<ProjectDialogState>(null);
  const c = customer;
  const [type, setType] = useState<"COMPANY" | "PERSON">(c?.type ?? "COMPANY");
  const [leitweg, setLeitweg] = useState(c?.leitwegId ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();
  const err = (n: string) => errors[n];

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("type", type);
    startTransition(async () => {
      const res = await saveCustomer(c?.id ?? null, fd);
      if (res.ok) {
        toast.success(res.message);
        onDone();
      } else {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.message);
      }
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex h-full min-h-0 flex-col">
      <SheetHeader className="border-b px-6">
        <SheetTitle>{c ? (c.companyName ?? c.contactName) : "Neuer Kunde"}</SheetTitle>
        <SheetDescription>
          {c ? (
            <span className="num">Kundennummer {c.customerNumber}</span>
          ) : (
            "Name und Anschrift reichen. Die Kundennummer wird automatisch vergeben."
          )}
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-6 overflow-y-auto p-6">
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
            defaultValue={c?.contactName ?? ""}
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
              <Select name="language" defaultValue={c?.language ?? "DE"}>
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

        {c && (
          <>
            <Separator />
            <FieldSet>
              <div className="flex items-center justify-between">
                <FieldLegend variant="label" className="mb-0">
                  Projekte <span className="num font-normal text-muted-foreground">({projects.length})</span>
                </FieldLegend>
                <Button type="button" variant="outline" size="sm" onClick={() => setProjectDialog(newProjectState(c.id))}>
                  <Plus /> Projekt
                </Button>
              </div>
              {projects.length === 0 ? (
                <p className="text-sm text-muted-foreground">Noch kein Projekt. Mit einem Projekt behältst du Stunden und Budget im Blick.</p>
              ) : (
                <ul className="divide-y rounded-lg border">
                  {projects.map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => setProjectDialog(projectToState(p))} className="w-full space-y-2 px-3 py-2.5 text-left hover:bg-accent/40">
                        <div className="flex items-center gap-2">
                          <span className="size-2.5 rounded-full" style={{ background: p.color }} />
                          <span className="flex-1 truncate text-sm font-medium">{p.name}</span>
                          <ProjectStatusBadge status={p.status} />
                        </div>
                        <BudgetProgress project={p} compact />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </FieldSet>
            <Separator />
            {/* min-w-0: Ein fieldset wird sonst nie schmaler als sein Inhalt, lange Nummern liefen aus dem Fenster */}
            <FieldSet className="min-w-0">
              <FieldLegend variant="label" className="mb-0">
                Verlauf
              </FieldLegend>
              <CustomerHistorySection customerId={c.id} />
            </FieldSet>
            <ProjectDialog
              state={projectDialog}
              customers={[{ id: c.id, name: c.companyName ?? c.contactName ?? c.customerNumber }]}
              onClose={() => setProjectDialog(null)}
            />
          </>
        )}

        <Disclosure title="Interne Notizen" summary={c?.notes ? c.notes.slice(0, 48) : "leer"}>
          <Textarea id="f-notes" name="notes" rows={3} defaultValue={c?.notes ?? ""} placeholder="Sieht nur dein Team, nie der Kunde" aria-label="Interne Notizen" />
        </Disclosure>
      </div>

      <SheetFooter className="flex-row justify-end border-t px-6">
        <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
          Abbrechen
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Spinner />}
          {c ? "Speichern" : "Kunde anlegen"}
        </Button>
      </SheetFooter>
    </form>
  );
}
