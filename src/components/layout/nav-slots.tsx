import { connection } from "next/server";
import { getNavCounts } from "@/features/navigation/counts";
import { NavCountsSync } from "./nav-counts";

/** Liest die Menü-Zähler aus der Datenbank und gibt sie an Sidebar und Tab-Leiste weiter. In <Suspense> verwenden. */
export async function NavCountsSlot() {
  await connection();
  return <NavCountsSync counts={await getNavCounts()} />;
}
