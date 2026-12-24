"use client";

import { useFieldErrors } from "@/hooks/use-field-errors";
import { useState, useTransition } from "react";
import { GuideLink } from "@/features/guides/guide-link";
import { toast } from "sonner";
import { CircleAlert, CircleCheck, PlugZap, Play } from "lucide-react";
import { Disclosure } from "@/components/disclosure";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { runBackupNow, saveBackupSchedule, testBackupTarget } from "./actions";
import type { BackupScheduleView, TargetType } from "./config";
import { FREQUENCIES, MIN_BACKUP_PASSPHRASE, type BackupFrequency } from "./schedule";

export type ScheduleStatus = {
  lastOkAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
  nextAt: string | null;
};

const when = (iso: string) => new Date(iso).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });
const HOURS = Array.from({ length: 24 }, (_, h) => h);

const TARGETS: { value: TargetType; label: string; hint: string }[] = [
  { value: "folder", label: "Ordner auf dem Server", hint: "z. B. eine eingebundene NAS-Freigabe" },
  { value: "sftp", label: "SFTP", hint: "z. B. Hetzner Storage Box, NAS mit SSH" },
  { value: "webdav", label: "WebDAV", hint: "z. B. Nextcloud, ownCloud, Storage Box" },
  { value: "s3", label: "S3-Speicher", hint: "z. B. Backblaze B2, Cloudflare R2, Hetzner Object Storage, MinIO" },
];

function Row({ id, label, hint, error, className, children }: { id: string; label: string; hint?: React.ReactNode; error?: string[]; className?: string; children: React.ReactNode }) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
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

/** Geheimnis-Feld: leer lassen behält den gespeicherten Wert */
function SecretInput({ id, value, onChange, stored, invalid }: { id: string; value: string; onChange: (v: string) => void; stored: boolean; invalid?: boolean }) {
  return (
    <Input
      id={id}
      type="password"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={stored ? "gespeichert, leer lassen zum Behalten" : undefined}
      autoComplete="new-password"
      aria-invalid={invalid || undefined}
    />
  );
}

/**
 * Sicherung nach Zeitplan: ein Schalter, darunter erst bei Bedarf Ziel, Rhythmus, Aufbewahrung und Passwort.
 * Speichern prüft das Ziel; „Jetzt sichern“ nutzt die gespeicherten Einstellungen.
 */
export function BackupScheduleForm({ initial, status }: { initial: BackupScheduleView; status: ScheduleStatus }) {
  const t = initial.target;
  const [enabled, setEnabled] = useState(initial.enabled);
  const [targetType, setTargetType] = useState<TargetType>(t.type);
  const [f, setF] = useState({
    folder: t.type === "folder" ? t.folder : "",
    sftpHost: t.type === "sftp" ? t.host : "",
    sftpPort: t.type === "sftp" ? String(t.port) : "22",
    sftpUser: t.type === "sftp" ? t.username : "",
    sftpPassword: "",
    sftpKey: "",
    sftpPath: t.type === "sftp" ? t.path : "quittiert",
    davUrl: t.type === "webdav" ? t.url : "",
    davUser: t.type === "webdav" ? t.username : "",
    davPassword: "",
    s3Endpoint: t.type === "s3" ? t.endpoint : "",
    s3Region: t.type === "s3" ? t.region : "",
    s3Bucket: t.type === "s3" ? t.bucket : "",
    s3Prefix: t.type === "s3" ? t.prefix : "quittiert",
    s3AccessKey: t.type === "s3" ? t.accessKeyId : "",
    s3Secret: "",
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement> | string) => setF((x) => ({ ...x, [k]: typeof e === "string" ? e : e.target.value }));
  const [s3PathStyle, setS3PathStyle] = useState(t.type === "s3" ? t.pathStyle : false);
  const [frequency, setFrequency] = useState<BackupFrequency>(initial.frequency);
  const [hour, setHour] = useState(String(initial.hour));
  const [keep, setKeep] = useState(String(initial.keep));
  const [encrypt, setEncrypt] = useState(initial.encrypted || !initial.configured);
  const [passphrase, setPassphrase] = useState("");
  const [repeat, setRepeat] = useState("");
  const [errors, setErrors] = useFieldErrors({ ...f, frequency, hour, keep, passphrase, passphraseRepeat: repeat }, { passphrase: ["passphraseRepeat"] });
  const [sameDisk, setSameDisk] = useState<boolean | null>(null);
  const [pending, start] = useTransition();
  const [running, startRun] = useTransition();

  const targetInput = () => ({ targetType, ...f, ...(s3PathStyle ? { s3PathStyle: "on" } : {}) });
  const err = (k: string) => errors[k];
  const inv = (k: string) => !!errors[k]?.length || undefined;

  const save = () =>
    start(async () => {
      const r = await saveBackupSchedule({
        ...targetInput(),
        ...(enabled ? { enabled: "on" } : {}),
        ...(encrypt ? { encrypt: "on" } : {}),
        frequency,
        hour,
        keep,
        passphrase,
        passphraseRepeat: repeat,
      });
      if (r.ok) {
        setErrors({});
        setPassphrase("");
        setRepeat("");
        setF((x) => ({ ...x, sftpPassword: "", sftpKey: "", davPassword: "", s3Secret: "" }));
        setSameDisk(r.data?.sameDisk ?? null);
        toast.success(r.data?.note ? `${r.message} ${r.data.note}` : r.message);
      } else {
        setErrors(r.fieldErrors ?? {});
        toast.error(r.message);
      }
    });

  const test = () =>
    start(async () => {
      const r = await testBackupTarget(targetInput());
      setSameDisk(r.ok ? (r.data?.sameDisk ?? null) : null);
      if (r.ok) {
        setErrors({});
        toast.success(r.message);
      } else {
        setErrors(r.fieldErrors ?? {});
        toast.error(r.message);
      }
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
          <p className="text-sm text-muted-foreground">Die App legt nach Zeitplan eine vollständige Sicherung ab: in einem Ordner, per SFTP, WebDAV oder in einem S3-Speicher.</p>
          <GuideLink slug="sicherung" />
        </div>
        <Switch id="b-enabled" checked={enabled} onCheckedChange={setEnabled} />
      </div>

      {(initial.enabled || initial.configured || status.lastAttemptAt) && (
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Row id="b-target" label="Ziel" className="sm:col-span-2" hint={TARGETS.find((x) => x.value === targetType)?.hint}>
            <Select value={targetType} onValueChange={(v) => setTargetType(v as TargetType)}>
              <SelectTrigger id="b-target" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TARGETS.map((x) => (
                  <SelectItem key={x.value} value={x.value}>
                    {x.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Row>

          {targetType === "folder" && (
            <Row
              id="b-folder"
              label="Ordner"
              className="sm:col-span-2"
              error={err("folder")}
              hint={
                sameDisk ? (
                  <span className="text-status-open">Liegt auf demselben Datenträger wie die App-Daten und schützt deshalb nicht vor dessen Ausfall.</span>
                ) : (
                  <>Vollständiger Pfad auf dem Server. Bei Docker ein eingebundenes Volume, etwa <code>/sicherungen</code>.</>
                )
              }
            >
              <Input
                id="b-folder"
                value={f.folder}
                onChange={(e) => {
                  set("folder")(e);
                  setSameDisk(null);
                }}
                placeholder="/Volumes/NAS/quittiert"
                className="font-mono text-sm"
                aria-invalid={inv("folder")}
                autoComplete="off"
                spellCheck={false}
              />
            </Row>
          )}

          {targetType === "sftp" && (
            <>
              <Row id="b-sftp-host" label="Server" error={err("sftpHost")}>
                <Input id="b-sftp-host" value={f.sftpHost} onChange={set("sftpHost")} placeholder="u123456.your-storagebox.de" autoComplete="off" spellCheck={false} aria-invalid={inv("sftpHost")} />
              </Row>
              <Row id="b-sftp-port" label="Port" error={err("sftpPort")} hint="Meist 22, bei der Storage Box 23.">
                <Input id="b-sftp-port" value={f.sftpPort} onChange={set("sftpPort")} inputMode="numeric" className="num w-28" aria-invalid={inv("sftpPort")} />
              </Row>
              <Row id="b-sftp-user" label="Benutzer">
                <Input id="b-sftp-user" value={f.sftpUser} onChange={set("sftpUser")} autoComplete="off" spellCheck={false} />
              </Row>
              <Row id="b-sftp-pass" label="Passwort" hint={t.type === "sftp" && t.hasPrivateKey ? "Anmeldung über den gespeicherten Schlüssel." : undefined}>
                <SecretInput id="b-sftp-pass" value={f.sftpPassword} onChange={set("sftpPassword")} stored={t.type === "sftp" && t.hasPassword} />
              </Row>
              <Row id="b-sftp-path" label="Ordner auf dem Server" className="sm:col-span-2" hint="Wird angelegt, falls es ihn noch nicht gibt.">
                <Input id="b-sftp-path" value={f.sftpPath} onChange={set("sftpPath")} className="font-mono text-sm" autoComplete="off" spellCheck={false} />
              </Row>
              <Disclosure variant="plain" className="sm:col-span-2" title="Mit privatem Schlüssel anmelden" summary={t.type === "sftp" && t.hasPrivateKey ? "gespeichert" : undefined}>
                <Row id="b-sftp-key" label="Privater Schlüssel (OpenSSH)" hint="Ohne Passphrase. Ersetzt beim Speichern den bisherigen Schlüssel.">
                  <Textarea id="b-sftp-key" value={f.sftpKey} onChange={set("sftpKey")} rows={4} className="font-mono text-xs" placeholder="-----BEGIN OPENSSH PRIVATE KEY-----" spellCheck={false} />
                </Row>
              </Disclosure>
              {t.type === "sftp" && t.hostKey && (
                <p className="text-xs break-all text-muted-foreground sm:col-span-2">
                  Server-Schlüssel beim Einrichten gemerkt: <code>{t.hostKey}</code>. Meldet sich unter dieser Adresse ein anderer Server, bricht die Sicherung ab.
                </p>
              )}
            </>
          )}

          {targetType === "webdav" && (
            <>
              <Row id="b-dav-url" label="Adresse" className="sm:col-span-2" error={err("davUrl")} hint="Der Ordner für die Sicherungen, etwa https://cloud.example.org/remote.php/dav/files/name/quittiert">
                <Input id="b-dav-url" value={f.davUrl} onChange={set("davUrl")} placeholder="https://" className="font-mono text-sm" autoComplete="off" spellCheck={false} aria-invalid={inv("davUrl")} />
              </Row>
              <Row id="b-dav-user" label="Benutzer">
                <Input id="b-dav-user" value={f.davUser} onChange={set("davUser")} autoComplete="off" spellCheck={false} />
              </Row>
              <Row id="b-dav-pass" label="Passwort" hint="Bei Nextcloud besser ein eigenes App-Passwort.">
                <SecretInput id="b-dav-pass" value={f.davPassword} onChange={set("davPassword")} stored={t.type === "webdav" && t.hasPassword} />
              </Row>
            </>
          )}

          {targetType === "s3" && (
            <>
              <Row id="b-s3-endpoint" label="Endpunkt" className="sm:col-span-2" hint="Leer für AWS. Sonst die S3-Adresse des Anbieters, etwa https://s3.eu-central-003.backblazeb2.com">
                <Input id="b-s3-endpoint" value={f.s3Endpoint} onChange={set("s3Endpoint")} placeholder="https://" className="font-mono text-sm" autoComplete="off" spellCheck={false} />
              </Row>
              <Row id="b-s3-bucket" label="Bucket" error={err("s3Bucket")}>
                <Input id="b-s3-bucket" value={f.s3Bucket} onChange={set("s3Bucket")} autoComplete="off" spellCheck={false} aria-invalid={inv("s3Bucket")} />
              </Row>
              <Row id="b-s3-region" label="Region" hint="Steht beim Anbieter, bei R2 „auto“.">
                <Input id="b-s3-region" value={f.s3Region} onChange={set("s3Region")} placeholder="eu-central-1" autoComplete="off" spellCheck={false} />
              </Row>
              <Row id="b-s3-access" label="Zugriffsschlüssel">
                <Input id="b-s3-access" value={f.s3AccessKey} onChange={set("s3AccessKey")} autoComplete="off" spellCheck={false} className="font-mono text-sm" />
              </Row>
              <Row id="b-s3-secret" label="Geheimer Schlüssel">
                <SecretInput id="b-s3-secret" value={f.s3Secret} onChange={set("s3Secret")} stored={t.type === "s3" && t.hasSecret} />
              </Row>
              <Row id="b-s3-prefix" label="Ordner im Bucket" hint="Andere Dateien im Bucket bleiben unberührt.">
                <Input id="b-s3-prefix" value={f.s3Prefix} onChange={set("s3Prefix")} className="font-mono text-sm" autoComplete="off" spellCheck={false} />
              </Row>
              <div className="flex items-center justify-between gap-4 self-end pb-2">
                <label htmlFor="b-s3-path" className="text-sm">
                  Pfad-Adressierung (MinIO)
                </label>
                <Switch id="b-s3-path" checked={s3PathStyle} onCheckedChange={setS3PathStyle} />
              </div>
            </>
          )}

          <div className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={test} disabled={pending}>
              <PlugZap /> Verbindung prüfen
            </Button>
          </div>

          <Row id="b-frequency" label="Rhythmus">
            <Select value={frequency} onValueChange={(v) => setFrequency(v as BackupFrequency)}>
              <SelectTrigger id="b-frequency" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FREQUENCIES.map((x) => (
                  <SelectItem key={x.value} value={x.value}>
                    {x.label}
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

          <Row id="b-keep" label="Sicherungen behalten" error={err("keep")} hint="Ältere löscht die App. Andere Dateien im Ziel bleiben unberührt.">
            <Input id="b-keep" value={keep} onChange={(e) => setKeep(e.target.value)} inputMode="numeric" className="num w-28" aria-invalid={inv("keep")} />
          </Row>

          <div className="flex items-start justify-between gap-4 sm:col-span-2">
            <div className="space-y-1">
              <label htmlFor="b-encrypt" className="text-sm font-medium">
                Verschlüsseln
              </label>
              <p className="text-sm text-muted-foreground">Empfohlen, sobald das Ziel nicht nur dir gehört. Entschlüsseln geht mit <code>scripts/backup-crypt.sh</code> oder openssl.</p>
            </div>
            <Switch id="b-encrypt" checked={encrypt} onCheckedChange={setEncrypt} />
          </div>

          {encrypt && (
            <>
              <Row
                id="b-pass"
                label={initial.encrypted ? "Neues Passwort" : "Passwort"}
                error={err("passphrase")}
                hint={initial.encrypted ? "Leer lassen, um das bisherige zu behalten." : `Mindestens ${MIN_BACKUP_PASSPHRASE} Zeichen.`}
              >
                <Input id="b-pass" type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} autoComplete="new-password" aria-invalid={inv("passphrase")} />
              </Row>
              <Row id="b-pass2" label="Passwort wiederholen" error={err("passphraseRepeat")}>
                <Input id="b-pass2" type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" aria-invalid={inv("passphraseRepeat")} />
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
        {initial.configured && (
          <Button type="button" variant="outline" onClick={runNow} disabled={running || pending}>
            <Play /> {running ? "Sichert …" : "Jetzt sichern"}
          </Button>
        )}
      </div>
    </div>
  );
}
