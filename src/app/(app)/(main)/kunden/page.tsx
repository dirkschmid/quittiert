import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomersTabs } from "@/features/customers/customers-tabs";
import { listProjects } from "@/features/projects/queries";
import { listCustomers } from "@/features/customers/queries";

export const metadata: Metadata = { title: "Kunden" };

async function CustomersContent() {
  await connection();
  const [customers, projects] = await Promise.all([listCustomers(), listProjects()]);
  return <CustomersTabs customers={customers} projects={projects} />;
}

export default function Page() {
  return (
    <>
      <PageHeader
        title="Kunden"
        description="Für wen du arbeitest, woran und wie viel Budget noch übrig ist."
      />
      <Reveal
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-9 w-full max-w-xl" />
            <Skeleton className="h-80 w-full rounded-lg" />
          </div>
        }
      >
        <CustomersContent />
      </Reveal>
    </>
  );
}
