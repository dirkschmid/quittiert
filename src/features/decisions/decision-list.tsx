"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { SearchField } from "@/components/search-field";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { matches } from "@/lib/text-search";
import { cn } from "@/lib/utils";
import type { Decision, DecisionSection } from "./data";

/**
 * Regeln zum Nachschlagen: Die Abschnitte sind zugeklappt und dienen selbst als Übersicht, die Suche öffnet Treffer.
 * Alles offen war am Handy eine Seite von zwanzig Bildschirmen.
 */
export function DecisionList({ sections }: { sections: DecisionSection[] }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string[]>([]);
  // Ein Lesezeichen auf Abschnitt oder Regel klappt seinen Abschnitt auf, sonst zeigte es auf Verstecktes
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const section = id && sections.find((s) => s.id === id || s.items.some((d) => d.id === id));
    if (!section) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- der Anker ist erst im Browser bekannt
    setOpen([section.id]);
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
  }, [sections]);
  const searching = query.trim() !== "";
  const found = sections.map((s) => ({ ...s, items: s.items.filter((d) => matches(query, [s.title, d.title, d.rule, d.why])) })).filter((s) => s.items.length > 0);
  const count = found.reduce((n, s) => n + s.items.length, 0);

  return (
    <div className="max-w-4xl space-y-4">
      <SearchField value={query} onChange={setQuery} label="Regeln durchsuchen" placeholder="z. B. Storno, Rücklage, Nummer" />
      <p role="status" className={cn("text-sm text-muted-foreground", !searching && "sr-only")}>
        {searching ? (count ? `${count} ${count === 1 ? "Regel" : "Regeln"} gefunden` : `Nichts zu „${query.trim()}“ gefunden. Versuch es mit einem kürzeren Wort.`) : ""}
      </p>
      {found.map((s) => {
        const isOpen = searching || open.includes(s.id);
        return (
          <Card key={s.id} id={s.id} className="scroll-mt-24 gap-0 overflow-hidden py-0 shadow-none">
            <h2>
            {searching ? (
              <span className="block px-4 py-4 sm:px-6">
                <SectionHead s={s} />
              </span>
            ) : (
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`${s.id}-regeln`}
                onClick={() => setOpen((o) => (o.includes(s.id) ? o.filter((x) => x !== s.id) : [...o, s.id]))}
                className="flex w-full items-center gap-3 px-4 py-4 text-left outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-6"
              >
                <SectionHead s={s} />
                <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} aria-hidden />
              </button>
            )}
            </h2>
            <ul id={`${s.id}-regeln`} hidden={!isOpen} className="divide-y border-t">
              {s.items.map((d) => (
                <DecisionRow key={d.id} d={d} />
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}

function SectionHead({ s }: { s: DecisionSection }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block font-heading text-lg font-semibold tracking-[-0.02em]">
        {s.title} <span className="num text-sm font-normal text-muted-foreground">{s.items.length}</span>
      </span>
      <span className="block text-sm text-muted-foreground">{s.intro}</span>
    </span>
  );
}

function DecisionRow({ d }: { d: Decision }) {
  return (
    <li id={d.id} className="scroll-mt-24 space-y-1.5 px-4 py-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h3 className="text-sm font-medium">{d.title}</h3>
        {d.status === "offen" && <Badge variant="warning">Fehlt noch</Badge>}
      </div>
      <p className="text-sm">{d.rule}</p>
      <p className="text-sm text-muted-foreground">
        {d.status === "offen" ? "Heute: " : "Warum: "}
        {d.why}
      </p>
      {d.where && (
        <Link href={d.where.href} className="inline-flex items-center gap-0.5 rounded-sm text-xs font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          {d.where.label}
          <ArrowUpRight className="size-3" aria-hidden />
        </Link>
      )}
    </li>
  );
}
