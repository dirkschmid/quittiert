"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArchiveRestore, FileUp, Trash2, TriangleAlert, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog, type Confirm } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Meter } from "@/components/ui/meter";
import { Spinner } from "@/components/ui/spinner";
import type { ActionResult } from "@/lib/action-result";
import { formatCount, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { cancelRestore, checkBackupFile, deleteSavedState, restoreBackup, undoBackupRestore } from "./actions";
import type { PreviousState, RestorePreview } from "./restore";

/** Kleiner als die Grenze der Route, damit auch ein langsames Netz oft genug Fortschritt zeigt */
const CHUNK = 2 * 1024 * 1024;

type Step =
  | { at: "choose"; error?: string }
  | { at: "upload"; done: number; total: number }
  | { at: "check" }
  | { at: "password"; id: string; error?: string }
  | { at: "preview"; preview: RestorePreview; error?: string }
  | { at: "apply" };

/** Knopf und Ablauf „Sicherung zurückspielen“: Datei wählen, prüfen lassen, vergleichen, bestätigen. */
export function RestoreBackup() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>({ at: "choose" });
  const [passphrase, setPassphrase] = useState("");
  // Zählt hoch, wenn der Dialog zugeht: Ein Hochladen von vorher hört dann auf
  const run = useRef(0);
  const busy = step.at === "check" || step.at === "apply";

  const change = (o: boolean) => {
    if (!o && busy) return;
    if (!o) {
      run.current++;
      if (step.at !== "choose") void cancelRestore();
      setPassphrase("");
    }
    setStep({ at: "choose" });
    setOpen(o);
  };

  const check = async (id: string, secret?: string) => {
    setStep({ at: "check" });
    const res = await checkBackupFile(id, secret).catch(() => ({ ok: false as const, message: "Keine Verbindung zum Server. Versuch es noch einmal." }));
    if (!res.ok) return setStep({ at: "choose", error: res.message });
    if (res.data?.state === "ready") return setStep({ at: "preview", preview: res.data.preview });
    setStep({ at: "password", id, error: res.data?.wrong ? "Das Passwort passt nicht zu dieser Sicherung." : undefined });
  };

  const upload = async (file: File) => {
    const mine = ++run.current;
    if (!file.size) return setStep({ at: "choose", error: "Die Datei ist leer." });
    // Ohne https gibt es im Heimnetz kein crypto.randomUUID
    const id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
    setStep({ at: "upload", done: 0, total: file.size });
    try {
      for (let offset = 0; offset < file.size; offset += CHUNK) {
        const res = await fetch(`/api/system/restore?id=${id}&offset=${offset}&total=${file.size}`, {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: await file.slice(offset, offset + CHUNK).arrayBuffer(),
        });
        if (mine !== run.current) return;
        if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Das Hochladen hat nicht geklappt.");
        setStep({ at: "upload", done: Math.min(offset + CHUNK, file.size), total: file.size });
      }
    } catch (e) {
      if (mine !== run.current) return;
      return setStep({ at: "choose", error: e instanceof TypeError ? "Keine Verbindung zum Server. Versuch es noch einmal." : e instanceof Error ? e.message : "Das Hochladen hat nicht geklappt." });
    }
    await check(id);
  };

  const apply = async (preview: RestorePreview) => {
    setStep({ at: "apply" });
    const res = await restoreBackup(preview.id).catch(() => ({ ok: false as const, message: "Keine Verbindung zum Server. Lade die Seite neu und schau, welcher Stand zu sehen ist." }));
    if (!res.ok) return setStep({ at: "preview", preview, error: res.message });
    if (res.data) return setStep({ at: "preview", preview: res.data, error: "Inzwischen ist in quittiert etwas dazugekommen. Schau noch einmal auf den Vergleich und bestätige dann." });
    setOpen(false);
    toast.success("Sicherung zurückgespielt", { description: "Dein vorheriger Stand liegt unter Einstellungen, Datensicherung & System." });
    router.push("/");
  };

  return (
    <>
      <Button type="button" variant="outline" onClick={() => change(true)}>
        <ArchiveRestore /> Sicherung zurückspielen
      </Button>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent className="sm:max-w-lg" showCloseButton={!busy}>
          <DialogHeader>
            <DialogTitle>Sicherung zurückspielen</DialogTitle>
            <DialogDescription>
              {step.at === "preview"
                ? "Schau kurz, ob das die richtige Sicherung ist."
                : step.at === "password"
                  ? "Diese Sicherung ist verschlüsselt."
                  : "quittiert prüft die Datei zuerst. Geändert wird erst etwas, wenn du es bestätigst."}
            </DialogDescription>
          </DialogHeader>

          {step.at === "choose" && <ChooseFile error={step.error} onFile={(f) => void upload(f)} />}
          {step.at === "upload" && (
            <div className="space-y-2 py-4" role="status">
              <p className="text-sm font-medium">
                Wird hochgeladen, <span className="num">{Math.floor((step.done / step.total) * 100)} %</span>
              </p>
              <Meter value={step.done} max={step.total} size="md" label="Hochgeladen" />
            </div>
          )}
          {busy && (
            <p className="flex items-center gap-2 py-4 text-sm font-medium" role="status">
              <Spinner /> {step.at === "check" ? "Sicherung wird geprüft …" : "Daten werden getauscht …"}
            </p>
          )}
          {step.at === "password" && (
            <form
              id="sicherung-passwort"
              onSubmit={(e) => {
                e.preventDefault();
                if (!passphrase) return setStep({ ...step, error: "Gib das Passwort der Sicherung ein." });
                void check(step.id, passphrase);
              }}
            >
              <Field data-invalid={!!step.error}>
                <FieldLabel htmlFor="restore-passphrase">Passwort der Sicherung</FieldLabel>
                <Input id="restore-passphrase" type="password" autoComplete="off" autoFocus value={passphrase} aria-invalid={!!step.error} aria-describedby="restore-passphrase-hint" onChange={(e) => setPassphrase(e.target.value)} />
                <p id="restore-passphrase-hint" className="text-xs text-muted-foreground">
                  Das Passwort, das du beim Einrichten der automatischen Sicherung gewählt hast, nicht das deiner Anmeldung.
                </p>
                {step.error && <FieldError>{step.error}</FieldError>}
              </Field>
            </form>
          )}
          {step.at === "preview" && <Preview preview={step.preview} error={step.error} />}

          {!busy && (
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => change(false)}>
                Abbrechen
              </Button>
              {step.at === "password" && (
                <Button type="submit" form="sicherung-passwort">
                  Weiter
                </Button>
              )}
              {step.at === "preview" && (
                <Button type="button" onClick={() => void apply(step.preview)}>
                  <ArchiveRestore /> Zurückspielen
                </Button>
              )}
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ChooseFile({ error, onFile }: { error?: string; onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
        }}
        aria-describedby={error ? "restore-error" : undefined}
        className={cn("flex w-full items-center gap-4 rounded-xl border-2 border-dashed px-5 py-6 text-left outline-none hover:border-ring hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring/50", dragging && "border-brand bg-brand/5", error && "border-destructive")}
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-background">
          <FileUp className="size-4 text-muted-foreground" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold">{dragging ? "Jetzt loslassen" : <><span className="md:hidden">Sicherung auswählen</span><span className="max-md:hidden">Zieh die Sicherung hierher oder klick zum Auswählen</span></>}</span>
          <span className="block text-sm text-muted-foreground">Die ZIP-Datei von quittiert, auch verschlüsselt (.zip.enc)</span>
        </span>
      </button>
      {/* Kein accept: iOS graut .zip.enc sonst aus. Was nicht passt, erkennt die Prüfung. */}
      <input
        ref={input}
        type="file"
        aria-label="Sicherung"
        hidden
        onChange={(e) => {
          if (e.target.files?.[0]) onFile(e.target.files[0]);
          e.target.value = "";
        }}
      />
      {error && <FieldError id="restore-error">{error}</FieldError>}
    </div>
  );
}

function Preview({ preview: p, error }: { preview: RestorePreview; error?: string }) {
  const rows: [string, string | number, string | number][] = [
    ["Firma", p.backup.company || "–", p.now.company || "–"],
    ["Rechnungen", p.backup.invoices, p.now.invoices],
    ["Angebote", p.backup.quotes, p.now.quotes],
    ["Belege", p.backup.receipts, p.now.receipts],
    ["Kunden", p.backup.customers, p.now.customers],
    ["Letzte Rechnung", p.backup.lastInvoice ?? "–", p.now.lastInvoice ?? "–"],
  ];
  const { documents, receipts } = p.missing;
  const lost = [documents.length && formatCount(documents.length, "festgeschriebenes Dokument", "festgeschriebene Dokumente"), receipts && formatCount(receipts, "Beleg", "Belege")].filter(Boolean).join(" und ");
  const one = documents.length + receipts === 1;
  return (
    <div className="space-y-4">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="border-b text-left align-bottom">
            <td className="w-[34%]" />
            <th scope="col" className="py-2 pr-3 font-medium">
              Sicherung{p.createdAt && <> <span className="whitespace-nowrap">vom {formatDate(p.createdAt)}</span></>}
            </th>
            <th scope="col" className="py-2 font-medium">
              Jetzt
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, backup, now]) => (
            <tr key={label} className="border-b align-top last:border-0">
              <th scope="row" className="py-2 pr-3 text-left font-normal text-muted-foreground">
                {label}
              </th>
              <td className="num py-2 pr-3 font-medium break-words">{backup}</td>
              <td className="num py-2 break-words">{now}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {lost && (
        <Notice>
          <p className="font-medium">
            {lost} von jetzt {one ? "fehlt" : "fehlen"} in der Sicherung und {one ? "ist" : "sind"} danach nicht mehr da.
          </p>
          {documents.length > 0 && <p className="num break-words">{documents.slice(-5).join(", ")}{documents.length > 5 && ` und ${documents.length - 5} weitere`}</p>}
        </Notice>
      )}
      {p.brokenFiles > 0 && (
        <Notice>
          <p className="font-medium">
            {formatCount(p.brokenFiles, "Datei fehlt oder ist", "Dateien fehlen oder sind")} in dieser Sicherung beschädigt. Hast du eine andere, nimm lieber die.
          </p>
        </Notice>
      )}
      <p className="text-sm text-muted-foreground">
        Die Sicherung ersetzt alles, was jetzt in quittiert steht. Deinen jetzigen Stand hebt quittiert auf, du kannst danach dorthin zurück. Dein Passwort für die Anmeldung bleibt gleich.
      </p>
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="flex items-start gap-2.5 rounded-lg border border-status-open/30 bg-status-open-bg p-3 text-sm">
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-open" aria-hidden />
      <div className="min-w-0 space-y-1">{children}</div>
    </div>
  );
}

/** Nach einem Zurückspielen: der Stand davor, mit dem Weg zurück. Löschen kann ihn nur, wer ihn wirklich nicht mehr braucht. */
export function PreviousStateRow({ state, savedLabel }: { state: PreviousState; savedLabel: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [pending, setPending] = useState(false);
  const run = async (action: () => Promise<ActionResult>, then?: () => void) => {
    setConfirm(null);
    setPending(true);
    const res = await action().catch(() => ({ ok: false as const, message: "Keine Verbindung zum Server. Lade die Seite neu und schau, welcher Stand zu sehen ist." }));
    setPending(false);
    if (!res.ok) return void toast.error(res.message);
    toast.success(res.message);
    then?.();
  };
  return (
    <li className="space-y-3 rounded-lg border p-3 text-sm">
      <p>
        <span className="font-medium">
          Stand vom <span className="num">{savedLabel}</span>
        </span>
        <span className="block text-muted-foreground">
          {state.company && `${state.company}, `}
          {formatCount(state.invoices, "Rechnung", "Rechnungen")}, {formatCount(state.receipts, "Beleg", "Belege")}
        </span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() =>
            setConfirm({
              title: "Diesen Stand zurückholen?",
              text: `quittiert zeigt dann wieder alles so wie am ${savedLabel}. Der jetzige Stand wird dafür aufgehoben, du kannst also auch wieder hierher zurück.`,
              action: "Stand zurückholen",
              run: () => void run(() => undoBackupRestore(state.id), () => router.push("/")),
            })
          }
        >
          {pending ? <Spinner /> : <Undo2 />} Zurückholen
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() =>
            setConfirm({
              title: "Aufgehobenen Stand löschen?",
              text: `Der Stand vom ${savedLabel} mit ${formatCount(state.invoices, "Rechnung", "Rechnungen")} und ${formatCount(state.receipts, "Beleg", "Belegen")} lässt sich danach nicht mehr zurückholen. Lösche ihn nur, wenn alles daraus auch im jetzigen Stand oder in einer Sicherung steht.`,
              action: "Stand löschen",
              destructive: true,
              run: () => void run(() => deleteSavedState(state.id)),
            })
          }
        >
          <Trash2 /> Löschen
        </Button>
      </div>
      <ConfirmDialog confirm={confirm} onClose={() => setConfirm(null)} />
    </li>
  );
}
