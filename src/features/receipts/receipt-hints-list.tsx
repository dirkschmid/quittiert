"use client";

import Link from "next/link";
import { Lightbulb, TriangleAlert } from "lucide-react";
import { HelpHint } from "@/components/help/help-hint";
import type { ReceiptHint } from "@/lib/receipt-hints";
import { cn } from "@/lib/utils";

/** Stolpersteine zum gewählten Beleg: kurz, nur wenn sie zutreffen, Details hinter ⓘ. */
export function ReceiptHintsList({ hints, label = "Hinweise zur Zuordnung" }: { hints: ReceiptHint[]; label?: string }) {
  if (!hints.length) return null;
  return (
    <ul className="space-y-2" aria-label={label}>
      {hints.map((h) => {
        const Icon = h.tone === "warn" ? TriangleAlert : Lightbulb;
        return (
          <li
            key={h.id}
            data-hint={h.id}
            className={cn("flex gap-2.5 rounded-lg border px-3 py-2.5 text-sm", h.tone === "warn" ? "border-status-open/30 bg-status-open-bg" : "border-info/20 bg-info-bg")}
          >
            <Icon className={cn("mt-0.5 size-4 shrink-0", h.tone === "warn" ? "text-status-open" : "text-info")} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 font-medium">
                {h.title}
                {h.help && <HelpHint id={h.help} />}
              </p>
              <p className="text-muted-foreground">{h.text}</p>
              {h.link && (
                <Link href={h.link.href} className="mt-1 inline-block text-xs font-medium underline underline-offset-2">
                  {h.link.label}
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
