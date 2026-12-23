import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Reveal } from "@/components/reveal";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BankProfileList } from "@/features/bank/bank-profile-list";
import { bankConnectionView } from "@/features/bank/connection/config";
import { ConnectionCard } from "@/features/bank/connection/connection-card";
import { loadBankProfiles } from "@/features/bank/import";

export const metadata: Metadata = { title: "Bank" };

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
    <div className="space-y-6">
      <ConnectionCard connection={bankConnectionView()} />
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>Bankprofile</CardTitle>
          <CardDescription>
            Gemerkte Spaltenzuordnungen für CSV-Formate, die quittiert nicht von selbst kennt. Beim Import erkennt quittiert das Format an der Kopfzeile wieder.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Noch keine. Ordnest du im <Link href="/bankabgleich" className="font-medium text-foreground underline-offset-2 hover:underline">Bankabgleich</Link> die Spalten einer Datei zu, kannst du die Zuordnung hier als Profil merken.
            </p>
          ) : (
            <BankProfileList profiles={rows} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function Page() {
  return (
    <Reveal fallback={<Skeleton className="h-[240px] w-full rounded-lg" />}>
      <Content />
    </Reveal>
  );
}
