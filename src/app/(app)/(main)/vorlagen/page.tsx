import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsFrame, SettingsNav } from "@/features/settings/settings-nav";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getCompanySettings } from "@/features/settings/queries";
import { NewTemplateButton } from "@/features/templates/new-template-button";
import { listTemplates } from "@/features/templates/queries";
import { TemplateGallery } from "@/features/templates/template-gallery";

export const metadata: Metadata = { title: "Vorlagen" };

async function Gallery() {
  await connection();
  const [templates, company] = await Promise.all([listTemplates(), getCompanySettings()]);
  return <TemplateGallery templates={templates} company={company} />;
}

export default function Page() {
  return (
    <>
      <PageHeader
        title="Vorlagen"
        description="So sehen deine Angebote und Rechnungen aus. Mit Live-Vorschau im Briefformat."
        actions={<NewTemplateButton />}
      />
      {/* Vorlagen sind ein Bereich der Einstellungen: gleicher Rahmen mit Menü, damit der Weg zurück sichtbar bleibt */}
      <SettingsFrame
        nav={
          <Suspense fallback={<div className="mb-6 h-11" />}>
            <SettingsNav />
          </Suspense>
        }
      >
        <Reveal
          fallback={
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1].map((i) => (
                <Skeleton key={i} className="h-80 rounded-xl" />
              ))}
            </div>
          }
        >
          <Gallery />
        </Reveal>
      </SettingsFrame>
    </>
  );
}
