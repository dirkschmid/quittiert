import { Suspense, ViewTransition } from "react";

/**
 * Suspense mit weichem Übergang: Der Platzhalter blendet schnell aus, der echte Inhalt kommt kurz danach
 * leicht von unten herein (CSS .reveal-out und .reveal-in in globals.css). `default="none"` hält die Boxen ruhig,
 * wenn gerade etwas anderes übergeht. Ohne Browser-Unterstützung erscheint der Inhalt einfach sofort.
 */
export function Reveal({ fallback, children }: { fallback?: React.ReactNode; children: React.ReactNode }) {
  if (fallback == null) return <Suspense fallback={null}>{children}</Suspense>;
  return (
    <Suspense
      fallback={
        <ViewTransition exit="reveal-out" default="none">
          {fallback}
        </ViewTransition>
      }
    >
      <ViewTransition enter="reveal-in" default="none">
        {children}
      </ViewTransition>
    </Suspense>
  );
}
