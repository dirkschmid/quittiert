import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { importBankFile, removeImport } from "../import";

/** Bankprofile: unbekanntes Format zuordnen, merken, wiedererkennen, Import ersetzen und zurücknehmen. */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();
const enc = (s: string) => new Uint8Array(Buffer.from(s, "utf8"));

// Kopfzeile je Lauf eindeutig, damit sich Profile verschiedener Testläufe nicht treffen
const file = (rows: string[]) => enc([`Tag|Wer|Was|Wert ${RUN}`, ...rows].join("\n"));
const layout = { settings: { delimiter: "|" as const, headerRow: 0, encoding: "auto" as const }, mapping: { columns: { date: 0, name: 1, purpose: [2], amount: 3 }, dateOrder: "dmy" as const, decimal: "," as const } };

describe("Bankprofile", () => {
  it("unbekannt → zuordnen und merken → nächster Import nimmt das Profil", async () => {
    const first = file([`01.11.2026|Kunde A ${RUN}|RE-1|100,00`, `02.11.2026|Hosting ${RUN}|R-9|-9,99`]);
    const unknown = await importBankFile(first, "export.csv");
    expect(unknown).toMatchObject({ ok: false, needsMapping: true });

    const mapped = await importBankFile(first, "export.csv", { layout, profileName: `Hausbank ${RUN}` });
    if (!mapped.ok) throw new Error(mapped.error);
    expect(mapped).toMatchObject({ imported: 2, profile: `Hausbank ${RUN}`, format: `Hausbank ${RUN}` });

    const next = await importBankFile(file([`03.11.2026|Kunde B ${RUN}|RE-2|50,00`]), "export-dezember.csv");
    if (!next.ok) throw new Error(next.error);
    expect(next).toMatchObject({ imported: 1, profile: `Hausbank ${RUN}`, format: `Hausbank ${RUN}` });
    expect(next.layout?.mapping.columns.amount).toBe(3);
    const p = await db.bankProfile.findFirstOrThrow({ where: { name: `Hausbank ${RUN}` } });
    expect(p.lastUsedAt).not.toBeNull();
  });

  it("Zuordnung prüfen ersetzt den falsch gelesenen Import", async () => {
    const csv = enc(`Buchungstag;Betrag;Verwendungszweck;Gegenkonto ${RUN}\n04.11.2026;1.190,00;RE-3 ${RUN};Kunde C`);
    const auto = await importBankFile(csv, "auto.csv");
    if (!auto.ok) throw new Error(auto.error);
    const before = await db.bankTransaction.findFirstOrThrow({ where: { importId: auto.importId } });
    expect(before.counterpartyName).toBeNull();

    const fixed = await importBankFile(csv, "auto.csv", {
      layout: { settings: { delimiter: ";", headerRow: 0, encoding: "auto" }, mapping: { columns: { date: 0, amount: 1, purpose: [2], name: 3 }, dateOrder: "auto", decimal: "auto" } },
      replaceImportId: auto.importId,
    });
    if (!fixed.ok) throw new Error(fixed.error);
    expect(fixed.imported).toBe(1);
    expect(await db.bankImport.findUnique({ where: { id: auto.importId } })).toBeNull();
    expect((await db.bankTransaction.findFirstOrThrow({ where: { importId: fixed.importId } })).counterpartyName).toBe("Kunde C");
  });

  it("zurücknehmen geht nicht, sobald ein Umsatz zugeordnet oder ignoriert ist", async () => {
    const r = await importBankFile(enc(`Buchungstag;Betrag;Verwendungszweck\n05.11.2026;-5,00;Kaffee ${RUN}\n06.11.2026;-6,00;Tee ${RUN}`), "c.csv");
    if (!r.ok) throw new Error(r.error);
    const tx = await db.bankTransaction.findFirstOrThrow({ where: { importId: r.importId } });
    await db.bankTransaction.update({ where: { id: tx.id }, data: { status: "IGNORED" } });
    expect(await removeImport(r.importId)).toMatchObject({ ok: false });
    await db.bankTransaction.update({ where: { id: tx.id }, data: { status: "UNMATCHED" } });
    expect(await removeImport(r.importId)).toEqual({ ok: true, removed: 2 });
  });
});
