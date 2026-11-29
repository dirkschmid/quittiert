import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import { listServices } from "@/features/services/queries";
import { ServicesManager } from "@/features/services/services-manager";
import { getCompanySettings } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Leistungskatalog" };

async function Content() {
  await connection();
  const [services, company] = await Promise.all([listServices({ includeArchived: true }), getCompanySettings()]);
  return <ServicesManager services={services} english={!!company?.documentsEnglish} />;
}

export default function Page() {
  return (
    <Reveal fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Content />
    </Reveal>
  );
}
