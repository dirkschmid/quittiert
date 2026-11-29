import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import { listConditionBlocks } from "@/features/conditions/queries";
import { ConditionBlocksManager } from "@/features/conditions/blocks-manager";
import { getCompanySettings } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Textbausteine" };

async function Content() {
  await connection();
  const [blocks, company] = await Promise.all([listConditionBlocks(), getCompanySettings()]);
  return <ConditionBlocksManager blocks={blocks} english={!!company?.documentsEnglish} />;
}

export default function Page() {
  return (
    <Reveal fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Content />
    </Reveal>
  );
}
