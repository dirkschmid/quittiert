"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CircleAlert, CircleCheck, FolderCheck, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { FieldErrors } from "@/lib/action-result";
import { runBackupNow, saveBackupSchedule, testBackupFolder } from "./actions";
import type { BackupScheduleView } from "./config";
import { FREQUENCIES, MIN_BACKUP_PASSPHRASE, type BackupFrequency } from "./schedule";

export type ScheduleStatus = {
  lastOkAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
  nextAt: string | null;
};

const when = (iso: string) => new Date(iso).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });
const HOURS = Array.from({ length: 24 }, (_, h) => h);

function Row({ id, label, hint, error, children }: { id: string; label: string; hint?: React.ReactNode; error?: string[]; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error?.length ? (
        <p className="text-xs text-destructive" id={`${id}-error`}>
          {error[0]}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * Sicherung nach Zeitplan: ein Schalter, darunter erst bei Bedarf Ziel, Rhythmus, Aufbewahrung und Passwort.
 * Speichern prüft das Ziel; „Jetzt sichern“ nutzt die gespeicherten Einstellungen.
 */
export function BackupScheduleForm({ initial, status }: { initial: BackupScheduleView; status: ScheduleStatus }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [folder, setFolder] = useState(initial.folder);
  const [frequency, setFrequency] = useState<BackupFrequency>(initial.frequency);
  const [hour, setHour] = useState(String(initial.hour));
  const [keep, setKeep] = useState(String(initial.keep));
  const [encrypt, setEncrypt] = useState(initial.encrypted || !initial.folder);
  const [passphrase, setPassphrase] = useState("");
  const [repeat, setRepeat] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sameDisk, setSameDisk] = useState<boolean | null>(null);
  const [pending, start] = useTransition();
  const [running, startRun] = useTransition();

  const save = () =>
    start(async () => {
      const r = await saveBackupSchedule({
        ...(enabled ? { enabled: "on" } : {}),
        ...(encrypt ? { encrypt: "on" } : {}),
        frequency,
        hour,
        keep,
        folder,
        passphrase,
        passphraseRepeat: repeat,
      });
      if (r.ok) {
        setErrors({});
        setPassphrase("");
        setRepeat("");
        setSameDisk(r.data?.sameDisk ?? null);
        toast.success(r.message);
      } else {
        setErrors(r.fieldErrors ?? {});
        toast.error(r.message);
      }
    });

  const test = () =>
    start(async () => {
      const r = await testBackupFolder(folder);
      setSameDisk(r.ok ? (r.data?.sameDisk ?? null) : null);
      setErrors((e) => ({ ...e, folder: r.ok ? undefined : [r.message] }));
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  const runNow = () =>
    startRun(async () => {
      const r = await runBackupNow();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  const failed = !!status.lastError && (!status.lastOkAt || (status.lastAttemptAt ?? "") > status.lastOkAt);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <label htmlFor="b-enabled" className="text-sm font-medium">
            Automatisch sichern
          </label>
          <p className="text-sm text-muted-foreground">Die App legt nach Zeitplan eine vollständige Sicherung in einem Ordner ab, zum Beispiel auf einer eingebundenen NAS-Freigabe.</p>
        </div>
        <Switch id="b-enabled" checked={enabled} onCheckedChange={setEnabled} />
      </div>

      {(initial.enabled || initial.folder || status.lastAttemptAt) && (
        <div className="flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm" role="status">
          {failed ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-status-overdue" aria-hidden /> : <CircleCheck className="mt-0.5 size-4 shrink-0 text-status-paid" aria-hidden />}
          <div className="min-w-0 space-y-0.5">
            <p className="font-medium">
              {failed
                ? `Letzter Versuch am ${when(status.lastAttemptAt!)} fehlgeschlagen.`
                : status.lastOkAt
                  ? `Zuletzt gesichert am ${when(status.lastOkAt)}.`
                  : "Noch keine Sicherung nach Zeitplan."}
            </p>
            {failed && <p className="text-xs break-words text-muted-foreground">{status.lastError}</p>}
            {initial.enabled && status.nextAt && <p className="text-xs text-muted-foreground">Nächste Sicherung am {when(status.nextAt)}.</p>}
          </div>
        </div>
      )}

      {enabled && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Row
              id="b-folder"
              label="Ordner"
              error={errors.folder}
              hint={
                sameDisk ? (
                  <span className="text-status-open">Liegt auf demselben Datenträger wie die App-Daten und schützt deshalb nicht vor dessen Ausfall.</span>
                ) : (
                  <>Vollständiger Pfad auf dem Server. Bei Docker ein eingebundenes Volume, etwa <code>/sicherungen</code>.</>
                )
              }
            >
              <div className="flex gap-2">
                <Input
                  id="b-folder"
                  value={folder}
                  onChange={(e) => {
                    setFolder(e.target.value);
                    setSameDisk(null);
                  }}
                  placeholder="/Volumes/NAS/quittiert"
                  className="font-mono text-sm"
                  aria-invalid={!!errors.folder || undefined}
                  aria-describedby={errors.folder ? "b-folder-error" : undefined}
                  autoComplete="off"
                  spellCheck={false}
                />
                <Button type="button" variant="outline" onClick={test} disabled={pending || !folder.trim()}>
                  <FolderCheck /> Prüfen
                </Button>
              </div>
            </Row>
          </div>

          <Row id="b-frequency" label="Rhythmus">
            <Select value={frequency} onValueChange={(v) => setFrequency(v as BackupFrequency)}>
              <SelectTrigger id="b-frequency" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FREQUENCIES.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Row>

          <Row id="b-hour" label="Uhrzeit" hint="Läuft der Server zu dieser Zeit nicht, holt die App die Sicherung beim nächsten Start nach.">
            <Select value={hour} onValueChange={setHour}>
              <SelectTrigger id="b-hour" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HOURS.map((h) => (
                  <SelectItem key={h} value={String(h)}>
                    <span className="num">{String(h).padStart(2, "0")}:00 Uhr</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Row>

          <Row id="b-keep" label="Sicherungen behalten" error={errors.keep} hint="Ältere löscht die App. Andere Dateien im Ordner bleiben unberührt.">
            <Input id="b-keep" value={keep} onChange={(e) => setKeep(e.target.value)} inputMode="numeric" className="num w-28" aria-invalid={!!errors.keep || undefined} />
          </Row>

          <div className="flex items-start justify-between gap-4 sm:col-span-2">
            <div className="space-y-1">
              <label htmlFor="b-encrypt" className="text-sm font-medium">
                Verschlüsseln
              </label>
              <p className="text-sm text-muted-foreground">Empfohlen, sobald der Ordner nicht nur dir gehört. Entschlüsseln geht mit <code>scripts/backup-crypt.sh</code> oder openssl.</p>
            </div>
            <Switch id="b-encrypt" checked={encrypt} onCheckedChange={setEncrypt} />
          </div>

          {encrypt && (
            <>
              <Row
                id="b-pass"
                label={initial.encrypted ? "Neues Passwort" : "Passwort"}
                error={errors.passphrase}
                hint={initial.encrypted ? "Leer lassen, um das bisherige zu behalten." : `Mindestens ${MIN_BACKUP_PASSPHRASE} Zeichen.`}
              >
                <Input id="b-pass" type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} autoComplete="new-password" aria-invalid={!!errors.passphrase || undefined} />
              </Row>
              <Row id="b-pass2" label="Passwort wiederholen" error={errors.passphraseRepeat}>
                <Input id="b-pass2" type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" aria-invalid={!!errors.passphraseRepeat || undefined} />
              </Row>
              <p className="text-xs text-muted-foreground sm:col-span-2">
                Notiere das Passwort außerhalb der App, etwa im Passwort-Manager. Ohne es lässt sich keine Sicherung wiederherstellen.
              </p>
            </>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={save} disabled={pending}>
          Speichern
        </Button>
        {initial.folder && (
          <Button type="button" variant="ghost" onClick={runNow} disabled={running || pending}>
            <Play /> {running ? "Sichert …" : "Jetzt sichern"}
          </Button>
        )}
      </div>
    </div>
  );
}
