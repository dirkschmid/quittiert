import Link from "next/link";
import { Button } from "@/components/ui/button";

/** „Nicht gefunden“ in der Sprache der App und immer mit einem Weg zurück. */
export function NotFoundView() {
  return (
    <div className="mx-auto flex min-h-[50svh] w-full max-w-md flex-col items-start justify-center gap-4 p-6">
      <h1 className="font-heading text-2xl font-semibold">Diese Seite gibt es nicht</h1>
      <p className="text-sm text-muted-foreground">Vielleicht ist der Link veraltet, oder der Eintrag wurde gelöscht. Vom Dashboard aus findest du alles wieder, am schnellsten über die Suche.</p>
      <Button asChild>
        <Link href="/">Zum Dashboard</Link>
      </Button>
    </div>
  );
}
