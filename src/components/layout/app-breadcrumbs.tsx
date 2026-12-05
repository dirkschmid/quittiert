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

export function AppBreadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  const crumbs = [
    { href: "/", label: "Dashboard" },
    ...segments.map((seg, i) => ({
      href: "/" + segments.slice(0, i + 1).join("/"),
      // Unbekannte Segmente sind IDs (z. B. cuid) → sprechendes Label statt Kryptik
      label: segmentLabels[seg] ?? (segments[i - 1] === "vorlagen" ? "Editor" : segments[i - 1] === "rechnungen" ? "Rechnung" : segments[i - 1] === "angebote" ? "Angebot" : segments[i - 1] === "belege" ? "Beleg" : segments[i - 1] === "kunden" ? "Kunde" : segments[i - 1] === "projekte" ? "Projekt" : "Details"),
    })),
  ];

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
