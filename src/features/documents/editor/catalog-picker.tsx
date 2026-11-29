"use client";

import { useState } from "react";
import { Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { catalogMatch, groupByCategory } from "@/features/services/categories";
import { formatCurrency } from "@/lib/format";
import { unitLabel } from "@/lib/units";

export type CatalogService = { id: string; title: string; description: string | null; titleEn?: string; descriptionEn?: string | null; defaultRate: number; unit: string; taxRate: number; category?: string | null };

/**
 * Leistung aus dem Katalog per Klick als Position einfügen: Bezeichnung, Beschreibung, Preis, Einheit und Steuersatz
 * werden übernommen. Die Suche findet Bezeichnung, Beschreibung und Kategorie; die Liste ist nach Kategorie gruppiert.
 */
export function CatalogPicker({ services, onPick }: { services: CatalogService[]; onPick: (s: CatalogService) => void }) {
  const [open, setOpen] = useState(false);
  const groups = groupByCategory(services);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Package /> Aus Leistungskatalog
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 max-w-[calc(100vw-2rem)] p-0" align="start">
        <Command filter={catalogMatch}>
          <CommandInput placeholder="Leistung suchen …" />
          <CommandList>
            <CommandEmpty>
              {services.length ? "Keine Leistung gefunden." : "Dein Katalog ist noch leer."}{" "}
              <a href="/einstellungen/leistungen" className="underline">
                Katalog pflegen
              </a>
            </CommandEmpty>
            {groups.map((g) => (
              <CommandGroup key={g.name} heading={g.name}>
                {g.items.map((s) => (
                  <CommandItem
                    key={s.id}
                    value={`${s.title} ${s.description ?? ""} ${s.category ?? ""}`}
                    onSelect={() => {
                      onPick(s);
                      setOpen(false);
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{s.title}</p>
                      {s.description && <p className="truncate text-xs text-muted-foreground">{s.description}</p>}
                    </div>
                    <span className="num shrink-0 text-xs text-muted-foreground">
                      {formatCurrency(s.defaultRate)} / {unitLabel(s.unit)}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
