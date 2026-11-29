"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import Link from "next/link";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { helpEntry, type HelpId } from "@/lib/help";

type HelpContextValue = { open: (id: HelpId) => void };
const HelpContext = createContext<HelpContextValue | null>(null);

/** Öffnet das eine Hilfe-Panel der App (seitlich). Ohne Provider passiert nichts, der Tooltip reicht dann. */
export const useHelp = () => useContext(HelpContext);

const SECTIONS = [
  ["what", "Was ist das?"],
  ["when", "Wann trifft es zu?"],
  ["app", "Was macht die App?"],
] as const;

/** Ein einziges Seitenpanel für alle Erklärungen: ruhig, immer gleich aufgebaut, Esc schließt. */
export function HelpProvider({ children }: { children: React.ReactNode }) {
  const [id, setId] = useState<HelpId | null>(null);
  const open = useCallback((next: HelpId) => setId(next), []);
  const value = useMemo(() => ({ open }), [open]);
  const entry = id ? helpEntry(id) : null;
  return (
    <HelpContext.Provider value={value}>
      {children}
      <Sheet open={!!entry} onOpenChange={(o) => !o && setId(null)}>
        <SheetContent className="w-full gap-0 sm:max-w-md">
          {entry && (
            <>
              <SheetHeader className="border-b p-6">
                <SheetTitle className="font-heading text-xl">{entry.title}</SheetTitle>
                <SheetDescription>{entry.short}</SheetDescription>
              </SheetHeader>
              <div className="space-y-6 overflow-y-auto p-6 text-sm leading-relaxed">
                {SECTIONS.map(([key, label]) => (
                  <section key={key} className="space-y-1.5">
                    <h3 className="font-medium">{label}</h3>
                    <p className="text-muted-foreground">{entry[key]}</p>
                  </section>
                ))}
                {entry.link && (
                  <Link href={entry.link.href} onClick={() => setId(null)} className="inline-block text-sm font-medium underline underline-offset-4">
                    {entry.link.label}
                  </Link>
                )}
                {entry.law && <p className="border-t pt-4 text-xs text-muted-foreground">Zum Nachlesen: {entry.law}</p>}
                <p className="text-xs text-muted-foreground">
                  Allgemeine Erklärung, keine Steuerberatung.{" "}
                  <Link href="/hilfe" onClick={() => setId(null)} className="underline underline-offset-2">
                    Alle Begriffe
                  </Link>
                </p>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </HelpContext.Provider>
  );
}
