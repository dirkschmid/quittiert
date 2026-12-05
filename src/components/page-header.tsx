import { TitleNav, type TitleNavItem } from "./title-nav";

const TITLE = "font-heading text-[1.875rem] leading-none font-medium tracking-[-0.045em] sm:text-[3rem]";

/**
 * Seitenkopf. Mit `titleNav` wird der Titel zum Umschalter zwischen eng verwandten Seiten (Belege · Fahrten): groß wie
 * der Titel, damit er unverwechselbar Navigation ist und nie wie ein Filter aussieht (DESIGN_PRINCIPLES §1a).
 */
export function PageHeader({
  title,
  description,
  actions,
  titleNav,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  titleNav?: { label: string; items: TitleNavItem[] };
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {titleNav ? <TitleNav label={titleNav.label} items={titleNav.items} className={TITLE} /> : <h1 className={TITLE}>{title}</h1>}
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
