import type { Metadata } from "next";
import { connection } from "next/server";
import { Reveal } from "@/components/reveal";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { listCustomers } from "@/features/customers/queries";
import { ProjectsPage } from "@/features/projects/projects-page";
import { listProjects } from "@/features/projects/queries";

export const metadata: Metadata = { title: "Projekte" };

async function Content() {
  await connection();
  const [projects, customers] = await Promise.all([listProjects(), listCustomers()]);
  return <ProjectsPage projects={projects} customers={customers} />;
}

export default function Page() {
  return (
    <>
      <PageHeader slot="projekte" title="Projekte" description="Stunden, Budget und was ein Projekt wirklich einbringt." />
      <Reveal
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-9 w-full max-w-xl" />
            <Skeleton className="h-80 w-full rounded-lg" />
          </div>
        }
      >
        <Content />
      </Reveal>
    </>
  );
}
