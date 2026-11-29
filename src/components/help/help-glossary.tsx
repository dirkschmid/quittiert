"use client";

import { ListRow } from "@/components/list/list-row";
import { HELP, type HelpId } from "@/lib/help";
import { useHelp } from "./help-provider";

/** Alle Begriffe von A bis Z; ein Klick öffnet dieselbe Erklärung wie das ⓘ an der jeweiligen Stelle. */
export function HelpGlossary() {
  const help = useHelp();
  const ids = (Object.keys(HELP) as HelpId[]).sort((a, b) => HELP[a].title.localeCompare(HELP[b].title, "de"));
  return (
    <ul>
      {ids.map((id) => (
        <ListRow key={id} onOpen={() => help?.open(id)} title={HELP[id].title} subtitle={<span className="line-clamp-2 whitespace-normal">{HELP[id].short}</span>} />
      ))}
    </ul>
  );
}
