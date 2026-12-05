"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FolderKanban, Users } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProjectsBoard } from "@/features/projects/project-components";
import type { ProjectRow } from "@/features/projects/queries";
import { CustomersView } from "./customers-view";
import type { CustomerRow } from "./queries";

export function CustomersTabs({ customers, projects }: { customers: CustomerRow[]; projects: ProjectRow[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  // Deep-Links aus der globalen Suche: ?kunde=<id> öffnet den Kunden, ?tab=projekte&projekt=<id> das Projekt
  const tabParam = params.get("tab");
  const focusCustomer = params.get("kunde");
  const focusProject = params.get("projekt");
  const [tab, setTab] = useState(tabParam === "projekte" || focusProject ? "projekte" : "kunden");
  // Auch bei Navigation innerhalb von /kunden (Komponente bleibt gemountet) den Tab nachziehen
  const signal = `${tabParam}|${focusCustomer}|${focusProject}`;
  const [lastSignal, setLastSignal] = useState(signal);
  if (signal !== lastSignal) {
    setLastSignal(signal);
    if (focusProject || tabParam === "projekte") setTab("projekte");
    else if (focusCustomer) setTab("kunden");
  }
  useEffect(() => {
    if (focusCustomer || focusProject) router.replace(focusProject ? `${pathname}?tab=projekte` : pathname, { scroll: false });
  }, [focusCustomer, focusProject, pathname, router]);
  // Wie der voreingestellte Filter „Aktiv“ der Projektübersicht, damit beide Zahlen übereinstimmen
  const active = projects.filter((p) => p.status === "ACTIVE").length;
  const options = customers.filter((c) => !c.archivedAt).map((c) => ({ id: c.id, name: c.companyName ?? c.contactName ?? c.customerNumber }));

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => {
        setTab(v);
        router.replace(v === "projekte" ? `${pathname}?tab=projekte` : pathname, { scroll: false });
      }}
      className="gap-5"
    >
      <TabsList className="h-9">
        <TabsTrigger value="kunden" className="gap-1.5 px-3">
          <Users /> Kunden <span className="num text-muted-foreground">{customers.filter((c) => !c.archivedAt).length}</span>
        </TabsTrigger>
        <TabsTrigger value="projekte" className="gap-1.5 px-3">
          <FolderKanban /> Projekte <span className="num text-muted-foreground">{active}</span>
        </TabsTrigger>
      </TabsList>
      <TabsContent value="kunden">
        <CustomersView customers={customers} focusCustomerId={focusCustomer} />
      </TabsContent>
      <TabsContent value="projekte">
        <ProjectsBoard projects={projects} customers={options} focusProjectId={focusProject} />
      </TabsContent>
    </Tabs>
  );
}
