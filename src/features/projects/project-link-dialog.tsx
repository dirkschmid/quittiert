"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { createProjectFromQuote, setDocumentProject } from "./document-link-actions";

const NONE = "__none__";

/**
 * Projekt eines Angebots oder einer Rechnung wählen, auch nach dem Festschreiben (ändert den Inhalt nicht). Bei einem
 * Angebot ohne passendes Projekt legt „Neues Projekt aus dem Angebot“ eines an und ordnet es gleich zu.
 */
export function ProjectLinkDialog({
  open,
  onOpenChange,
  documentId,
  isQuote,
  current,
  projects,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  isQuote: boolean;
  current: string | null;
  projects: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [value, setValue] = useState(current ?? NONE);
  const [pending, start] = useTransition();
  const done = (r: { ok: boolean; message: string }) => {
    if (!r.ok) return void toast.error(r.message);
    toast.success(r.message);
    onOpenChange(false);
  };
  const save = () => start(async () => done(await setDocumentProject(documentId, value === NONE ? null : value)));
  const createNew = () =>
    start(async () => {
      const r = await createProjectFromQuote(documentId);
      done(r);
      if (r.ok && r.data) router.push(`/projekte/${r.data.id}`);
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) setValue(current ?? NONE);
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Projekt zuordnen</DialogTitle>
          <DialogDescription>
            {isQuote
              ? "Das Projekt bekommt sein Budget aus diesem Angebot, Rechnungen daraus gehören automatisch dazu."
              : "Die Rechnung zählt dann beim Projekt mit, auch ohne erfasste Zeiten."}{" "}
            Am Dokument selbst ändert sich nichts.
          </DialogDescription>
        </DialogHeader>
        {projects.length > 0 ? (
          <Field>
            <FieldLabel htmlFor="doc-project">Projekt</FieldLabel>
            <Select value={value} onValueChange={setValue}>
              <SelectTrigger id="doc-project" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Ohne Projekt</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : (
          <p className="text-sm text-muted-foreground">Dieser Kunde hat noch kein Projekt.</p>
        )}
        {/* Neues Projekt als eigene Zeile im Inhalt, nicht in der Fußzeile: drei Knöpfe passen dort nicht nebeneinander */}
        {isQuote && !current && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border px-3 py-2.5 text-sm">
            <span className="text-muted-foreground">{projects.length > 0 ? "Kein passendes dabei?" : "Name und Kunde kommen aus dem Angebot."}</span>
            {/* Ohne Projekte des Kunden ist das die einzige Handlung und damit die Hauptaktion (DESIGN_PRINCIPLES §1) */}
            <Button variant={projects.length > 0 ? "outline" : "default"} size="sm" onClick={createNew} disabled={pending}>
              Neues Projekt aus dem Angebot
            </Button>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Abbrechen
          </Button>
          {projects.length > 0 && (
            <Button onClick={save} disabled={pending}>
              {pending && <Spinner />} Speichern
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
