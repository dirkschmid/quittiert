import { connection } from "next/server";
import { getNavCounts } from "@/features/navigation/counts";
import { getWorkProfile } from "@/features/setup/work-profile";
import { NavCountsSync } from "./nav-counts";
import { WorkProfileSync } from "./work-profile";

/** Liest die Menü-Zähler aus der Datenbank und gibt sie an Sidebar und Tab-Leiste weiter. In <Suspense> verwenden. */
export async function NavCountsSlot() {
  await connection();
  return <NavCountsSync counts={await getNavCounts()} />;
}

/** Arbeitsweise für Menü und Suche (Entscheidung E5). In <Suspense> verwenden. */
export async function WorkProfileSlot() {
  await connection();
  return <WorkProfileSync profile={await getWorkProfile()} />;
}
