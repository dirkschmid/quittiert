import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { authMode } from "@/lib/auth/session";
import { configuredSetupCode, MIN_PASSWORD_LENGTH } from "@/lib/auth/local-auth";
import { SetupForm } from "./setup-form";
import { hosting } from "@/lib/hosting";

export const metadata: Metadata = { title: "Einrichtung" };

/** Erster Aufruf einer neuen Installation: Passwort festlegen, abgesichert mit dem Code aus dem Server-Protokoll. */
export default function SetupPage() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md space-y-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <LogoMark className="size-12" />
          <Wordmark className="-mt-1 text-lg" />
          <div>
            <h1 className="font-heading text-3xl font-medium tracking-[-0.04em]">Willkommen</h1>
            <p className="mt-1 text-sm text-muted-foreground">Lege ein Passwort fest. Danach führt dich die App durch die ersten Schritte.</p>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <Suspense fallback={<div className="h-[300px]" />}>
            <SetupBody />
          </Suspense>
        </div>
        <section className="space-y-2 px-1 text-sm text-muted-foreground">
          <h2 className="font-medium text-foreground">Wo finde ich den Einrichtungs-Code?</h2>
          <p>Er schützt eine neue Installation davor, dass jemand anderes sie zuerst einrichtet.</p>
          <Suspense fallback={null}>
            <CodeHelp />
          </Suspense>
        </section>
      </div>
    </main>
  );
}

/** Wo der Code steht, je nach Betriebsart; zur Laufzeit geprüft, nicht beim Build */
async function CodeHelp() {
  await connection();
  if (configuredSetupCode())
    return (
      <p>
        Hier ist er selbst gewählt: Es ist der Wert, den du beim Einrichten als <code className="rounded bg-muted px-1 py-0.5 text-xs">SETUP_CODE</code> eingetragen hast. Groß- und
        Kleinschreibung und Bindestriche spielen keine Rolle.
      </p>
    );
  if (hosting() === "sliplane")
    return (
      <p>
        Sliplane: Öffne in deinem Projekt den Dienst <span className="font-medium text-foreground">quittiert</span> und dort die Logs. Dort steht eine Zeile mit
        „Einrichtungs-Code“.
      </p>
    );
  return (
    <>
      <p>Die App schreibt ihn beim Start in ihr Protokoll:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Docker: <code className="rounded bg-muted px-1 py-0.5 text-xs">docker compose logs quittiert</code>
        </li>
        <li>
          Fly.io: <code className="rounded bg-muted px-1 py-0.5 text-xs">fly logs</code>
        </li>
        <li>Auf dem eigenen Rechner: im Terminal, in dem die App läuft</li>
      </ul>
      <p>
        Einfacher beim Hosting-Anbieter: eine Umgebungsvariable <code className="rounded bg-muted px-1 py-0.5 text-xs">SETUP_CODE</code> mit einem selbst gewählten Code (mindestens
        8 Buchstaben oder Ziffern) eintragen und die App neu starten.
      </p>
    </>
  );
}

/** Zweite Absicherung zum Proxy (der leitet nach der Einrichtung schon vorher um) */
async function SetupBody() {
  await connection();
  if (authMode() === "on") redirect("/login");
  if (authMode() === "demo") redirect("/");
  return <SetupForm minLength={MIN_PASSWORD_LENGTH} />;
}
