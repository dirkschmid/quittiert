import { connection } from "next/server";
import { getTrackerContext } from "./queries";
import { TopBarTimer } from "./top-bar-timer";
import { getWorkProfile } from "@/features/setup/work-profile";

/** Server-Hülle: lädt Kunden/Projekte für die Stoppuhr (aktualisiert sich nach Mutationen via refresh()). */
export async function TimerSlot() {
  await connection();
  // Ohne Zeiterfassung in der Arbeitsweise keine Stoppuhr in der Kopfzeile (Entscheidung E5)
  if (!(await getWorkProfile()).usesTime) return null;
  return <TopBarTimer ctx={await getTrackerContext()} />;
}
