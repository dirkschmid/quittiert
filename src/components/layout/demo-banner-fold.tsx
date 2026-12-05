"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Auf dem Handy nimmt das Demo-Band sonst ein Fünftel der Höhe weg: Dort steht nur die erste Zeile, der Rest klappt auf.
 * Ab Tablet-Breite bleibt alles sichtbar.
 */
export function DemoBannerFold({ headline, children }: { headline: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex items-baseline gap-3">
        {headline}
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="ml-auto inline-flex shrink-0 items-center gap-1 font-medium underline underline-offset-2 md:hidden">
          {open ? "Weniger" : "Mehr zur Demo"} <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      </div>
      <div className={cn("contents", !open && "max-md:hidden")}>{children}</div>
    </>
  );
}
