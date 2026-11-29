import Link from "next/link";
import { connection } from "next/server";
import { getCompanySettings } from "@/features/settings/queries";

export async function CompanyBrand() {
  await connection();
  const settings = await getCompanySettings();
  return <span className="truncate text-sm font-semibold">{settings?.companyName ?? "Meine Firma"}</span>;
}

export function CompanyBrandFallback() {
  return <span className="h-4 w-24 animate-pulse rounded bg-muted" />;
}

/** Sidebar-Fuß: Geschäftsjahr und Steuerprofil aus den Einstellungen. */
export async function TaxProfile() {
  await connection();
  const s = await getCompanySettings();
  // Frische Installation: Besteuerung noch nicht gewählt, nichts vorgeben, was nicht stimmt
  if (!s)
    return (
      <>
        <p className="font-medium">Geschäftsjahr {new Date().getFullYear()}</p>
        <Link href="/einstellungen" className="mt-0.5 block text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
          Besteuerung noch festlegen
        </Link>
      </>
    );
  const method = s?.isSmallBusiness ? "Kleinunternehmer" : s?.taxationMethod === "SOLL" ? "Soll-Versteuerung" : "Ist-Versteuerung";
  const period = s?.isSmallBusiness ? "ohne Voranmeldung" : s?.vatPeriod === "QUARTERLY" ? "vierteljährlich" : "monatlich";
  return (
    <>
      <p className="font-medium">Geschäftsjahr {new Date().getFullYear()}</p>
      <p className="mt-0.5 text-muted-foreground">
        {method} · {period}
      </p>
    </>
  );
}
