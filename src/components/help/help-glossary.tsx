"use client";

import { useState } from "react";
import { SearchField } from "@/components/search-field";
import { ListRow } from "@/components/list/list-row";
import { HELP, type HelpId } from "@/lib/help";
import { matches } from "@/lib/text-search";
import { useHelp } from "./help-provider";

/** Alle Begriffe von A bis Z; ein Klick öffnet dieselbe Erklärung wie das ⓘ an der jeweiligen Stelle. */
export function HelpGlossary() {
  const help = useHelp();
  const [query, setQuery] = useState("");
  const ids = (Object.keys(HELP) as HelpId[]).sort((a, b) => HELP[a].title.localeCompare(HELP[b].title, "de"));
  const found = ids.filter((id) => matches(query, Object.values(HELP[id]).filter((v) => typeof v === "string")));
  return (
    <>
      <div className="border-b p-4 sm:px-6">
        <SearchField value={query} onChange={setQuery} label="Begriffe durchsuchen" placeholder="z. B. Vorsteuer" />
      </div>
      <p role="status" className={found.length ? "sr-only" : "p-6 text-sm text-muted-foreground"}>
        {!query.trim() ? "" : found.length ? `${found.length} gefunden` : `Kein Begriff zu „${query.trim()}“ gefunden.`}
      </p>
      <ul>
      {found.map((id) => (
        <ListRow key={id} onOpen={() => help?.open(id)} title={HELP[id].title} subtitle={<span className="line-clamp-2 whitespace-normal">{HELP[id].short}</span>} />
      ))}
      </ul>
    </>
  );
}
