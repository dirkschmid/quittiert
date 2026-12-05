"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, Check, ChevronsUpDown, FolderKanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { TrackerContext } from "./queries";

export type CustomerProject = { customerId: string | null; projectId: string | null };

/** Kunde/Projekt in einem Schritt wählen – Projekte erscheinen unter ihrem Kunden. */
export function CustomerProjectPicker({
  ctx,
  value,
  onChange,
  compact,
  className,
  placeholder = "Kunde / Projekt",
}: {
  ctx: Pick<TrackerContext, "customers" | "projects">;
  value: CustomerProject;
  onChange: (v: CustomerProject) => void;
  compact?: boolean;
  className?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const customer = ctx.customers.find((c) => c.id === value.customerId);
  const project = ctx.projects.find((p) => p.id === value.projectId);
  const label = project ? project.name : customer?.name;
  // Kopfzeile: Wo der Platz knapp wird (unter 2xl), steht das Kundenkürzel statt des Namens; der Projektname wird zuerst gekürzt
  const code = customer?.shortCode ?? null;
  const short = code ? (project ? `${code} · ${project.name}` : code) : label;
  const fullName = [code, project?.name, customer?.name].filter(Boolean);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={compact ? "ghost" : "outline"}
          role="combobox"
          aria-expanded={open}
          aria-label={compact && label ? `Kunde oder Projekt wählen, aktuell ${[...new Set(fullName)].join(" ")}` : "Kunde oder Projekt wählen"}
          title={compact && label ? [customer?.name, project?.name].filter(Boolean).join(" · ") : undefined}
          className={cn("justify-between gap-2 font-normal", compact ? "h-7 max-w-44 px-2" : "h-9 w-full", className)}
        >
          <span className="flex min-w-0 items-center gap-2">
            {project ? (
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: project.color }} />
            ) : (
              <FolderKanban className="size-3.5 shrink-0 text-muted-foreground" />
            )}
            {compact && short !== label ? (
              <>
                <span className="hidden truncate 2xl:inline">{label}</span>
                <span className="truncate 2xl:hidden">{short}</span>
              </>
            ) : (
              <span className={cn("truncate", !label && "text-muted-foreground")}>{label ?? placeholder}</span>
            )}
            {project && !compact && <span className="truncate text-xs text-muted-foreground">· {customer?.name}</span>}
          </span>
          {!compact && <ChevronsUpDown className="opacity-50" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="start">
        <Command>
          <CommandInput placeholder="Kunde oder Projekt suchen …" />
          <CommandList className="max-h-80">
            <CommandEmpty>Nichts gefunden.</CommandEmpty>
            {ctx.customers.map((c) => {
              const projects = ctx.projects.filter((p) => p.customerId === c.id);
              return (
                <CommandGroup key={c.id} heading={c.name}>
                  <CommandItem
                    value={`${c.name} ${c.shortCode ?? ""}`}
                    onSelect={() => {
                      onChange({ customerId: c.id, projectId: null });
                      setOpen(false);
                    }}
                  >
                    <Building2 className="text-muted-foreground" />
                    <span className="flex-1 truncate">{c.name}</span>
                    <span className="text-xs text-muted-foreground">ohne Projekt</span>
                    <Check className={cn(value.customerId === c.id && !value.projectId ? "opacity-100" : "opacity-0")} />
                  </CommandItem>
                  {projects.map((p) => (
                    <CommandItem
                      key={p.id}
                      value={`${c.name} ${p.name}`}
                      onSelect={() => {
                        onChange({ customerId: c.id, projectId: p.id });
                        setOpen(false);
                      }}
                      className="pl-6"
                    >
                      <span className="size-2.5 rounded-full" style={{ background: p.color }} />
                      <span className="flex-1 truncate">{p.name}</span>
                      {p.status === "PAUSED" && <span className="text-xs text-muted-foreground">pausiert</span>}
                      <Check className={cn(value.projectId === p.id ? "opacity-100" : "opacity-0")} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              );
            })}
          </CommandList>
        </Command>
        {/* Projekte liegen unter Kunden › Projekte; von hier aus führt ein Weg dorthin */}
        <div className="border-t p-1">
          <Link
            href="/kunden?tab=projekte"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FolderKanban className="size-4" /> {ctx.projects.length ? "Projekte und Budgets verwalten" : "Projekt anlegen"}
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
