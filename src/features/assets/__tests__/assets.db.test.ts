import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { createAssetFromReceipt, createContribution, deleteAsset, disposeAsset, listAssetsWithSchedule, undoDisposal } from "../core";
import { buildTaxPackage } from "@/features/reports/tax-package";
import { receiptBookings } from "@/features/export/datev-export";
import { unzip } from "@/test/unzip";
import { deleteReceipt } from "@/features/receipts/actions";
import { loadReports } from "@/features/reports/queries";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/** Anlagen gegen die echte Datenbank: aus dem Beleg, als Einlage, in der EÜR, entfernen, Beleg geschützt. */
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = `afa-${Date.now()}`;
const ids: string[] = [];

async function receipt(net: number, status: "BOOKED" | "INBOX" = "BOOKED") {
  const r = await db.receipt.create({
    data: {
      status, supplierName: `Apple ${RUN}`, receiptDate: new Date("2026-03-04T12:00:00"), paidAt: new Date("2026-03-05T12:00:00"), netAmount: net, taxRate: 19, taxAmount: net * 0.19, grossAmount: net * 1.19,
      skr03Account: "0480", fileName: "x.pdf", filePath: "", mimeType: "application/pdf", fileSize: 1, fileSha256: `${RUN}-${Math.random()}`,
    },
  });
  ids.push(r.id);
  return r.id;
}

afterAll(async () => {
  await db.asset.deleteMany({ where: { OR: [{ receiptId: { in: ids } }, { name: { startsWith: RUN } }] } });
  await db.changeLog.deleteMany({ where: { entity: "asset" } }).catch(() => {});
  await db.receipt.deleteMany({ where: { id: { in: ids } } });
});

describe("Anlagen", () => {
  it("aus dem Beleg: netto bei Regelbesteuerung, in der EÜR als AfA statt als Ausgabe, mit Protokoll", async () => {
    const rid = await receipt(1800);
    const r = await createAssetFromReceipt({ receiptId: rid, name: `${RUN} MacBook`, acquiredAt: "2026-03-04", category: "custom", usefulLifeYears: 3 });
    expect(r.ok, r.message).toBe(true);
    const a = await db.asset.findUniqueOrThrow({ where: { receiptId: rid } });
    expect(a.cost.toNumber()).toBe(1800);
    expect(a.usefulLifeMonths).toBe(36);
    expect(await db.changeLog.count({ where: { entity: "asset", entityId: a.id, action: "create" } })).toBe(1);

    const again = await createAssetFromReceipt({ receiptId: rid, name: "doppelt", acquiredAt: "2026-03-04", category: "computer" });
    expect(again.ok).toBe(false);

    const rep = await loadReports(2026, "J");
    const afa = rep.statement.expenses.find((l) => l.key === "afa")!;
    expect(afa.entries.find((e) => e.id === `afa-${a.id}`)!.amount).toBe(500);
    expect(rep.statement.expenses.flatMap((l) => l.entries).some((e) => e.id === rid)).toBe(false);

    // Beleg einer Anlage lässt sich nicht löschen, auch nicht als Entwurf
    await db.receipt.update({ where: { id: rid }, data: { status: "INBOX" } });
    const del = await deleteReceipt(rid);
    expect(del.ok).toBe(false);
    expect(del.message).toMatch(/gehört zur Anlage/);
    await db.receipt.update({ where: { id: rid }, data: { status: "BOOKED" } });

    // Entfernen: Beleg zählt wieder als Ausgabe
    const rm = await deleteAsset(a.id);
    expect(rm.ok).toBe(true);
    expect(await db.changeLog.count({ where: { entity: "asset", entityId: a.id, action: "delete" } })).toBe(1);
    const rep2 = await loadReports(2026, "J");
    expect(rep2.statement.expenses.flatMap((l) => l.entries).some((e) => e.id === rid)).toBe(true);
  });

  it("Einlage: alter Computer gibt nichts her, neuer Rest wird abgeschrieben", async () => {
    const old = await createContribution({ name: `${RUN} Alter Laptop`, privateAcquiredAt: "2024-06-01", privateCost: 2400, contributedAt: "2026-01-01", category: "computer" });
    expect(old.ok).toBe(true);
    expect(old.message).toMatch(/Nichts abzuschreiben/);
    expect(await db.asset.count({ where: { name: `${RUN} Alter Laptop` } })).toBe(0);

    const chair = await createContribution({ name: `${RUN} Bürostuhl`, privateAcquiredAt: "2025-01-15", privateCost: 1560, contributedAt: "2026-01-15", category: "furniture" });
    expect(chair.ok, chair.message).toBe(true);
    const row = (await listAssetsWithSchedule()).find((x) => x.name === `${RUN} Bürostuhl`)!;
    expect(row).toMatchObject({ kind: "CONTRIBUTION", cost: 1440, usefulLifeMonths: 144 });
    expect(row.schedule[0]).toEqual({ year: 2026, amount: 120, bookValueEnd: 1320 });
  });

  it("Eingaben werden geprüft", async () => {
    expect((await createAssetFromReceipt({ receiptId: "nope", name: "x", acquiredAt: "2026-01-01", category: "computer" })).ok).toBe(false);
    expect((await createContribution({ name: "x", privateAcquiredAt: "2026-02-01", privateCost: 100, contributedAt: "2026-01-01", category: "computer" })).message).toMatch(/nicht vor dem Kauf/);
    expect((await createContribution({ name: "x", privateAcquiredAt: "2020-01-01", privateCost: 1500, contributedAt: "2026-01-01", category: "furniture" })).message).toMatch(/Zeitwert/);
  });

  it("Abgang: Entnahme mit Zeitwert in EÜR, Steuer-Paket und DATEV; zurücknehmen", async () => {
    const rid = await receipt(1200);
    const made = await createAssetFromReceipt({ receiptId: rid, name: `${RUN} Kamera`, acquiredAt: "2026-01-10", category: "custom", usefulLifeYears: 5 });
    if (!made.ok || !made.data) throw new Error(made.message);
    const id = made.data.id;

    expect((await disposeAsset(id, { kind: "WITHDRAWAL", date: "2026-06-20" })).message).toMatch(/Zeitwert/);
    const r = await disposeAsset(id, { kind: "WITHDRAWAL", date: "2026-06-20", value: 700 });
    expect(r.ok, r.message).toBe(true);
    expect(r.message).toMatch(/Restbuchwert 1\.080,00\s€/);
    expect((await disposeAsset(id, { kind: "SCRAP", date: "2026-07-01" })).ok).toBe(false);

    const rep = await loadReports(2026, "J");
    const entry = (key: string, list: "income" | "expenses") => rep.statement[list].find((l) => l.key === key)?.entries.find((e) => e.id.endsWith(id));
    expect(entry("afa", "expenses")!.amount).toBe(120);
    expect(entry("asset-rest", "expenses")!.amount).toBe(1080);
    expect(entry("withdrawal", "income")!.amount).toBe(700);

    // Steuer-Paket: Anlagenverzeichnis mit Zugang, AfA, Abgang, Endwert 0
    const pkg = await buildTaxPackage(2026, "J");
    const files = unzip(pkg.zip);
    const csv = new TextDecoder().decode(files.get("03_Auswertung/Anlagenverzeichnis_2026.csv")!);
    const line = csv.split("\r\n").find((l) => l.startsWith(`${RUN} Kamera`))!;
    expect(line.split(";").slice(4, 9)).toEqual(["0,00", "1200,00", "120,00", "1080,00", "0,00"]);
    const readme = new TextDecoder().decode(files.get("03_Auswertung/LIESMICH.txt")!);
    expect(readme).toMatch(/Anlagenverzeichnis/);
    // Ablage: Übersicht aller Dateien im Hauptordner, Belege je Monat
    expect(files.has("Übersicht.csv")).toBe(true);
    expect([...files.keys()].some((n) => /^02_Ausgaben\/2026-\d\d\//.test(n) || !n.startsWith("02_Ausgaben/"))).toBe(true);
    // Aufbewahrungsfristen nach BEG IV: Belege 8, Bücher und Aufzeichnungen 10 Jahre
    expect(readme).toMatch(/Buchungsbelege\): 8 Jahre/);
    expect(readme).toMatch(/Anlagenverzeichnis: 10 Jahre/);

    // DATEV: Beleg aufs Anlagekonto, AfA, Abgang, Entnahme
    const b = await receiptBookings(new Date("2026-01-01T00:00:00"), new Date("2026-12-31T23:59:59"));
    expect(b.find((x) => x.text.startsWith(`Apple ${RUN}`) && x.account === "0490")).toBeDefined();
    expect(b.find((x) => x.text === `AfA ${RUN} Kamera`)).toMatchObject({ account: "4830", contra: "0490", amount: 120, date: "2026-06-20" });
    expect(b.find((x) => x.text === `Abgang ${RUN} Kamera`)).toMatchObject({ account: "2310", amount: 1080 });
    expect(b.find((x) => x.text === `Entnahme ${RUN} Kamera`)).toMatchObject({ account: "1800", contra: "8920", amount: 700 });

    expect((await undoDisposal(id)).ok).toBe(true);
    const after = (await listAssetsWithSchedule()).find((x) => x.id === id)!;
    expect(after.disposedAt).toBeNull();
    expect(await db.changeLog.count({ where: { entity: "asset", entityId: id, action: "update" } })).toBe(2);
  });
});
