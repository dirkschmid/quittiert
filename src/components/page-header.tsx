import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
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
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  sections?: { label: string; items: SectionTab[] };
  /** Name für die Brotkrumen auf Detailseiten („Nordlicht Medien“ statt „Kunde“); ohne Angabe der Titel */
  crumb?: string;
  /** Detailseiten: Pfeil zurück zur Liste, wie bei Rechnungen und Belegen („Zurück zu den Kunden“) */
  back?: { href: string; label: string };
}) {
  const head = (
    <div className={sections ? "flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between" : "mb-8 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between"}>
      <div className="flex max-w-full min-w-0 items-start gap-2">
        {back && (
          <Button variant="ghost" size="icon" className="-ml-2 shrink-0 sm:mt-2" asChild>
            <Link href={back.href} aria-label={back.label}>
              <ArrowLeft />
            </Link>
          </Button>
        )}
        <div className="min-w-0">
          {crumb && <CrumbName label={crumb} />}
          <h1 className={TITLE}>{title}</h1>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 action-row action-row-even">{actions}</div>}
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
