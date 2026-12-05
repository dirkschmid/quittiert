"use client";

import { useTransition } from "react";
import { hideSetupChecklist } from "./actions";

export function HideChecklistButton() {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => hideSetupChecklist())} className="tap-target mt-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline disabled:opacity-50">
      Ausblenden
    </button>
  );
}
