import { Reveal } from "@/components/reveal";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import { listCustomers } from "@/features/customers/queries";
import { LegacyImportForm } from "@/features/documents/legacy-import-form";
import { getCompanySettings } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Altbeleg übernehmen" };

type Search = { searchParams: Promise<{ art?: string }> };

function Header({ quote }: { quote: boolean }) {
  return (
    <PageHeader
      title="Altbeleg übernehmen"
      back={quote ? { href: "/angebote", label: "Zurück zu den Angeboten" } : { href: "/rechnungen", label: "Zurück zu den Rechnungen" }}
      description="Rechnungen und Angebote, die du früher ohne quittiert geschrieben und schon verschickt hast. Nummer und PDF bleiben, wie sie sind."
    />
  );
}

const HeaderFor = async ({ searchParams }: Search) => <Header quote={(await searchParams).art === "angebot"} />;

async function Content({ searchParams }: Search) {
  const { art } = await searchParams;
  await connection();
  const [customers, company] = await Promise.all([listCustomers(), getCompanySettings()]);
  return (
    <LegacyImportForm
      key={art}
      initialType={art === "angebot" ? "QUOTE" : "INVOICE"}
      smallBusiness={!!company?.isSmallBusiness}
      customers={customers.filter((c) => !c.archivedAt).map(({ id, type, companyName, contactName, customerNumber, city, leitwegId }) => ({ id, type, companyName, contactName, customerNumber, city, leitwegId }))}
    />
  );
}

export default function Page({ searchParams }: Search) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<Header quote={false} />}>
        <HeaderFor searchParams={searchParams} />
      </Suspense>
      <Reveal fallback={<Skeleton className="h-96 rounded-xl" />}>
        <Content searchParams={searchParams} />
      </Reveal>
    </div>
  );
}
