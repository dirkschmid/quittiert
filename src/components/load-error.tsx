"use client";

import { useEffect, useState } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { claimAutoReload, errorDigest } from "@/lib/client/auto-reload";

/**
 * Fehlerseite, wenn eine Seite nicht lädt. Häufigste Gründe sind vorübergehend: Der Server wacht gerade erst auf (Hosting
 * mit Ruhezustand), oder der Tab stammt noch von der Version vor einem Update. Beides behebt ein Neuladen der ganzen
 * Seite, deshalb passiert das einmal von selbst; `retry()` von Next.js holt nach einem Update keine neuen Skripte.
 */
export function LoadError({ error }: { error: unknown }) {
  // Erst nach dem Einhängen entscheiden: sessionStorage gibt es nur im Browser
  const [auto, setAuto] = useState<boolean | null>(null);
  useEffect(() => {
    console.error(error);
    const again = claimAutoReload(window.location.pathname);
    const show = setTimeout(() => setAuto(again), 0);
    const reload = again ? setTimeout(() => window.location.reload(), 1200) : undefined;
    return () => {
      clearTimeout(show);
      clearTimeout(reload);
    };
  }, [error]);

  const digest = errorDigest(error);
  if (auto !== false)
    return (
      <div className="flex min-h-[50svh] items-center justify-center gap-3 p-6 text-sm text-muted-foreground" role="status">
        <Spinner className="size-5" /> Einen Moment, die Seite wird noch einmal geladen …
      </div>
    );
  return (
    <div className="mx-auto flex min-h-[50svh] max-w-md flex-col items-start justify-center gap-4 p-6" role="alert">
      <h1 className="font-heading text-2xl font-semibold">Die Seite konnte nicht geladen werden</h1>
      <p className="text-sm text-muted-foreground">Prüf deine Internetverbindung und versuch es noch einmal. Was du schon gespeichert hast, ist nicht betroffen.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => window.location.reload()}>
          <RotateCw /> Erneut versuchen
        </Button>
        <Button variant="outline" asChild>
          {/* Bewusst kein <Link>: lädt die App neu, statt im fehlerhaften Zustand weiterzuklicken */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">Zum Dashboard</a>
        </Button>
      </div>
      {digest && <p className="num text-xs text-muted-foreground">Kennung für das Server-Protokoll: {digest}</p>}
    </div>
  );
}
