"use client";

import { Calculator, PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { TaxReserveCard } from "@/features/tax-reserve/tax-reserve-card";
import type { DashboardData } from "./types";

/**
 * Rechenweg zum verfügbaren Netto und die Rücklage-Details (mit dem Feld „schon zurückgelegt“) hinter einem Knopf.
 * Ohne eingestellte Rücklage bleibt der Rechenweg allein.
 */
export function ReserveSheet({ taxReserve, breakdown, label, className }: { taxReserve: DashboardData["taxReserve"]; breakdown?: React.ReactNode; label?: string; className?: string }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className={className ?? "self-start"}>
          {taxReserve ? (
            <>
              <PiggyBank />
              {label ?? (
                <span>
                  Rücklage<span className="max-sm:sr-only"> ansehen</span>
                </span>
              )}
            </>
          ) : (
            <>
              <Calculator /> Rechenweg
            </>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        <SheetHeader className="border-b p-6">
          <SheetTitle>{taxReserve ? "Steuer-Rücklage" : "Verfügbares Netto"}</SheetTitle>
          <SheetDescription>{taxReserve ? "Was du aus bezahlten Rechnungen für Steuern beiseitelegen solltest und was schon liegt." : "So kommt der Betrag zustande."}</SheetDescription>
        </SheetHeader>
        <div className="space-y-6 p-6">
          {breakdown && (
            <section className="space-y-2">
              <h3 className="text-sm font-medium">So rechnet sich dein verfügbares Netto</h3>
              {breakdown}
            </section>
          )}
          {taxReserve && <TaxReserveCard {...taxReserve} />}
        </div>
      </SheetContent>
    </Sheet>
  );
}
