import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { decisionSections } from "@/features/decisions/data";
import { DecisionList } from "@/features/decisions/decision-list";

export const metadata: Metadata = { title: "Wie die App rechnet" };

export default function Page() {
  return (
    <>
      <PageHeader back={{ href: "/hilfe", label: "Zurück zur Hilfe" }} title="Wie die App rechnet" description="Welche Regeln gelten und warum, zum Nachvollziehen. Offene Fragen stehen ganz unten." />
      <DecisionList sections={decisionSections} />
    </>
  );
}
