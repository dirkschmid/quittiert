import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Reveal } from "@/components/reveal";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomerDetail } from "@/features/customers/customer-detail";
import { getCustomerHistory } from "@/features/customers/history";
import { listCustomers } from "@/features/customers/queries";
import { listProjects } from "@/features/projects/queries";

export const metadata: Metadata = { title: "Kunde" };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const [customers, projects, history] = await Promise.all([listCustomers(), listProjects(id), getCustomerHistory(id)]);
  const customer = customers.find((c) => c.id === id);
  if (!customer) notFound();
  return <CustomerDetail customer={customer} projects={projects} history={history} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Reveal
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <Content params={params} />
    </Reveal>
  );
}
