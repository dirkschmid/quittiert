import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { SettingsNav } from "@/features/settings/settings-nav";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageHeader title="Einstellungen" description="Einmal einrichten, dann stimmen alle Dokumente von selbst." />
      <Suspense fallback={<div className="mb-6 h-10 border-b" />}>
        <SettingsNav />
      </Suspense>
      {children}
    </>
  );
}
