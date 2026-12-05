"use client";

import { useSearchParams } from "next/navigation";
import type { CustomerRow } from "@/features/customers/queries";
import { ProjectsBoard } from "./project-components";
import type { ProjectRow } from "./queries";

/** Projektübersicht: ?projekt=<id> (ältere Links) öffnet das Projekt zum Bearbeiten. */
export function ProjectsPage({ projects, customers }: { projects: ProjectRow[]; customers: CustomerRow[] }) {
  const focus = useSearchParams().get("projekt");
  const options = customers.filter((c) => !c.archivedAt).map((c) => ({ id: c.id, name: c.companyName ?? c.contactName ?? c.customerNumber }));
  return <ProjectsBoard projects={projects} customers={options} focusProjectId={focus} />;
}
