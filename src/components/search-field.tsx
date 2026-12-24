"use client";

import { Search } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

/** Suchfeld über Listen zum Nachschlagen (Regeln, Begriffe) */
export function SearchField({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder: string }) {
  return (
    <InputGroup className="h-9 bg-card max-sm:h-11">
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput type="search" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder={placeholder} />
    </InputGroup>
  );
}
