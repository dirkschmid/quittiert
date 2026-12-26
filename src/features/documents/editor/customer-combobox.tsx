"use client";

import { useState } from "react";
import { Building2, Check, ChevronsUpDown, Landmark, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { EditorCustomer } from "../queries";

/** Was die Auswahl zeigt; der Editor gibt den ganzen Kunden hinein und bekommt ihn zurück */
type Option = Pick<EditorCustomer, "id" | "type" | "companyName" | "contactName" | "customerNumber" | "city" | "leitwegId">;

export function CustomerCombobox<C extends Option>({
  customers,
  value,
  onSelect,
  invalid,
}: {
  customers: C[];
  value: string | null;
  onSelect: (c: C) => void;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = customers.find((c) => c.id === value);
  const name = (c: Option) => c.companyName ?? c.contactName ?? c.customerNumber;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="field" role="combobox" aria-invalid={invalid || undefined} aria-expanded={open} aria-label={`Kunde: ${selected ? name(selected) : "noch keiner gewählt"}`} className="h-9 w-full">
          {selected ? (
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate">{name(selected)}</span>
              <span className="num shrink-0 text-xs text-muted-foreground">{selected.customerNumber}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">Kunde auswählen …</span>
          )}
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-80 p-0" align="start">
        <Command>
          <CommandInput placeholder="Name, Nummer oder Ort suchen …" />
          <CommandList>
            <CommandEmpty>Kein Kunde gefunden.</CommandEmpty>
            <CommandGroup>
              {customers.map((c) => (
                <CommandItem
                  key={c.id}
                  value={`${name(c)} ${c.customerNumber} ${c.city ?? ""} ${c.contactName ?? ""}`}
                  onSelect={() => {
                    onSelect(c);
                    setOpen(false);
                  }}
                >
                  {c.type === "COMPANY" ? <Building2 /> : <User />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{name(c)}</p>
                    <p className="num truncate text-xs text-muted-foreground">
                      {c.customerNumber}
                      {c.city ? ` · ${c.city}` : ""}
                    </p>
                  </div>
                  {c.leitwegId && <Landmark className="text-muted-foreground" aria-label="Leitweg-ID hinterlegt" />}
                  <Check className={cn("ml-1", value === c.id ? "opacity-100" : "opacity-0")} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
