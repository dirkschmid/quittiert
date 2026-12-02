import { connection } from "next/server";
import { hasSampleData } from "./sample-data";
import { RemoveSampleData } from "./remove-sample-data";

/** Hinweisband, solange Beispieldaten geladen sind. In <Suspense> verwenden. */
export async function SampleDataBanner() {
  await connection();
  if (!hasSampleData()) return null;
  return (
    <div role="note" className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b bg-info-bg px-4 py-2 text-sm text-info md:px-6">
      <p>
        <strong className="font-semibold">Beispieldaten.</strong> Du siehst die ausgedachte Muster Digital GmbH. Probier alles aus, und wenn du bereit bist, starte mit deinen
        eigenen Daten.
      </p>
      <RemoveSampleData />
    </div>
  );
}
