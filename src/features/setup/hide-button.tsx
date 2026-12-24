"use client";

import { EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTransition } from "react";
import { hideSetupChecklist } from "./actions";

export function HideChecklistButton() {
  const [pending, start] = useTransition();
  return (
    <Button type="button" variant="outline" size="sm" className="mt-2" disabled={pending} onClick={() => start(() => hideSetupChecklist())}>
      <EyeOff /> Ausblenden
    </Button>
  );
}
