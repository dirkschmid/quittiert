"use client";

import { Button } from "@/components/ui/button";
import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, CircleAlert, TriangleAlert, Eye, EyeOff } from "lucide-react";
import type { CheckResult } from "@/lib/xrechnung-check";
import { cn } from "@/lib/utils";

/**
 * Visueller E-Rechnung-Check (gilt für ZUGFeRD-PDF und XRechnung): grün = erfüllt, rot = blockiert, gelb = Hinweis.
 * `optional`: Der Kunde ist keine Behörde (keine Leitweg-ID). Dann bleibt der Kopf ruhig und grau statt rot; ohne die
 * offenen Punkte bekommt er eine normale PDF statt einer E-Rechnung.
 */
export function XRechnungCheckList({ results, compact, optional }: { results: CheckResult[]; compact?: boolean; optional?: boolean }) {
  const errors = results.filter((r) => !r.ok && r.level === "error").length;
  const warnings = results.filter((r) => !r.ok && r.level === "warning").length;
  const passed = results.filter((r) => r.ok).length;
  // Progressive Disclosure: offene Punkte zuerst, Erfülltes nur auf Wunsch
  const [showPassed, setShowPassed] = useState(false);
  const sorted = [...results].sort((a, b) => rank(a) - rank(b)).filter((r) => showPassed || !r.ok);

  return (
    <div className="space-y-3">
      <div
        className={cn(
          "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium",
          optional && (errors || warnings)
            ? "bg-muted text-muted-foreground"
            : errors
              ? "bg-status-overdue-bg text-status-overdue"
              : warnings
                ? "bg-status-open-bg text-status-open"
                : "bg-status-paid-bg text-status-paid",
        )}
        role="status"
      >
        {errors ? <CircleAlert className="size-4" /> : warnings ? <TriangleAlert className="size-4" /> : <CheckCircle2 className="size-4" />}
        <span className="flex-1">
          {optional && errors
            ? `Für die E-Rechnung ${errors === 1 ? "fehlt" : "fehlen"} noch ${errors} ${errors === 1 ? "Punkt" : "Punkte"}, sonst bekommt dein Kunde eine normale PDF`
            : errors
              ? `Noch ${errors} ${errors === 1 ? "Punkt" : "Punkte"} bis zur E-Rechnung`
              : warnings
                ? "Bereit, mit Hinweisen"
                : "Bereit für die E-Rechnung"}
        </span>
        <span className="num text-xs">
          {passed}/{results.length}
        </span>
      </div>
      {sorted.length > 0 && <ul className="space-y-2">
        {sorted.map((r) => (
          <li key={r.id} className="flex gap-2.5 text-sm">
            {r.ok ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-status-paid" aria-label="erfüllt" />
            ) : r.level === "error" ? (
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-status-overdue" aria-label="Fehler" />
            ) : (
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-open" aria-label="Hinweis" />
            )}
            <div className="min-w-0 flex-1">
              <p className={cn(r.ok && "text-muted-foreground")}>{r.label}</p>
              {!r.ok && !compact && (
                <p className="text-xs text-muted-foreground">
                  {r.hint}
                  {r.fix === "settings" && (
                    <>
                      {" "}
                      <Link href="/einstellungen" className="font-medium text-foreground underline-offset-2 hover:underline">
                        Zu den Einstellungen
                      </Link>
                    </>
                  )}
                </p>
              )}
              {r.ref && showPassed && <p className="num text-xs text-muted-foreground/70">{r.ref}</p>}
            </div>
          </li>
        ))}
      </ul>}
      {passed > 0 && (
        <Button type="button" variant="outline" size="sm" onClick={() => setShowPassed((v) => !v)} aria-expanded={showPassed}>
          {showPassed ? <EyeOff /> : <Eye />} {showPassed ? "Erfüllte Punkte ausblenden" : `${passed} erfüllte ${passed === 1 ? "Punkt" : "Punkte"} anzeigen`}
        </Button>
      )}
    </div>
  );
}

const rank = (r: CheckResult) => (r.ok ? 2 : r.level === "error" ? 0 : 1);
