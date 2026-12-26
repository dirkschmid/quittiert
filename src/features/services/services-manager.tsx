"use client";

import { HeaderAction } from "@/components/header-action";
import { useFieldErrors } from "@/hooks/use-field-errors";
import { useState, useTransition } from "react";
import {
  Archive,
  ArchiveRestore,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Tags,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { ListGroup } from "@/components/list/list-group";
import { ListRow } from "@/components/list/list-row";
import { groupByCategory } from "./categories";
import { ConfirmDialog, type Confirm } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";
import { UNIT_CODES, unitLabel } from "@/lib/units";
import { cn } from "@/lib/utils";
import {
  deleteService,
  restoreService,
  saveService,
  type ServiceInput,
} from "./actions";
import type { ServiceRow } from "./queries";
import { GermanReference, LanguageSwitch } from "@/components/language-switch";
import type { DocLang } from "@/lib/doc-i18n";

const UNITS = ["HUR", "DAY", "C62", "LS", "MON", "KGM", "LTR"] as const;
const EMPTY: ServiceInput = {
  title: "",
  description: "",
  titleEn: "",
  descriptionEn: "",
  defaultRate: "",
  unit: "HUR",
  taxRate: "19",
  category: "",
};

export function ServicesManager({ services, english = false }: { services: ServiceRow[]; english?: boolean }) {
  const [editing, setEditing] = useState<{
    id: string | null;
    data: ServiceInput;
  } | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [, startTransition] = useTransition();
  const visible = services.filter((s) => showArchived || !s.archived);
  const archivedCount = services.filter((s) => s.archived).length;

  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  /** Benutzte Leistungen wandern ins Archiv (umkehrbar), unbenutzte verschwinden ganz: nur davor wird gefragt */
  const remove = (s: ServiceRow) => {
    if (s.usage)
      return startTransition(async () => {
        const r = await deleteService(s.id);
        if (r.ok) toast.success(r.message, { action: { label: "Rückgängig", onClick: () => run(() => restoreService(s.id)) } });
        else toast.error(r.message);
      });
    setConfirm({ title: `Leistung „${s.title}“ löschen?`, text: "Sie verschwindet aus dem Katalog. Geschriebene Angebote und Rechnungen behalten ihre Positionen.", action: "Leistung löschen", destructive: true, run: () => run(() => deleteService(s.id)) });
  };

  const edit = (s: ServiceRow) =>
    setEditing({
      id: s.id,
      data: {
        title: s.title,
        description: s.description ?? "",
        titleEn: s.titleEn,
        descriptionEn: s.descriptionEn ?? "",
        defaultRate: s.defaultRate.toLocaleString("de-DE", {
          minimumFractionDigits: 2,
        }),
        unit: s.unit,
        taxRate: String(s.taxRate) as ServiceInput["taxRate"],
        category: s.category ?? "",
      },
    });
  const categories = [...new Set(services.map((s) => s.category).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b, "de"));
  const groups = groupByCategory(visible);
  const grouped = groups.length > 1 || (groups[0] && groups[0].name !== "Leistungskatalog");

  const renderRow = (s: ServiceRow) => (
    <ListRow
      key={s.id}
      onOpen={() => edit(s)}
      className={cn(s.archived && "bg-muted/40")}
      title={s.title}
      subtitle={
        <span className="flex items-center gap-2">
          {s.archived && <Badge variant="outline">Archiviert</Badge>}
          {english && !s.titleEn && <span className="shrink-0 text-xs text-status-open">EN fehlt</span>}
          {s.description && <span className="min-w-0 max-md:line-clamp-2 md:truncate">{s.description}</span>}
        </span>
      }
      meta={
        <>
          {UNIT_CODES[s.unit as keyof typeof UNIT_CODES]?.long ?? s.unit}
          {s.usage > 0 && <span className="text-xs"> · {s.usage}× genutzt</span>}
        </>
      }
      amount={
        <>
          {formatCurrency(s.defaultRate)}
          <span className="text-xs font-normal text-muted-foreground"> / {unitLabel(s.unit)}</span>
        </>
      }
      amountNote={`${s.taxRate} % USt.`}
      menu={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-8" aria-label={`Aktionen zu ${s.title}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => edit(s)}>
              <Pencil /> Bearbeiten
            </DropdownMenuItem>
            {s.archived ? (
              <DropdownMenuItem onSelect={() => run(() => restoreService(s.id))}>
                <ArchiveRestore /> Wiederherstellen
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem variant={s.usage ? "default" : "destructive"} onSelect={() => remove(s)}>
                {s.usage ? <Archive /> : <Trash2 />} {s.usage ? "Archivieren" : "Löschen"}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      }
    />
  );

  return (
    <div className="space-y-4">
      {/* Handy: Hauptaktion zuoberst; am großen Bildschirm steht sie in der Leiste */}
      <Button className="h-11 w-full md:hidden" onClick={() => setEditing({ id: null, data: EMPTY })}>
        <Plus /> Leistung anlegen
      </Button>
      <div className="flex items-center gap-3 max-md:flex-wrap">
        <p className="text-sm text-muted-foreground">
          Gespeicherte Leistungen lassen sich in Angebote, Rechnungen und die
          Zeiterfassung übernehmen.
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {archivedCount > 0 && (
            <div className="flex items-center gap-2">
              <Switch
                id="arch"
                checked={showArchived}
                onCheckedChange={setShowArchived}
              />
              <Label
                htmlFor="arch"
                className="text-sm font-normal text-muted-foreground"
              >
                Archivierte <span className="num">({archivedCount})</span>
              </Label>
            </div>
          )}
          <HeaderAction slot="einstellungen">
            <Button onClick={() => setEditing({ id: null, data: EMPTY })}>
              <Plus /> Leistung anlegen
            </Button>
          </HeaderAction>
        </div>
      </div>

      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        {visible.length === 0 ? (
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Package />
              </EmptyMedia>
              <EmptyTitle>Einmal anlegen, immer wieder einfügen</EmptyTitle>
              <EmptyDescription>
                Speichere, was du regelmäßig abrechnest. In Rechnungen und
                der Zeiterfassung reicht dann ein Klick.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                variant="outline"
                onClick={() => setEditing({ id: null, data: EMPTY })}
              >
                <Plus /> Erste Leistung anlegen
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          grouped ? (
            groups.map((g) => (
              <ListGroup key={g.name} title={g.name} count={g.items.length} tone="draft" icon={Tags}>
                {/* ListGroup liefert die Liste selbst; die Zeilen sind direkt deren Einträge */}
                {g.items.map(renderRow)}
              </ListGroup>
            ))
          ) : (
            <ul>{visible.map(renderRow)}</ul>
          )
        )}
      </Card>

      <ConfirmDialog confirm={confirm} onClose={() => setConfirm(null)} />
      <ServiceDialog state={editing} categories={categories} english={english} onClose={() => setEditing(null)} />
    </div>
  );
}

function ServiceDialog({
  state,
  categories,
  english,
  onClose,
}: {
  state: { id: string | null; data: ServiceInput } | null;
  categories: string[];
  english: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {state && <ServiceForm state={state} categories={categories} english={english} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function ServiceForm({
  state,
  categories,
  english,
  onClose,
}: {
  state: { id: string | null; data: ServiceInput };
  categories: string[];
  english: boolean;
  onClose: () => void;
}) {
  const [d, setD] = useState<ServiceInput>(state.data);
  const [errors, setErrors] = useFieldErrors(d, { descriptionEn: ["titleEn"] });
  // Sprache der Texte; Preis, Einheit, Steuer und Kategorie gelten für beide
  const [lang, setLang] = useState<DocLang>("DE");
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof ServiceInput>(k: K, v: ServiceInput[K]) =>
    setD((s) => ({ ...s, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    startTransition(async () => {
      const r = await saveService(state.id, d);
      if (r.ok) {
        toast.success(r.message);
        onClose();
      } else {
        const f = r.fieldErrors ?? {};
        setErrors(f);
        if (f.title) setLang("DE");
        else if (english && f.titleEn) setLang("EN");
        toast.error(r.message);
      }
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <DialogHeader>
        <div className="flex items-start justify-between gap-3 pr-8">
          <DialogTitle>
            {state.id ? "Leistung bearbeiten" : "Neue Leistung"}
          </DialogTitle>
          {english && <LanguageSwitch value={lang} onChange={setLang} missingEn={!d.titleEn} />}
        </div>
        <DialogDescription>
          {lang === "EN"
            ? "Englische Fassung für Angebote und Rechnungen auf Englisch. Ohne sie steht dort der deutsche Text."
            : "Wird als Position in Angebote und Rechnungen übernommen."}
        </DialogDescription>
      </DialogHeader>
      {lang === "EN" ? (
        <>
          <GermanReference>{[d.title, d.description].filter(Boolean).join("\n") || null}</GermanReference>
          <Field data-invalid={!!errors.titleEn || undefined}>
            <FieldLabel htmlFor="svc-title-en">Bezeichnung (englisch)</FieldLabel>
            <Input
              id="svc-title-en"
              value={d.titleEn ?? ""}
              onChange={(e) => set("titleEn", e.target.value)}
              placeholder="e.g. Concept"
              autoFocus
            />
            {errors.titleEn && <FieldError>{errors.titleEn[0]}</FieldError>}
          </Field>
          <Field>
            <FieldLabel htmlFor="svc-description-en">Beschreibung (englisch, optional)</FieldLabel>
            <Textarea
              id="svc-description-en"
              rows={2}
              value={d.descriptionEn ?? ""}
              onChange={(e) => set("descriptionEn", e.target.value)}
              placeholder="Shown as detail text below the item"
            />
          </Field>
        </>
      ) : (
      <>
      <Field data-invalid={!!errors.title || undefined}>
        <FieldLabel htmlFor="svc-title">Bezeichnung</FieldLabel>
        <Input id="svc-title"
          value={d.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder="z. B. Konzeption"
          autoFocus
        />
        {errors.title && <FieldError>{errors.title[0]}</FieldError>}
      </Field>
      <Field>
        <FieldLabel htmlFor="svc-description">Beschreibung (optional)</FieldLabel>
        <Textarea id="svc-description"
          rows={2}
          value={d.description ?? ""}
          onChange={(e) => set("description", e.target.value)}
          placeholder="Erscheint als Detailtext unter der Position"
        />
      </Field>
      </>
      )}
      <Field data-invalid={!!errors.category || undefined}>
        <FieldLabel htmlFor="svc-category">Kategorie (optional)</FieldLabel>
        <Input id="svc-category"
          value={d.category ?? ""}
          onChange={(e) => set("category", e.target.value)}
          placeholder="z. B. Beratung, Entwicklung, Hosting"
          list="service-categories"
        />
        <datalist id="service-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        {errors.category && <FieldError>{errors.category[0]}</FieldError>}
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field data-invalid={!!errors.defaultRate || undefined}>
          <FieldLabel htmlFor="svc-rate">Preis netto</FieldLabel>
          <Input id="svc-rate"
            value={d.defaultRate}
            onChange={(e) => set("defaultRate", e.target.value)}
            inputMode="decimal"
            className="num text-right"
            placeholder="0,00"
          />
          {errors.defaultRate && (
            <FieldError>{errors.defaultRate[0]}</FieldError>
          )}
        </Field>
        <Field>
          <FieldLabel htmlFor="svc-unit">Einheit</FieldLabel>
          <Select value={d.unit} onValueChange={(v) => set("unit", v)}>
            <SelectTrigger id="svc-unit" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UNITS.map((u) => (
                <SelectItem key={u} value={u}>
                  {UNIT_CODES[u].long}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="svc-tax">USt.</FieldLabel>
          <Select
            value={String(d.taxRate)}
            onValueChange={(v) => set("taxRate", v as ServiceInput["taxRate"])}
          >
            <SelectTrigger id="svc-tax" className="num w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["19", "7", "0"].map((r) => (
                <SelectItem key={r} value={r} className="num">
                  {r} %
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Abbrechen
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Spinner />} {state.id ? "Speichern" : "Leistung anlegen"}
        </Button>
      </DialogFooter>
    </form>
  );
}
