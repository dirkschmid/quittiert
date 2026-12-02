"use client";

import { useEffect } from "react";
import { externalHost, trackDemo } from "@/lib/demo-track";

/** Zählt, wohin Besucher die Demo über einen Link verlassen (nur der Host, z. B. github.com). Nur in der Demo mit Statistik gerendert. */
export function DemoExits() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      const host = externalHost(a?.getAttribute("href") ?? null, location.origin);
      if (host) trackDemo("ausstieg-link", { ziel: host });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
