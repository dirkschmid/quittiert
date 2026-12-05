import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { authMode } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Anmelden" };

export default function LoginPage({ searchParams }: { searchParams: Promise<{ weiter?: string }> }) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <LogoMark className="size-12" />
          <Wordmark className="-mt-1 text-lg" />
          <div>
            <h1 className="font-heading text-3xl font-medium tracking-[-0.04em]">Willkommen zurück</h1>
            <p className="mt-1 text-sm text-muted-foreground">Melde dich an, um deine Buchhaltung zu öffnen.</p>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <Suspense fallback={<div className="h-[118px]" />}>
            <LoginBody searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

/** Zur Laufzeit entscheiden: Ohne Passwort geht es zur Einrichtung. */
async function LoginBody({ searchParams }: { searchParams: Promise<{ weiter?: string }> }) {
  await connection();
  const mode = authMode();
  if (mode === "setup") redirect("/einrichtung");
  if (mode === "demo") redirect("/");
  if (mode === "on") return <LoginForm searchParams={searchParams} />;
  return (
    <div className="space-y-2 text-sm">
      <p className="font-medium">Noch kein Passwort</p>
      <p className="text-muted-foreground">In der Entwicklung ist die App bis dahin ohne Anmeldung erreichbar. Ein Passwort legst du unter <a href="/einrichtung" className="underline underline-offset-2">Einrichtung</a> fest.</p>
    </div>
  );
}
