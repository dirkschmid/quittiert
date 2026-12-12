import "server-only";
import { isDemo } from "@/lib/demo";
import { getCompanySettings } from "@/features/settings/queries";
import type { WorkProfile } from "./work-profile-fields";

/** Arbeitsweise aus den Einstellungen; in der Demo und ohne Einstellungen ist alles sichtbar. */
export async function getWorkProfile(): Promise<WorkProfile> {
  const s = isDemo() ? null : await getCompanySettings();
  return { usesTime: s?.usesTime ?? true, usesProjects: s?.usesProjects ?? true, usesTrips: s?.usesTrips ?? true, usesRecurring: s?.usesRecurring ?? true };
}
