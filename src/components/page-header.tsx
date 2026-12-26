import { BackButton } from "@/components/back-button";
import { cn } from "@/lib/utils";
import { CrumbName } from "./layout/crumb-name";
import { SectionTabs, type SectionTab } from "./section-tabs";

const TITLE = "font-heading text-[1.875rem] leading-none font-medium tracking-[-0.045em] sm:text-[3rem]";

/**
 * Seitenkopf. Mit `sections` stehen darunter Bereichsreiter für eng verwandte Seiten (Belege · Fahrten): unterstrichen,
 * damit sie unverwechselbar Navigation sind und nie wie ein Filter aussehen (DESIGN_PRINCIPLES §1a).
 */
export function PageHeader({
  title,
  description,
  actions,
  sections,
  crumb,
  back,
  bar,
  slot,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  sections?: { label: string; items: SectionTab[] };
  /** Name für die Brotkrumen auf Detailseiten („Nordlicht Medien“ statt „Kunde“); ohne Angabe der Titel */
  crumb?: string;
  /** Detailseiten: Pfeil zurück zur Liste, wie bei Rechnungen und Belegen („Zurück zu den Kunden“) */
  back?: { href: string; label: string };
  /** Detailseiten: Hauptaktion und ihre Nachbarn. Am Handy eine feste Leiste über der Tab-Leiste (§7a), sonst neben `actions` */
  bar?: React.ReactNode;
  /** Platz für eine Hauptaktion, die erst mit den Daten kommt, siehe `<HeaderAction>` */
  slot?: string;
}) {
  const head = (
    <div className={sections ? "flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between" : "mb-8 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between"}>
      <div className="flex max-w-full min-w-0 items-start gap-2">
        {back && (
          <BackButton href={back.href} label={back.label} className="max-md:-mt-1.5 md:-ml-2 sm:mt-2 max-md:sm:mt-0" />
        )}
        <div className="min-w-0">
          {crumb && <CrumbName label={crumb} />}
          <h1 className={TITLE}>{title}</h1>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {(actions || bar) && (
        <div className={cn("flex shrink-0 flex-wrap items-center gap-2", !bar && "action-row action-row-even")}>
          {actions}
          {bar && (
            <div className="flex items-center gap-2 max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-md:z-20 max-md:border-t max-md:bg-background/95 max-md:px-3 max-md:py-2 max-md:backdrop-blur max-md:*:h-11 max-md:*:flex-1">
              {bar}
            </div>
          )}
        </div>
      )}
      {slot && (
        <div className="shrink-0 empty:hidden max-md:hidden">
          <div data-header-slot={slot} className="flex items-center gap-2" />
        </div>
      )}
    </div>
  );
  if (!sections) return head;
  return (
    <div className="mb-6">
      {head}
      <SectionTabs label={sections.label} items={sections.items} className="mt-6" />
    </div>
  );
}
