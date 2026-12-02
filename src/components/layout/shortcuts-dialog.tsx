"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { SHORTCUTS_EVENT, shortcutGroups } from "@/config/shortcuts";
import { trackDemo } from "@/lib/demo-track";

const noop = () => () => {};
const isMac = () => /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);

/** Öffnet die Liste aller Tastenkürzel von überall aus, ohne Zustand zu teilen. */
export const openShortcuts = () => window.dispatchEvent(new Event(SHORTCUTS_EVENT));

/** Liste aller Tastenkürzel: `?` öffnet sie, außer beim Tippen in einem Feld. Auch über die Befehlspalette und die Hilfe erreichbar. */
export function ShortcutsDialog() {
  const [open, setOpen] = useState(false);
  const mac = useSyncExternalStore(noop, isMac, () => true);

  useEffect(() => {
    if (open) trackDemo("kuerzel-liste-geoeffnet");
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "?" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable)) return;
      e.preventDefault();
      setOpen((o) => !o);
    };
    const onOpen = () => setOpen(true);
    document.addEventListener("keydown", onKey);
    window.addEventListener(SHORTCUTS_EVENT, onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(SHORTCUTS_EVENT, onOpen);
    };
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tastenkürzel</DialogTitle>
          <DialogDescription>Mit der Tastatur geht vieles schneller. Beim Tippen in einem Feld gilt nur, was mit {mac ? "⌘" : "Strg"} beginnt.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          {shortcutGroups.map((g) => (
            <section key={g.title} aria-label={g.title}>
              <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">{g.title}</h3>
              <ul className="divide-y rounded-lg border">
                {g.items.map((s) => (
                  <li key={s.label} className="flex items-center justify-between gap-4 px-3 py-2 text-sm">
                    <span>{s.label}</span>
                    <KbdGroup>
                      {s.keys.map((k) => (
                        <Kbd key={k}>{k === "mod" ? (mac ? "⌘" : "Strg") : k === "Enter" ? "↵" : k}</Kbd>
                      ))}
                    </KbdGroup>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
