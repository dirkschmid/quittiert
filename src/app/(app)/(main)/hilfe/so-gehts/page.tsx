import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { GuideList } from "@/features/guides/guide-list";

export const metadata: Metadata = { title: "So geht’s" };

export default function Page() {
  return (
    <>
      <PageHeader back={{ href: "/hilfe", label: "Zurück zur Hilfe" }} title="So geht’s" description="Kurze Anleitungen nach Aufgaben, jeder Schritt mit einem Bild aus der App." crumb="So geht’s" />
      <div className="max-w-3xl">
        <GuideList />
      </div>
    </>
  );
}
