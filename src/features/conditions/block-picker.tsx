"use client";

import { useState } from "react";
import { Check, ScrollText, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { catalogMatch } from "@/features/services/categories";
import { cn } from "@/lib/utils";
import { blockLineFor, hasBlock, hasEnglish, type ConditionBlockData } from "./blocks";

/**
 * Textbausteine an- und abhaken: Ein Haken fügt „**Titel:** Text“ an die Konditionen an, ein zweiter Klick nimmt die
 * Zeile wieder heraus. Was du danach im Text änderst, bleibt im Dokument (der Baustein ist eine Kopie).
 */
export function ConditionBlockPicker({
  blocks,
  lines,
  onChange,
  lang = "DE",
}: {
  blocks: (ConditionBlockData & { id: string })[];
  lines: string[];
  onChange: (lines: string[]) => void;
  /** Sprache des Dokuments: eingefügt wird die passende Fassung */
  lang?: "DE" | "EN";
}) {
  const [open, setOpen] = useState(false);
  const active = blocks.filter((b) => hasBlock(lines, b)).length;

  const toggle = (b: ConditionBlockData) => {
    const clean = lines.map((l) => l.trim()).filter(Boolean);
    onChange(hasBlock(clean, b) ? clean.filter((l) => !hasBlock([l], b)) : [...clean, blockLineFor(b, lang)]);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-7 gap-1.5 text-xs">
          <ScrollText className="size-3.5" /> Bausteine
          {active > 0 && <span className="num text-muted-foreground">{active}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(24rem,calc(100vw-2rem))] p-0" align="end">
        <Command filter={catalogMatch}>
          <CommandInput placeholder="Baustein suchen …" />
          <CommandList className="max-h-[22rem]">
            <CommandEmpty>Kein passender Baustein.</CommandEmpty>
            <CommandGroup>
              {blocks.map((b) => {
                const on = hasBlock(lines, b);
                const en = lang === "EN" && hasEnglish(b);
                return (
                  <CommandItem key={b.id} value={`${b.title} ${b.titleEn} ${b.key} ${b.text}`} onSelect={() => toggle(b)} className="items-start py-2">
                    <Check className={cn("mt-0.5 size-4 shrink-0", on ? "opacity-100" : "opacity-0")} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        {en ? b.titleEn : b.title}
                        {lang === "EN" && !en && <span className="ml-1.5 text-xs text-muted-foreground">nur deutsch</span>}
                      </p>
                      <p className="line-clamp-2 text-xs text-muted-foreground">{en ? b.textEn : b.text}</p>
                    </div>
                  </CommandItem>
                );
              })}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup>
              {/* Neuer Tab: der Entwurf bleibt mit allen ungespeicherten Änderungen offen */}
              <CommandItem
                value="__verwalten"
                onSelect={() => {
                  setOpen(false);
                  window.open("/einstellungen/textbausteine", "_blank", "noopener");
                }}
                className="text-muted-foreground"
              >
                <Settings2 className="size-4" /> Bausteine verwalten (neuer Tab)
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
