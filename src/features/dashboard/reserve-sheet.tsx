"use client";

import { PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { TaxReserveCard } from "@/features/tax-reserve/tax-reserve-card";
import type { DashboardData } from "./types";

/** Die Rücklage-Details (und das Feld „schon zurückgelegt“) liegen hinter einem Knopf, nicht mehr auf der Startseite. */
export function ReserveSheet({ taxReserve, label = "Rücklage ansehen", className }: { taxReserve: NonNullable<DashboardData["taxReserve"]>; label?: string; className?: string }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className={className ?? "self-start"}>
          <PiggyBank /> {label}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <SheetHeader className="border-b p-6">
          <SheetTitle>Steuer-Rücklage</SheetTitle>
          <SheetDescription>Was du aus bezahlten Rechnungen für Steuern beiseitelegen solltest und was schon liegt.</SheetDescription>
        </SheetHeader>
        <div className="p-6">
          <TaxReserveCard {...taxReserve} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
