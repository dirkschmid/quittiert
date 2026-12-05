"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import type { CustomerRow } from "@/features/customers/queries";
import { ProjectsBoard } from "./project-components";
import type { ProjectRow } from "./queries";

/** Projektübersicht: ?projekt=<id> (ältere Links) öffnet das Projekt zum Bearbeiten, ?neu (Plus-Menü) ein neues. */
export function ProjectsPage({ projects, customers }: { projects: ProjectRow[]; customers: CustomerRow[] }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const focus = searchParams.get("projekt");
  const createNew = searchParams.has("neu");
  // Parameter nach dem Öffnen entfernen, sonst öffnet ein Neuladen den Dialog erneut
  useEffect(() => {
    if (createNew) router.replace(pathname, { scroll: false });
  }, [createNew, router, pathname]);
  const options = customers.filter((c) => !c.archivedAt).map((c) => ({ id: c.id, name: c.companyName ?? c.contactName ?? c.customerNumber }));
  return <ProjectsBoard projects={projects} customers={options} focusProjectId={focus} startNew={createNew} />;
}
