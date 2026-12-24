import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { RECEIPT_SECTIONS, RECEIPT_SECTIONS_LABEL } from "@/config/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/db";
import { toDateInput } from "@/lib/dates";
import { AssetsManager } from "@/features/assets/assets-manager";
import { listAssetsWithSchedule } from "@/features/assets/core";
import { getCompanySettings } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Anlagen" };

type Search = { beleg?: string; einlage?: string };

async function Content({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const [sp, assets, company] = await Promise.all([searchParams, listAssetsWithSchedule(), getCompanySettings()]);
  const smallBusiness = !!company?.isSmallBusiness;
  // Aus dem Beleg: „Als Anlage erfassen“ öffnet den Dialog mit den Daten des Belegs
  const r = sp.beleg ? await db.receipt.findUnique({ where: { id: sp.beleg }, include: { asset: { select: { id: true } } } }) : null;
  const fromReceipt =
    r && !r.asset
      ? {
          id: r.id,
          name: [r.supplierName, r.description].filter(Boolean).join(", ").slice(0, 120),
          date: r.receiptDate ? toDateInput(r.receiptDate) : toDateInput(r.createdAt),
          cost: smallBusiness ? (r.grossAmount?.toNumber() ?? 0) : (r.netAmount?.toNumber() ?? (r.grossAmount?.toNumber() ?? 0) - (r.taxAmount?.toNumber() ?? 0)),
          label: [r.supplierName, r.receiptNumber].filter(Boolean).join(" · ") || "Beleg",
        }
      : null;
  return <AssetsManager assets={assets} fromReceipt={fromReceipt} startContribution={!fromReceipt && sp.einlage !== undefined} smallBusiness={smallBusiness} year={new Date().getFullYear()} />;
}

export default function Page({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <>
      <PageHeader title="Anlagen" sections={{ label: RECEIPT_SECTIONS_LABEL, items: RECEIPT_SECTIONS }} description="Geräte und Möbel über 800 € netto. Ihr Preis zählt nicht auf einmal als Ausgabe, sondern verteilt über die Nutzungsdauer (AfA)." />
      <Reveal fallback={<Skeleton className="h-[360px] w-full rounded-lg" />}>
        <Content searchParams={searchParams} />
      </Reveal>
    </>
  );
}
