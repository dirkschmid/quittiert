import Link from "next/link";
import { cn } from "@/lib/utils";
import type { DueTone } from "./due";

const META_TONES: Record<DueTone, string> = {
  overdue: "text-status-overdue font-semibold",
  open: "text-status-open font-medium",
  neutral: "text-muted-foreground",
};

const stretched =
  "num text-sm font-medium after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset";

/**
 * Eine Zeile in einer Liste. Die ganze Zeile ist klickbar (gestreckter Link oder Button auf dem Titel), alle
 * weiteren Bedienelemente liegen darüber (`relative z-10`), damit sie einzeln klickbar bleiben.
 * Schrift wie in der Dashboard-Liste „Heute zu tun“: Titel text-sm font-medium, Beträge text-sm font-bold.
 * Auf dem Handy zwei Zeilen: oben Titel und Betrag, unten Datum/Frist links und die Aktion rechts.
 * Zeilen öffnen entweder eine Seite (`href`) oder ein Sheet/Dialog (`onOpen`).
 */
export function ListRow({
  href,
  onOpen,
  leading,
  title,
  subtitle,
  meta,
  metaTone = "neutral",
  status,
  amount,
  amountNote,
  amountClassName,
  action,
  menu,
  className,
}: {
  href?: string;
  onOpen?: () => void;
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Mittlere Textspalte, z. B. „46 Tage überfällig“ oder der Ort. */
  meta?: React.ReactNode;
  metaTone?: DueTone;
  status?: React.ReactNode;
  amount?: React.ReactNode;
  amountNote?: React.ReactNode;
  amountClassName?: string;
  action?: React.ReactNode;
  menu?: React.ReactNode;
  className?: string;
}) {
  return (
    <li className={cn("relative flex flex-wrap items-center gap-x-4 gap-y-2 sm:max-xl:gap-x-3 border-t px-4 py-3.5 transition-colors first:border-t-0 hover:bg-accent/40 has-aria-expanded:bg-accent/40 sm:px-6", className)}>
      {leading && <div className="order-0 shrink-0">{leading}</div>}
      <div className="order-1 min-w-0 flex-1 basis-28">
        {href ? (
          <Link href={href} className={stretched}>
            {title}
          </Link>
        ) : (
          <button type="button" onClick={onOpen} className={cn(stretched, "max-w-full text-left md:truncate")}>
            {title}
          </button>
        )}
        {subtitle && <div className="mt-0.5 text-sm md:truncate text-muted-foreground">{subtitle}</div>}
      </div>
      {amount !== undefined && (
        <div className="order-2 ml-auto text-right sm:order-4 sm:ml-0 sm:min-w-24 xl:min-w-28">
          <p className={cn("amount text-sm font-bold", amountClassName)}>{amount}</p>
          {amountNote && <p className="num text-xs text-muted-foreground">{amountNote}</p>}
        </div>
      )}
      {/* Handy: Datum/Frist und Aktion teilen sich die zweite Zeile, statt je eine eigene zu belegen */}
      {meta && <div aria-hidden className="order-3 h-0 basis-full sm:hidden" />}
      {meta && <p className={cn("num order-3 min-w-0 flex-1 text-sm sm:order-2 sm:w-36 sm:flex-none xl:w-52", META_TONES[metaTone])}>{meta}</p>}
      {status && <div className="relative z-10 order-5 hidden sm:block sm:w-28 xl:w-32">{status}</div>}
      <div className={cn("relative z-10 ml-auto flex items-center gap-1 sm:order-6 sm:ml-0", amount === undefined && action === undefined ? "order-2" : "order-6")}>
        {/* Feste Breite, damit die Beträge in allen Gruppen untereinander stehen */}
        {action !== undefined && <div className={cn("flex justify-end sm:w-36", status && "sm:max-xl:w-auto sm:max-xl:empty:hidden")}>{action}</div>}
        {menu}
      </div>
    </li>
  );
}
