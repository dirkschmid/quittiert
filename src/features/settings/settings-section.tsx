import Link from "next/link";
import { connection } from "next/server";
import { Building2 } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { CompanySettingsForm } from "./company-settings-form";
import { getCompanySettings } from "./queries";
import type { SettingsSection } from "./schema";

async function Content({ section }: { section: SettingsSection }) {
  await connection();
  const settings = await getCompanySettings();
  if (!settings && section !== "unternehmen")
    return (
      <Card className="py-0 shadow-none">
        <Empty className="py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2 />
            </EmptyMedia>
            <EmptyTitle>Zuerst deine Firmendaten</EmptyTitle>
            <EmptyDescription>Name, Anschrift und Besteuerung reichen für den Anfang. Danach stellst du hier den Rest ein.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" asChild>
              <Link href="/einstellungen">Firmendaten eintragen</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </Card>
    );
  return <CompanySettingsForm settings={settings} section={section} />;
}

/** Inhalt einer Seite der Firmeneinstellungen (Unternehmen, Steuern, Dokumente & Nummern, Wie du arbeitest) */
export function SettingsSectionPage({ section }: { section: SettingsSection }) {
  return (
    <Reveal fallback={<Skeleton className="h-[600px] w-full rounded-lg" />}>
      <Content section={section} />
    </Reveal>
  );
}
