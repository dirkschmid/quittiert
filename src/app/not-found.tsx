import type { Metadata } from "next";
import { NotFoundView } from "@/components/not-found-view";

export const metadata: Metadata = { title: "Seite nicht gefunden" };

/** Adresse, die es in quittiert nicht gibt: ohne Menü, deshalb füllt der Hinweis das ganze Fenster. */
export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col justify-center bg-background text-foreground">
      <NotFoundView />
    </main>
  );
}
