import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Scale } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { HelpGlossary } from "@/components/help/help-glossary";
import { ShortcutsLink } from "@/components/help/shortcuts-link";

export const metadata: Metadata = { title: "Hilfe" };

export default function Page() {
  return (
    <>
      <PageHeader title="Hilfe & Nachvollziehbarkeit" description="Anleitungen, Steuerbegriffe in einfachem Deutsch und wie die App rechnet. Allgemeine Erklärungen, keine Steuerberatung." />
      <div className="grid max-w-4xl gap-6">
        <Link href="/hilfe/so-gehts" className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Card className="shadow-none transition-colors group-hover:bg-muted/40">
            <CardHeader className="flex-row items-start gap-3">
              <BookOpen className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
              <div className="flex-1 space-y-1.5">
                <CardTitle className="flex items-center gap-1">
                  So geht’s <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden />
                </CardTitle>
                <CardDescription>Kurze Anleitungen mit Bildern: erste Rechnung, Projekt aus einem Angebot, in Teilen abrechnen, Belege, Bankabgleich und mehr.</CardDescription>
              </div>
            </CardHeader>
          </Card>
        </Link>
        <Link href="/hilfe/wie-die-app-rechnet" className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Card className="shadow-none transition-colors group-hover:bg-muted/40">
            <CardHeader className="flex-row items-start gap-3">
              <Scale className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
              <div className="flex-1 space-y-1.5">
                <CardTitle className="flex items-center gap-1">
                  Wie die App rechnet <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden />
                </CardTitle>
                <CardDescription>Die Regeln hinter Nummern, Festschreiben, Storno, Steuern und Rücklage, jeweils mit Begründung.</CardDescription>
              </div>
            </CardHeader>
          </Card>
        </Link>
        <ShortcutsLink />
        <Card className="gap-0 overflow-hidden py-0 shadow-none">
          <CardHeader className="border-b py-6">
            <CardTitle>Begriffe von A bis Z</CardTitle>
            <CardDescription>Dieselben Erklärungen findest du hinter jedem ⓘ in der App.</CardDescription>
          </CardHeader>
          <HelpGlossary />
        </Card>
      </div>
    </>
  );
}
