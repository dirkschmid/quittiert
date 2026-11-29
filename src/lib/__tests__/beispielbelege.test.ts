import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEInvoice } from "../einvoice";
import { extractEInvoice } from "../server/einvoice-extract";

const dir = join(import.meta.dirname, "..", "..", "..", "docs", "beispielbelege");

/** Die Beispielbelege zum Ausprobieren: erfundene Firmen, Empfängerin „Erika Muster“, E-Rechnung im PDF auslesbar */
describe("Beispielbelege", () => {
  it("ZUGFeRD-PDF enthält die Factur-X-Rechnung", async () => {
    const found = await extractEInvoice(new Uint8Array(readFileSync(join(dir, "zugferd-bueromarkt.pdf"))), "application/pdf");
    expect(found?.embedded).toBe(true);
    expect(found?.fileName).toBe("factur-x.xml");
    const e = parseEInvoice(found!.xml);
    expect(e.number).toBe("HO-2026-11-4711");
    expect(e.seller.name).toBe("Büromarkt Hansen GmbH");
    expect(e.buyer.name).toBe("Erika Muster");
  });

  it("XRechnung ist direkt lesbar", async () => {
    const found = await extractEInvoice(new Uint8Array(readFileSync(join(dir, "xrechnung-wolkenwerk.xml"))), "application/xml");
    expect(found?.embedded).toBe(false);
  });
});
