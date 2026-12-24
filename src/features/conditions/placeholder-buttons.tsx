"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLACEHOLDERS } from "./blocks";

/** Platzhalter am Textende einfügen; der Knopf sagt, was dort später steht */
export function PlaceholderButtons({ text, onChange }: { text: string; onChange: (text: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Platzhalter einfügen">
      {PLACEHOLDERS.map((p) => (
        <Button key={p.key} type="button" variant="outline" size="sm" onClick={() => onChange(`${text}${text && !text.endsWith(" ") ? " " : ""}{${p.key}}`)}>
          <Plus /> {p.label}
        </Button>
      ))}
    </div>
  );
}
