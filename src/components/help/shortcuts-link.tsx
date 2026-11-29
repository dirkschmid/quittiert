"use client";

import { Keyboard } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { openShortcuts } from "@/components/layout/shortcuts-dialog";

/** Karte in der Hilfe, die die Liste der Tastenkürzel öffnet. */
export function ShortcutsLink() {
  return (
    <button type="button" onClick={openShortcuts} className="group rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="h-full shadow-none transition-colors group-hover:bg-muted/40">
        <CardHeader className="flex-row items-start gap-3">
          <Keyboard className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="flex-1 space-y-1.5">
            <CardTitle>Tastenkürzel</CardTitle>
            <CardDescription>Alle Kürzel auf einen Blick. Mit ? geht die Liste von überall auf.</CardDescription>
          </div>
        </CardHeader>
      </Card>
    </button>
  );
}
