import { connection } from "next/server";
import { RecurringDueBanner } from "./due-banner";
import { countDueRecurring } from "./queries";

/** Server-Hülle für den Banner (Dashboard, Rechnungsliste). In <Suspense> verwenden. */
export async function RecurringDueSlot() {
  await connection();
  return <RecurringDueBanner count={await countDueRecurring()} />;
}
