"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { segmentLabels } from "@/config/navigation";
import { useCrumbName } from "./crumb-name";

/** Seiten ohne eigenen Menüpunkt hängen unter ihrem Menüpunkt (wie die Markierung in der Seitenleiste) */
const PARENTS: Record<string, { href: string; label: string }> = {
  fahrten: { href: "/belege", label: "Belege" },
  homeoffice: { href: "/belege", label: "Belege" },
  anlagen: { href: "/belege", label: "Belege" },
  vorlagen: { href: "/einstellungen", label: "Einstellungen" },
};

export function AppBreadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const name = useCrumbName(pathname);
  const parent = segments[0] ? PARENTS[segments[0]] : undefined;

  const crumbs = [
    { href: "/", label: "Dashboard" },
    ...(parent ? [parent] : []),
    ...segments.map((seg, i) => ({
      href: "/" + segments.slice(0, i + 1).join("/"),
      // Unbekannte Segmente sind IDs (z. B. cuid) → sprechendes Label statt Kryptik
      label: segmentLabels[seg] ?? (segments[i - 1] === "vorlagen" ? "Editor" : segments[i - 1] === "rechnungen" ? "Rechnung" : segments[i - 1] === "angebote" ? "Angebot" : segments[i - 1] === "belege" ? "Beleg" : segments[i - 1] === "kunden" ? "Kunde" : segments[i - 1] === "projekte" ? "Projekt" : "Details"),
    })),
  ];
  if (name && crumbs.length > 1) crumbs[crumbs.length - 1] = { ...crumbs[crumbs.length - 1], label: name };

  return (
    <Breadcrumb>
      <BreadcrumbList className="flex-nowrap whitespace-nowrap">
        {crumbs.map((crumb, i) => {
          const last = i === crumbs.length - 1;
          return (
            <Fragment key={crumb.href}>
              {i > 0 && <BreadcrumbSeparator className="hidden xl:block" />}
              <BreadcrumbItem className={last ? undefined : "hidden xl:block"}>
                {last ? (
                  <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={crumb.href}>{crumb.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
