import Link from "next/link";
import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { CircleAlert, CircleCheck, DatabaseBackup } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { authMode } from "@/lib/auth/session";
import { backupAlarm, STALE_DAYS } from "@/features/system/backup-alarm";
import { readBackupStatus } from "@/features/system/backup-status";
import { isDemo } from "@/lib/demo";
import { BackupScheduleForm } from "@/features/system/scheduled-backup/backup-schedule-form";
import { readBackupSchedule, scheduleView } from "@/features/system/scheduled-backup/config";
import { nextSlot } from "@/features/system/scheduled-backup/schedule";
import { PreviousStateRow, RestoreBackup } from "@/features/system/restore/restore-dialog";
import { previousStates } from "@/features/system/restore/restore";
import { runHealthChecks } from "@/features/system/health";
import { APP_BUILT_AT, APP_COMMIT, APP_VERSION } from "@/lib/version";
import { LICENSE_NAME, SOURCE_URL } from "@/lib/brand";
import { availableUpdate } from "@/lib/server/update-check-server";
import { hosting } from "@/lib/hosting";
import { AccessLogCard } from "@/features/system/access/access-log-card";

export const metadata: Metadata = { title: "Datensicherung & System" };

/** Neue Version verfügbar: kurz, wie man aktualisiert (je nach Betriebsart). Ohne neue Version: nichts. */
async function UpdateCard() {
  await connection();
  const update = await availableUpdate();
  if (!update) return null;
  return (
    <Card id="update" className="scroll-mt-20 lg:col-span-2 border-info/30 bg-info-bg shadow-none">
      <CardHeader>
        <CardTitle>
          Version <span className="num">{update.version}</span> ist verfügbar
        </CardTitle>
        <CardDescription>
          Du nutzt <span className="num">{APP_VERSION}</span>.{" "}
          <a href={update.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
            Was ist neu?
          </a>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>Vor dem Start der neuen Version sichert die App ihre Datenbank selbst. So aktualisierst du:</p>
        {hosting() === "sliplane" ? (
          <p>
            <span className="font-medium">Sliplane:</span> in deinem Projekt den Dienst <span className="font-medium">quittiert</span> öffnen und{" "}
            <span className="font-medium">Redeploy</span> wählen. Nach etwa einer Minute läuft die neue Version.
          </p>
        ) : (
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <span className="font-medium">Docker:</span> im Ordner mit der <code className="text-xs">docker-compose.yml</code>{" "}
            <code className="rounded bg-background px-1 py-0.5 text-xs">docker compose pull && docker compose up -d</code>
          </li>
          <li>
            <span className="font-medium">Fly.io:</span> <code className="rounded bg-background px-1 py-0.5 text-xs">npm run deploy:fly</code> im aktuellen Quellcode
          </li>
          <li>
            <span className="font-medium">NAS-Skript:</span> <code className="rounded bg-background px-1 py-0.5 text-xs">npm run deploy:nas</code>
          </li>
        </ul>
        )}
      </CardContent>
    </Card>
  );
}

async function Health() {
  await connection();
  const checks = await runHealthChecks();
  const auth = authMode();
  const all = [...checks, { id: "auth", label: "Anmeldung", ok: auth === "on" || auth === "demo", detail: auth === "on" ? "Passwortschutz aktiv" : auth === "demo" ? "Demo: ohne Anmeldung, jede Nacht zurückgesetzt" : "Noch kein Passwort: Die App ist ohne Anmeldung erreichbar. Passwort festlegen unter /einrichtung" }];
  const okCount = all.filter((c) => c.ok).length;
  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardHeader className="border-b py-6">
        <CardTitle>Systemzustand</CardTitle>
        <CardDescription>
          {okCount === all.length ? "Alles bereit." : `${all.length - okCount} von ${all.length} Punkten brauchen Aufmerksamkeit.`}
        </CardDescription>
      </CardHeader>
      <ul className="divide-y">
        {all.map((c) => (
          <li key={c.id} className="flex items-start gap-3 px-6 py-3.5 text-sm">
            {c.ok ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-status-paid" aria-label="bereit" /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-status-overdue" aria-label="Problem" />}
            <div className="min-w-0">
              <p className="font-medium">{c.label}</p>
              <p className="text-xs break-all text-muted-foreground">{c.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" }) : "noch nie";

async function ScheduledBackup() {
  await connection();
  const [schedule, status] = [readBackupSchedule(), await readBackupStatus()];
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Sicherung nach Zeitplan</CardTitle>
        <CardDescription>Sichert alles regelmäßig in einen eigenen Ordner, ohne dass du daran denken musst.</CardDescription>
      </CardHeader>
      <CardContent>
        {isDemo() ? (
          <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
            In der Demo abgeschaltet, damit der Server keine Verbindungen zu fremden Zielen aufbaut. In deiner eigenen Installation sicherst du hier in einen Ordner, per SFTP, WebDAV oder in einen S3-Speicher.
          </p>
        ) : (
          <BackupScheduleForm
            initial={scheduleView(schedule)}
            status={{
              lastOkAt: status.lastScheduledAt,
              lastAttemptAt: status.lastScheduledAttemptAt,
              lastError: status.lastScheduledError,
              nextAt: schedule.enabled ? nextSlot(schedule.frequency, schedule.hour, new Date()).toISOString() : null,
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}

async function ExternalBackup() {
  await connection();
  const status = await readBackupStatus();
  const alarm = backupAlarm(status);
  const ok = alarm.level === "ok";
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Kopie außerhalb des Servers</CardTitle>
        <CardDescription>
          Fällt der Server aus, brauchst du eine Sicherung an einem zweiten Ort. Sie zählt, sobald sie nach Zeitplan abgelegt, abgeholt oder heruntergeladen wurde.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3 text-sm">
          {ok ? (
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-status-paid" aria-label="in Ordnung" />
          ) : (
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-status-overdue" aria-label="Problem" />
          )}
          <p className="font-medium">
            {alarm.level === "never"
              ? "Noch keine Sicherung außerhalb des Servers abgeholt."
              : ok
                ? `Letzte Sicherung ${alarm.ageDays === 0 ? "heute" : `vor ${alarm.ageDays} ${alarm.ageDays === 1 ? "Tag" : "Tagen"}`}.`
                : `Letzte Sicherung vor ${alarm.ageDays} Tagen. Die automatische Sicherung läuft nicht.`}
          </p>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
          <dt className="text-muted-foreground">Nach Zeitplan</dt>
          <dd className="num">{when(status.lastScheduledAt)}</dd>
          <dt className="text-muted-foreground">Abruf von außen</dt>
          <dd className="num">{when(status.lastPullAt)}</dd>
          <dt className="text-muted-foreground">Download von Hand</dt>
          <dd className="num">{when(status.lastDownloadAt)}</dd>
        </dl>
        <p className="text-xs text-muted-foreground">
          Ist die letzte Sicherung älter als {STALE_DAYS} Tage, warnt dich das Dashboard.
        </p>
      </CardContent>
    </Card>
  );
}

async function PreviousStates() {
  await connection();
  const states = isDemo() ? [] : previousStates();
  if (!states.length) return null;
  return (
    <section aria-labelledby="aufgehoben" className="space-y-2">
      <h3 id="aufgehoben" className="text-sm font-medium">
        Vor dem Zurückspielen aufgehoben
      </h3>
      <ul className="space-y-2">
        {states.map((s) => (
          <PreviousStateRow key={s.id} state={s} savedLabel={when(s.savedAt)} />
        ))}
      </ul>
    </section>
  );
}

export default function Page() {
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      {/* Eine neue Version steht zuerst: der einzige Punkt hier, der etwas von dir will */}
      <Reveal fallback={null}>
        <UpdateCard />
      </Reveal>
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>Datensicherung</CardTitle>
          <CardDescription>
            Alles aus quittiert in einer ZIP-Datei, falls der Server ausfällt oder du umziehst. Zum Nachsehen und Weitergeben gibt es das{" "}
            <Link href="/berichte" className="font-medium text-foreground underline-offset-2 hover:underline">
              Steuer-Paket unter Berichte
            </Link>
            .
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <a href="/api/system/backup">
                <DatabaseBackup /> Backup herunterladen
              </a>
            </Button>
            {!isDemo() && <RestoreBackup />}
          </div>
          <Reveal fallback={null}>
            <PreviousStates />
          </Reveal>
          <div className="space-y-1 text-xs text-muted-foreground">
            <p>Bewahre Sicherungen an einem zweiten Ort auf. Rechnungen und Belege musst du 8 Jahre aufheben, Bücher und Aufzeichnungen 10 Jahre.</p>
          </div>
        </CardContent>
      </Card>
      <Reveal fallback={<Skeleton className="h-48 rounded-xl" />}>
        <ExternalBackup />
      </Reveal>
      <Reveal fallback={<Skeleton className="h-64 rounded-xl" />}>
        <ScheduledBackup />
      </Reveal>
      <Reveal fallback={<Skeleton className="h-80 rounded-xl" />}>
        <Health />
      </Reveal>
      <Reveal fallback={<Skeleton className="h-64 rounded-xl lg:col-span-2" />}>
        <AccessLogCard />
      </Reveal>

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>Version</CardTitle>
          <CardDescription>Welcher Stand gerade läuft. Was sich je Version geändert hat, steht im CHANGELOG.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
            <dt className="text-muted-foreground">Version</dt>
            <dd className="num font-medium">{APP_VERSION}</dd>
            <dt className="text-muted-foreground">Build</dt>
            <dd className="num">{APP_COMMIT || "–"}</dd>
            <dt className="text-muted-foreground">Erstellt</dt>
            <dd className="num">{APP_BUILT_AT ? new Date(APP_BUILT_AT).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" }) : "–"}</dd>
            <dt className="text-muted-foreground">Lizenz</dt>
            <dd>
              {LICENSE_NAME} ·{" "}
              <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-primary">
                Quellcode
              </a>
            </dd>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
