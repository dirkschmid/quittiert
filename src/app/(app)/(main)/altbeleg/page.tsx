import { Reveal } from "@/components/reveal";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import { listCustomers } from "@/features/customers/queries";
import { LegacyImportForm } from "@/features/documents/legacy-import-form";

export const metadata: Metadata = { title: "Altbeleg importieren" };

async function Content({ art }: { art: string | undefined }) {
  await connection();
  const customers = (await listCustomers()).filter((c) => !c.archivedAt);
  return (
    <LegacyImportForm
      initialType={art === "angebot" ? "QUOTE" : "INVOICE"}
      customers={customers.map((c) => ({ id: c.id, label: `${c.companyName ?? c.contactName ?? c.customerNumber} (${c.customerNumber})` }))}
    />
  );
}

export default function Page({ searchParams }: { searchParams: Promise<{ art?: string }> }) {
  return (
    <>
      <PageHeader
        title="Altbeleg importieren"
        description="Von Hand erstellte, schon verschickte Rechnungen und Angebote mit ihrer Originalnummer übernehmen."
      />
      <Reveal fallback={<Skeleton className="h-96 max-w-3xl rounded-xl" />}>
        <Params searchParams={searchParams} />
      </Reveal>
    </>
  );
}

async function Params({ searchParams }: { searchParams: Promise<{ art?: string }> }) {
  const { art } = await searchParams;
  return <Content art={art} />;
}
