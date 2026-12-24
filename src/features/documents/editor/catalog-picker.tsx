"use client";

import { useState } from "react";
import { Package } from "lucide-react";
import { Picker } from "@/components/picker";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { catalogMatch, groupByCategory } from "@/features/services/categories";
import { formatCurrency } from "@/lib/format";
import { unitLabel } from "@/lib/units";
import type { DraftItem } from "../types";

export type CatalogService = { id: string; title: string; description: string | null; titleEn?: string; descriptionEn?: string | null; defaultRate: number; unit: string; taxRate: number; category?: string | null };

/** Was eine Position von der Leistung übernimmt; ohne Umsatzsteuer oder bei Reverse Charge bleibt der Steuersatz der Position */
export const fromCatalog = (s: CatalogService, opts: { smallBusiness: boolean; reverseCharge: boolean }): Partial<DraftItem> => ({
  title: s.title,
  description: s.description ?? "",
  unitCode: s.unit,
  unitPrice: s.defaultRate.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 4 }),
  ...(!opts.smallBusiness && !opts.reverseCharge && { taxRate: String(s.taxRate), taxCategory: s.taxRate > 0 ? "S" : "E" }),
});

/**
 * Leistung aus dem Katalog per Klick als Position einfügen: Bezeichnung, Beschreibung, Preis, Einheit und Steuersatz
 * werden übernommen. Die Suche findet Bezeichnung, Beschreibung und Kategorie; die Liste ist nach Kategorie gruppiert.
 */
export function CatalogPicker({ services, onPick, section }: { services: CatalogService[]; onPick: (s: CatalogService) => void; /** Knopf an einem Abschnitt: kurz beschriftet */ section?: string }) {
  const [open, setOpen] = useState(false);
  const groups = groupByCategory(services);
  return (
    <Picker
      open={open}
      onOpenChange={setOpen}
      title="Leistung wählen"
      description="Leistung aus dem Katalog als Position einfügen"
      trigger={
        <Button type="button" variant="outline" size="sm">
          <Package />{" "}
          {section ? (
            <>
              Katalog<span className="sr-only"> für {section}</span>
            </>
          ) : (
            "Aus Leistungskatalog"
          )}
        </Button>
      }
    >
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
    </Picker>
  );
}
