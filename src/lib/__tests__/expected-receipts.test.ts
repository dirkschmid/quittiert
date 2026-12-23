import { describe, expect, it } from "vitest";
import { addMonths, missingReceipts, supplierList } from "../expected-receipts";

const r = (supplier: string | null, date: string) => ({ supplier, date });

describe("Erwartete Belege", () => {
  it("Monatsrechnung drei Monate in Folge, im vierten fehlt sie", () => {
    const receipts = [r("Hetzner Online GmbH", "2026-08-03"), r("Hetzner Online GmbH", "2026-09-03"), r("hetzner online  gmbh", "2026-10-03"), r("Bäcker", "2026-10-12")];
    expect(missingReceipts(receipts, ["2026-11"])).toEqual([{ supplier: "hetzner online  gmbh", months: ["2026-11"] }]);
    // im November da: nichts fehlt
    expect(missingReceipts([...receipts, r("Hetzner Online GmbH", "2026-11-03")], ["2026-11"])).toEqual([]);
  });

  it("zwei Monate reichen nicht, Lücken davor brechen die Serie", () => {
    expect(missingReceipts([r("A", "2026-09-01"), r("A", "2026-10-01")], ["2026-11"])).toEqual([]);
    expect(missingReceipts([r("A", "2026-07-01"), r("A", "2026-08-01"), r("A", "2026-10-01")], ["2026-11"])).toEqual([]);
  });

  it("Abos und Verträge: zwei Monate reichen, auch bei anderer Schreibweise", () => {
    const abo = [{ ...r("Anthropic Ireland, Limited", "2026-11-16"), account: "4964" }, { ...r("Anthropic Ireland Ltd", "2026-12-16"), account: "4964" }];
    expect(missingReceipts(abo, ["2027-01"])).toEqual([{ supplier: "Anthropic Ireland Ltd", months: ["2027-01"] }]);
    expect(missingReceipts(abo.map((x) => ({ ...x, account: "4673" })), ["2027-01"])).toEqual([]);
  });

  it("übers Jahr: jede Lücke nach drei Monaten in Folge, auch über den Jahreswechsel", () => {
    const receipts = [r("Telekom", "2025-11-05"), r("Telekom", "2025-12-05"), r("Telekom", "2026-01-05"), r("Telekom", "2026-03-05")];
    const year = Array.from({ length: 4 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`);
    expect(missingReceipts(receipts, year)).toEqual([{ supplier: "Telekom", months: ["2026-02"] }]);
  });

  it("ohne Lieferant zählt nichts; Hilfsfunktionen", () => {
    expect(missingReceipts([r(null, "2026-08-01"), r(null, "2026-09-01"), r(" ", "2026-10-01")], ["2026-11"])).toEqual([]);
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(supplierList(["A", "B", "C", "D"])).toBe("A, B und 2 weitere");
    expect(supplierList(["A", "B"])).toBe("A und B");
  });
});
