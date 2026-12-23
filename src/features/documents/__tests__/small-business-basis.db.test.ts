import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { getSmallBusinessBasis } from "../small-business-basis";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/** Zahlenbasis der Grenzprüfung gegen die Testdatenbank: eigenes, sonst leeres Jahr, damit andere Testdateien nicht stören. */
assertTestDatabase(process.env.DATABASE_URL!);

// Bereich ab 4000 nur hier: 3100 bis 3899 nutzen elster.db.test.ts und filing.db.test.ts
const YEAR = 4000 + (Date.now() % 900);
const RUN = Date.now();
let n = 0;
async function invoice(net: number, status: string, paid: number[] = [], opts: { finalized?: boolean; year?: number } = {}) {
  const y = opts.year ?? YEAR;
  const d = await db.document.create({
    data: {
      type: "INVOICE",
      status: status as never,
      issueDate: new Date(y, 2, 10, 12),
      netTotal: net,
      grossTotal: net, // Kleinunternehmer: brutto = netto
      smallBusiness: true,
      ...(opts.finalized === false ? {} : { finalizedAt: new Date(), number: `SB-${RUN}-${++n}` }),
      payments: { create: paid.map((amount) => ({ amount, paymentDate: new Date(y, 3, 1, 12) })) },
    },
  });
  return d.id;
}

describe("getSmallBusinessBasis", () => {
  it("eingegangen, offen und Vorjahr; Entwürfe und stornierte Rechnungen zählen nicht", async () => {
    await invoice(10_000, "PAID", [10_000]); // eingegangen 10.000
    await invoice(8_000, "PARTIALLY_PAID", [3_000]); // eingegangen 3.000, offen 5.000
    await invoice(4_000, "OPEN"); // offen 4.000
    await invoice(9_999, "CANCELLED"); // storniert: weder eingegangen noch offen
    await invoice(7_777, "DRAFT", [], { finalized: false }); // Entwurf
    await invoice(26_000, "PAID", [26_000], { year: YEAR - 1 }); // Vorjahr
    const b = await getSmallBusinessBasis(YEAR);
    expect(b).toEqual({ year: YEAR, received: 13_000, open: 9_000, priorYear: 26_000 });
  });
});
