import Link from "next/link";
import { Receipt } from "lucide-react";

/**
 * Abrechnungsstand eines Zeiteintrags, überall gleich (DESIGN_PRINCIPLES §1a): abgerechnet als Link zur Rechnung
 * (Emerald, Nummer oder „Entwurf“), abrechenbar „Offen“ (Amber), sonst „Intern“ (neutral). Liegt über dem
 * gestreckten Zeilenlink (`relative z-10`), damit der Rechnungslink einzeln klickbar bleibt.
 */
export function TimeStatus({ billable, invoice }: { billable: boolean; invoice: { id: string; number: string | null } | null }) {
  if (invoice)
    return (
      <Link href={`/rechnungen/${invoice.id}`} className="relative z-10 inline-flex items-center gap-1 rounded-full bg-status-paid-bg px-2 py-0.5 text-xs font-medium whitespace-nowrap text-status-paid hover:underline">
        <Receipt className="size-3" aria-hidden /> {invoice.number ?? "Entwurf"}
      </Link>
    );
  if (billable) return <span className="inline-flex items-center gap-1 rounded-full bg-status-open-bg px-2 py-0.5 text-xs font-medium text-status-open">Offen</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-status-draft-bg px-2 py-0.5 text-xs font-medium text-status-draft">Intern</span>;
}
