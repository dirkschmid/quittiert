"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, MoreHorizontal, Pencil, Plus, ScrollText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { GermanReference, LanguageSwitch } from "@/components/language-switch";
import type { DocLang } from "@/lib/doc-i18n";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { deleteConditionBlock, moveConditionBlock, saveConditionBlock, type ConditionBlockInput } from "./actions";
import { keyFromTitle, PLACEHOLDERS } from "./blocks";
import type { ConditionBlockRow } from "./queries";

const EMPTY: ConditionBlockInput = { title: "", key: "", text: "", titleEn: "", textEn: "", defaultOn: false };

/**
 * Einstellungen › Textbausteine: feste Konditionen, die du im Angebot oder in der Rechnung mit einem Klick einfügst.
 * Platzhalter wie {zahlungsziel} füllt das Dokument; das Kürzel ist der Name im YAML.
 */
export function ConditionBlocksManager({ blocks, english = false }: { blocks: ConditionBlockRow[]; english?: boolean }) {
  const [editing, setEditing] = useState<{ id: string | null; data: ConditionBlockInput; keyTouched: boolean } | null>(null);
  // Sprache im Dialog; englische Felder gibt es nur mit „Dokumente auch auf Englisch“
  const [lang, setLang] = useState<DocLang>("DE");
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, startTransition] = useTransition();

  const open = (b: ConditionBlockRow | null) => {
    setErrors({});
    setLang("DE");
    setEditing(b ? { id: b.id, data: { title: b.title, key: b.key, text: b.text, titleEn: b.titleEn, textEn: b.textEn, defaultOn: b.defaultOn }, keyTouched: true } : { id: null, data: EMPTY, keyTouched: false });
  };
  const set = (patch: Partial<ConditionBlockInput>) => setEditing((e) => (e ? { ...e, data: { ...e.data, ...patch } } : e));

  const save = () =>
    startTransition(async () => {
      if (!editing) return;
      const r = await saveConditionBlock(editing.id, editing.data);
      if (!r.ok) {
        setErrors(r.fieldErrors ?? {});
        // Zur Sprache mit dem Fehler wechseln, damit man ihn sieht
        const f = r.fieldErrors ?? {};
        if (f.title || f.text) setLang("DE");
        else if (english && (f.titleEn || f.textEn)) setLang("EN");
        return void toast.error(r.message);
      }
      toast.success(r.message);
      setEditing(null);
    });
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) toast.error(r.message);
      else if (r.message) toast.success(r.message);
    });

  return (
    <div className="space-y-6">
      {/* Handy: Hauptaktion zuoberst; am großen Bildschirm steht sie in der Leiste */}
      <Button className="h-11 w-full md:hidden" onClick={() => open(null)}>
        <Plus /> Baustein anlegen
      </Button>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl space-y-1 text-sm text-muted-foreground">
          <p>
            Textbausteine für die Konditionen in Angeboten und Rechnungen{english ? ", auf Deutsch und Englisch" : ""}. Im Editor hakst du sie unter „Konditionen“ an{english ? ", eingefügt wird die Sprache des Dokuments" : ""}; im YAML nennst du sie über ihr Kürzel
            (<code className="rounded bg-muted px-1">konditionen: bausteine: [zahlung, mitwirkung]</code>).
          </p>
          <p>
            Platzhalter füllt das Dokument selbst: {PLACEHOLDERS.map((p, i) => (
              <span key={p.key}>
                {i > 0 && ", "}
                <code className="rounded bg-muted px-1">{`{${p.key}}`}</code> ({p.label})
              </span>
            ))}
            .
          </p>
        </div>
        <Button className="max-md:hidden" onClick={() => open(null)}>
          <Plus /> Baustein anlegen
        </Button>
      </div>

      {blocks.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ScrollText />
            </EmptyMedia>
            <EmptyTitle>Noch keine Textbausteine</EmptyTitle>
            <EmptyDescription>Lege Textbausteine an, die du immer wieder brauchst, z. B. Zahlung, Mitwirkung oder Abnahme.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => open(null)}>
              <Plus /> Baustein anlegen
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <Card className="gap-0 divide-y py-0 shadow-none">
          {blocks.map((b, i) => (
            <div key={b.id} className="relative flex items-start gap-3 px-4 py-3 transition-colors hover:bg-accent/40 sm:px-6">
              <button type="button" onClick={() => open(b)} className="min-w-0 flex-1 text-left outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{b.title}</span>
                  <code className="rounded bg-muted px-1 text-xs text-muted-foreground">{b.key}</code>
                  {b.defaultOn && <Badge variant="secondary">Bei neuen Angeboten</Badge>}
                  {english &&
                    (b.titleEn && b.textEn ? (
                      <Badge variant="outline" className="font-normal" title={`${b.titleEn}: ${b.textEn}`}>
                        DE · EN
                      </Badge>
                    ) : (
                      <span className="text-xs text-status-open">EN fehlt</span>
                    ))}
                </span>
                <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">{b.text}</span>
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="relative z-10 size-8 shrink-0" aria-label={`${b.title}: Aktionen`} disabled={pending}>
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => open(b)}>
                    <Pencil /> Bearbeiten
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={i === 0} onSelect={() => run(() => moveConditionBlock(b.id, -1))}>
                    <ArrowUp /> Nach oben
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={i === blocks.length - 1} onSelect={() => run(() => moveConditionBlock(b.id, 1))}>
                    <ArrowDown /> Nach unten
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => run(() => deleteConditionBlock(b.id))}>
                    <Trash2 /> Löschen
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </Card>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="data-[size=default]:sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-start justify-between gap-3 pr-8">
              <DialogTitle>{editing?.id ? "Baustein bearbeiten" : "Neuer Baustein"}</DialogTitle>
              {english && editing && <LanguageSwitch value={lang} onChange={setLang} missingEn={!editing.data.titleEn || !editing.data.textEn} />}
            </div>
            <DialogDescription>
              {lang === "EN" ? "Englische Fassung für Dokumente auf Englisch. Ohne sie steht dort der deutsche Text." : "Steht in den Konditionen als „Titel: Text“, im Angebot per Sie."}
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              {lang === "EN" ? (
                <>
                  <GermanReference>{editing.data.title || editing.data.text ? `${editing.data.title}: ${editing.data.text}` : null}</GermanReference>
                  <Field data-invalid={!!errors.titleEn || undefined}>
                    <FieldLabel htmlFor="cb-title-en">Titel (englisch)</FieldLabel>
                    <Input id="cb-title-en" value={editing.data.titleEn} onChange={(e) => set({ titleEn: e.target.value })} placeholder="e.g. Acceptance" autoFocus />
                    {errors.titleEn && <FieldError>{errors.titleEn[0]}</FieldError>}
                  </Field>
                  <Field data-invalid={!!errors.textEn || undefined}>
                    <FieldLabel htmlFor="cb-text-en">Text (englisch)</FieldLabel>
                    <Textarea id="cb-text-en" rows={5} value={editing.data.textEn} onChange={(e) => set({ textEn: e.target.value })} placeholder="e.g. Once the work is complete, please review it within 14 days." />
                    <div className="flex flex-wrap gap-1">
                      {PLACEHOLDERS.map((p) => (
                        <button
                          key={p.key}
                          type="button"
                          className="rounded border px-1.5 text-xs text-muted-foreground hover:bg-accent"
                          onClick={() => set({ textEn: `${editing.data.textEn}${editing.data.textEn && !editing.data.textEn.endsWith(" ") ? " " : ""}{${p.key}}` })}
                          title={p.label}
                        >
                          {`{${p.key}}`}
                        </button>
                      ))}
                    </div>
                    {errors.textEn && <FieldError>{errors.textEn[0]}</FieldError>}
                  </Field>
                </>
              ) : (
                <>
                  <Field data-invalid={!!errors.title || undefined}>
                    <FieldLabel htmlFor="cb-title">Titel</FieldLabel>
                    <Input
                      id="cb-title"
                      value={editing.data.title}
                      onChange={(e) => set({ title: e.target.value, ...(!editing.keyTouched && { key: keyFromTitle(e.target.value) }) })}
                      placeholder="z. B. Abnahme"
                      autoFocus
                    />
                    {errors.title && <FieldError>{errors.title[0]}</FieldError>}
                  </Field>
                  <Field data-invalid={!!errors.text || undefined}>
                    <FieldLabel htmlFor="cb-text">Text</FieldLabel>
                    <Textarea id="cb-text" rows={5} value={editing.data.text} onChange={(e) => set({ text: e.target.value })} placeholder="z. B. Nach Fertigstellung prüfen Sie die Leistung innerhalb von 14 Tagen." />
                    <div className="flex flex-wrap gap-1">
                      {PLACEHOLDERS.map((p) => (
                        <button
                          key={p.key}
                          type="button"
                          className="rounded border px-1.5 text-xs text-muted-foreground hover:bg-accent"
                          onClick={() => set({ text: `${editing.data.text}${editing.data.text && !editing.data.text.endsWith(" ") ? " " : ""}{${p.key}}` })}
                          title={p.label}
                        >
                          {`{${p.key}}`}
                        </button>
                      ))}
                    </div>
                    {errors.text && <FieldError>{errors.text[0]}</FieldError>}
                  </Field>
                </>
              )}
              <Field data-invalid={!!errors.key || undefined}>
                <FieldLabel htmlFor="cb-key">Kürzel</FieldLabel>
                <Input
                  id="cb-key"
                  value={editing.data.key}
                  onChange={(e) => setEditing((s) => (s ? { ...s, keyTouched: true, data: { ...s.data, key: e.target.value.toLowerCase() } } : s))}
                  className="font-mono"
                />
                <FieldDescription className="text-xs">So nennst du den Baustein im YAML.</FieldDescription>
                {errors.key && <FieldError>{errors.key[0]}</FieldError>}
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={editing.data.defaultOn} onCheckedChange={(v) => set({ defaultOn: v })} />
                Bei neuen Angeboten automatisch dabei
              </label>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                  Abbrechen
                </Button>
                <Button type="submit" disabled={pending}>
                  {pending && <Spinner />} {editing.id ? "Speichern" : "Baustein anlegen"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
