"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/** `save` meldet, ob es geklappt hat; `discard` stellt den gespeicherten Stand her (Next hält verlassene Seiten samt Eingaben im Speicher) */
type Unsaved = { save: () => Promise<boolean>; discard: () => void };

let current: Unsaved | null = null;
let ask: ((go: () => void) => void) | null = null;
let dismiss: (() => void) | null = null;

/** Seite per Code verlassen (Suche, Auswahlfeld): fragt nach, wenn etwas nicht gespeichert ist. Links fängt `<UnsavedGuard>` selbst ab. */
export function leavePage(go: () => void) {
  if (current && ask) ask(go);
  else go();
}

/** Formular mit offenen Änderungen anmelden. Neu laden und Schließen fragt der Browser, alles andere `<UnsavedGuard>`. */
export function useUnsavedChanges(dirty: boolean, handlers: Unsaved) {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  useEffect(() => {
    if (!dirty) return;
    const own: Unsaved = { save: () => latest.current.save(), discard: () => latest.current.discard() };
    current = own;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      if (current === own) current = null;
      // Seite trotz offener Rückfrage gewechselt (zweimal Zurück): Hier gibt es nichts mehr zu speichern
      dismiss?.();
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty]);
}

/** Navigation API (Zurück-Taste abfangen); fehlt sie im Browser, geht Zurück wie bisher ohne Rückfrage */
type TraverseEvent = Event & { navigationType: string; destination: { url: string; key: string } };
type NavigationApi = EventTarget & { traverseTo: (key: string) => unknown };

/** Eine Rückfrage für die ganze App, egal ob Menü, Zurück-Knopf, Brotkrumen oder Suche (DESIGN_PRINCIPLES §1a) */
export function UnsavedGuard() {
  const router = useRouter();
  const [target, setTarget] = useState<{ go: () => void } | null>(null);
  const [pending, startTransition] = useTransition();
  const passing = useRef(false);

  useEffect(() => {
    ask = (go) => setTarget({ go });
    dismiss = () => setTarget(null);
    // Formulare, die von der Seite wegführen (Abmelden), tragen data-leaves
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target;
      if (!current || !(form instanceof HTMLFormElement) || !("leaves" in form.dataset)) return;
      e.preventDefault();
      e.stopPropagation();
      setTarget({ go: () => form.requestSubmit() });
    };
    const onClick = (e: MouseEvent) => {
      if (!current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname || url.pathname.startsWith("/api/")) return;
      // Next-Links achten auf defaultPrevented und wechseln dann nicht
      e.preventDefault();
      // Ein offenes Menü schließt sich sonst nicht und läge unter der Rückfrage
      link.closest("[role=menu], [role=dialog]")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      setTarget({ go: () => router.push(url.pathname + url.search + url.hash) });
    };
    const navigation = (window as unknown as { navigation?: NavigationApi }).navigation;
    const onNavigate = (event: Event) => {
      const e = event as TraverseEvent;
      if (!current || passing.current || e.navigationType !== "traverse" || !e.cancelable) return;
      // Gleiche Seite: Zurück schließt nur eine Auswahl oder ein Fenster
      if (new URL(e.destination.url).pathname === window.location.pathname) return;
      e.preventDefault();
      const key = e.destination.key;
      setTarget({
        go: () => {
          passing.current = true;
          navigation?.traverseTo(key);
          setTimeout(() => (passing.current = false), 500);
        },
      });
    };
    window.addEventListener("click", onClick, true);
    window.addEventListener("submit", onSubmit, true);
    navigation?.addEventListener("navigate", onNavigate);
    return () => {
      ask = null;
      dismiss = null;
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("submit", onSubmit, true);
      navigation?.removeEventListener("navigate", onNavigate);
    };
  }, [router]);

  const leave = () => {
    current = null;
    setTarget(null);
    target?.go();
  };
  return (
    <AlertDialog open={!!target} onOpenChange={(o) => !o && !pending && setTarget(null)}>
      <AlertDialogContent className="data-[size=default]:sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>Änderungen speichern?</AlertDialogTitle>
          <AlertDialogDescription>Deine letzten Änderungen sind noch nicht gespeichert. Ohne Speichern gehen sie verloren.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Weiter bearbeiten</AlertDialogCancel>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => {
              current?.discard();
              leave();
            }}
          >
            Nicht speichern
          </Button>
          <AlertDialogAction
            disabled={pending}
            onClick={(e) => {
              e.preventDefault();
              startTransition(async () => {
                // Klappt es nicht, bleibt die Seite offen und zeigt, was fehlt
                if (!current || (await current.save())) leave();
                else setTarget(null);
              });
            }}
          >
            {pending && <Spinner />} Speichern
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
