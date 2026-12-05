import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ProgressRing } from "@/components/ui/progress-ring";
import type { DashboardData } from "./types";

/** Jahresabschluss: eine Zeile mit Fortschritt, die zur Checkliste führt (Dezember bis Juli, bis abgeschlossen). */
export function YearCloseCard({ close }: { close: NonNullable<DashboardData["yearClose"]> }) {
  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardContent className="p-0">
        <Link href={`/berichte/jahresabschluss?jahr=${close.year}`} className="flex items-center gap-3 rounded-xl p-4 outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring sm:px-6">
          <ProgressRing value={close.done} max={close.total} label={`Jahresabschluss ${close.year}: ${close.done} von ${close.total} erledigt`} />
          <span className="min-w-0 flex-1">
            <span className="font-heading block text-base font-semibold">Jahr {close.year} abschließen</span>
            <span className="num block text-sm text-muted-foreground">
              {close.done} von {close.total} erledigt · Belege, Voranmeldungen, Offene Posten, Steuer-Paket
            </span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      </CardContent>
    </Card>
  );
}
