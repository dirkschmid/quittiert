import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import { CompanySettingsForm } from "@/features/settings/company-settings-form";
import { getCompanySettings } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Einstellungen" };

async function SettingsContent() {
  await connection();
  const settings = await getCompanySettings();
  return <CompanySettingsForm settings={settings} />;
}

export default function Page() {
  return (
    <>
      <Reveal fallback={<Skeleton className="h-[600px] w-full rounded-lg" />}>
        <SettingsContent />
      </Reveal>
    </>
  );
}
