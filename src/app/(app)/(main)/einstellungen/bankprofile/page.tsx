import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { connection } from "next/server";
import { Reveal } from "@/components/reveal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BankProfileList } from "@/features/bank/bank-profile-list";
import { loadBankProfiles } from "@/features/bank/import";

export const metadata: Metadata = { title: "Bankprofile" };

const FIELD_LABEL: Record<string, string> = { date: "Datum", amount: "Betrag", debit: "Soll", credit: "Haben", name: "Gegenseite", purpose: "Zweck", iban: "IBAN" };

async function Content() {
  await connection();
  const profiles = await loadBankProfiles();
  const rows = profiles.map((p) => {
    const headers = p.headers;
    const c = p.mapping.columns;
    const parts = (["date", "amount", "debit", "credit", "name", "iban"] as const)
      .filter((k) => c[k] != null)
      .map((k) => `${FIELD_LABEL[k]}: ${headers[c[k]!] || `Spalte ${c[k]! + 1}`}`);
    if (c.purpose?.length) parts.push(`${FIELD_LABEL.purpose}: ${c.purpose.map((i) => headers[i] || `Spalte ${i + 1}`).join(" + ")}`);
    return { id: p.id, name: p.name, summary: parts.join(" · "), lastUsedAt: p.lastUsedAt?.toISOString() ?? null };
  });
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Gemerkte Kontoauszüge</CardTitle>
        <CardDescription>
          Die meisten Banken erkennt quittiert von selbst. Hier stehen nur Dateien, bei denen du die Spalten zugeordnet hast; beim nächsten Mal passiert das automatisch.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">Noch keine. Kennt quittiert deinen Kontoauszug nicht, ordnest du die Spalten einmal zu und merkst sie dir als Profil.</p>
            <Button variant="outline" asChild>
              <Link href="/bankabgleich">
                <ArrowLeftRight /> Kontoauszug hochladen
              </Link>
            </Button>
          </div>
        ) : (
          <BankProfileList profiles={rows} />
        )}
      </CardContent>
    </Card>
  );
}

export default function Page() {
  return (
    <Reveal fallback={<Skeleton className="h-[240px] w-full rounded-lg" />}>
      <Content />
    </Reveal>
  );
}
