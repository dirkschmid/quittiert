import { connection } from "next/server";
import { getTrackerContext } from "./queries";
import { TopBarTimer } from "./top-bar-timer";

/** Server-Hülle: lädt Kunden/Projekte für die Stoppuhr (aktualisiert sich nach Mutationen via refresh()). */
export async function TimerSlot() {
  await connection();
  return <TopBarTimer ctx={await getTrackerContext()} />;
}
