import "server-only";
import { db } from "@/lib/db";

/** Firmendaten als serialisierbares Objekt (Decimal → number). */
export async function getCompanySettings() {
  const s = await db.companySettings.findUnique({ where: { id: 1 } });
  if (!s) return null;
  return { ...s, defaultTaxRate: s.defaultTaxRate.toNumber(), defaultHourlyRate: s.defaultHourlyRate.toNumber(), dunningFeeLevel2: s.dunningFeeLevel2.toNumber(), dunningFeeLevel3: s.dunningFeeLevel3.toNumber(),
    rateEventHourly: s.rateEventHourly?.toNumber() ?? null,
    rateConsultingHourly: s.rateConsultingHourly?.toNumber() ?? null,
    rateDaily: s.rateDaily?.toNumber() ?? null,
    weeklyHourLimit: s.weeklyHourLimit?.toNumber() ?? null,
    taxReservePercent: s.taxReservePercent.toNumber(),
  };
}

export type CompanySettingsData = NonNullable<Awaited<ReturnType<typeof getCompanySettings>>>;
