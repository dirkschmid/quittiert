"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { catalogMatch } from "@/features/services/categories";
import { COMMON_ACCOUNTS, MORE_ACCOUNTS, accountLabel, type ExpenseAccount } from "@/lib/skr03";
import { cn } from "@/lib/utils";

/**
 * Kategorie eines Belegs wählen: zuerst die rund 12 alltäglichen Kategorien mit Beispielsatz, der Rest unter
 * „Weitere“. Kontonummern bleiben im Hintergrund (die Suche findet sie trotzdem, z. B. „4930“).
 */
export function CategoryPicker({ id, value, onChange, invalid }: { id?: string; value: string; onChange: (code: string) => void; invalid?: boolean }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selectedIsMore = MORE_ACCOUNTS.some((a) => a.code === value);
  const [showMore, setShowMore] = useState(selectedIsMore);
  const label = accountLabel(value);

  const item = (a: ExpenseAccount) => (
    <CommandItem
      key={a.code}
      value={`${a.label} ${a.example ?? ""} ${a.group} ${a.code}`}
      onSelect={() => {
        onChange(a.code);
        setOpen(false);
        setSearch("");
      }}
      className="items-start py-2"
    >
      <Check className={cn("mt-0.5 size-4 shrink-0", a.code === value ? "opacity-100" : "opacity-0")} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm">{a.label}</p>
        {a.example && <p className="text-xs text-muted-foreground">{a.example}</p>}
      </div>
    </CommandItem>
  );

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} aria-invalid={invalid || undefined} aria-label={`Kategorie: ${label ?? "noch keine gewählt"}`} className="h-10 w-full justify-between font-normal">
          <span className={cn("truncate", !label && "text-muted-foreground")}>{label ?? "Wofür war die Ausgabe?"}</span>
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(26rem,calc(100vw-2rem))] p-0" align="start">
        <Command filter={catalogMatch}>
          <CommandInput placeholder="Suchen, z. B. Software, Hotel, Bahn …" value={search} onValueChange={setSearch} />
          <CommandList className="max-h-[22rem]">
            <CommandEmpty>Keine passende Kategorie. Unsicher? Markier den Beleg als Klärungsbedarf.</CommandEmpty>
            <CommandGroup heading="Häufig">{COMMON_ACCOUNTS.map(item)}</CommandGroup>
            {showMore || search ? (
              <CommandGroup heading="Weitere">{MORE_ACCOUNTS.map(item)}</CommandGroup>
            ) : (
              <CommandGroup>
                <CommandItem value="__weitere" onSelect={() => setShowMore(true)} className="text-muted-foreground">
                  <ChevronDown className="size-4" aria-hidden /> Weitere Kategorien ({MORE_ACCOUNTS.length})
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
