"use client";

import "./globals.css";
import { LoadError } from "@/components/load-error";

/** Fehler im Grundgerüst selbst: ersetzt die ganze Seite, deshalb mit eigenem html und body. */
export default function GlobalError({ error }: { error: unknown }) {
  return (
    <html lang="de">
      <body className="min-h-svh bg-background text-foreground">
        <title>Seite nicht geladen · quittiert</title>
        <main>
          <LoadError error={error} />
        </main>
      </body>
    </html>
  );
}
