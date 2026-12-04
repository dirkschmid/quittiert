import "server-only";
import { constants } from "node:fs";
import { access, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { STORAGE_PATHS, sqliteFilePath } from "@/lib/server/storage-root";
import { generateXRechnung, type XRechnungInput } from "@/lib/xrechnung";
import { generateFacturX } from "@/lib/zugferd";
import { validateXRechnungXml } from "@/lib/xrechnung-validator";

export type HealthCheck = { id: string; label: string; ok: boolean; detail: string };

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString("de-DE", { maximumFractionDigits: 1 })} MB`;

/** Bereitschaft von Datenbank, Speicherordnern, XRechnung- und ZUGFeRD-Erzeugung – für die Systemseite. */
export async function runHealthChecks(): Promise<HealthCheck[]> {
  const checks: HealthCheck[] = [];

  // Datenbank: erreichbar, beschreibbar, Migrationen vollständig
  try {
    const [settings, docs] = await Promise.all([db.companySettings.count(), db.document.count()]);
    const applied = await db.$queryRawUnsafe<{ n: number }[]>(`SELECT COUNT(*) AS n FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL`);
    const folders = (await readdir(path.join(/* turbopackIgnore: true */ process.cwd(), "prisma", "migrations"), { withFileTypes: true }).catch(() => [])).filter((e) => e.isDirectory()).length;
    const file = sqliteFilePath();
    const size = file ? (await stat(file).catch(() => null))?.size : null;
    const appliedCount = Number(applied[0]?.n ?? 0);
    const migrationsOk = !folders || appliedCount >= folders;
    checks.push({
      id: "db",
      label: "Datenbank",
      ok: migrationsOk && settings > 0,
      detail: [
        `${docs} Dokumente`,
        size ? mb(size) : null,
        migrationsOk ? `${appliedCount} Migrationen` : `${folders - appliedCount} Migrationen fehlen – npm run setup`,
        settings ? null : "Firmendaten fehlen",
      ]
        .filter(Boolean)
        .join(" · "),
    });
  } catch (e) {
    checks.push({ id: "db", label: "Datenbank", ok: false, detail: e instanceof Error ? e.message.split("\n")[0] : "nicht erreichbar" });
  }

  // Speicherordner: vorhanden und beschreibbar
  for (const [id, label, dir] of [
    ["uploads", "Uploads (Belege, Logos)", STORAGE_PATHS.uploads],
    ["archive", "GoBD-Archiv", STORAGE_PATHS.archive],
  ] as const) {
    try {
      await access(dir, constants.W_OK);
      const probe = path.join(/* turbopackIgnore: true */ dir, `.health-${process.pid}`);
      await writeFile(probe, "ok");
      await rm(probe);
      checks.push({ id, label, ok: true, detail: dir });
    } catch {
      checks.push({ id, label, ok: false, detail: `${dir} fehlt oder ist nicht beschreibbar` });
    }
  }

  // XRechnung (UBL) und ZUGFeRD (CII): Beispielrechnung erzeugen und gegen den Strukturvalidator prüfen
  const sample: XRechnungInput = {
    number: "TEST-1", issueDate: "2026-01-15", dueDate: "2026-01-29", serviceDateStart: "2026-01-15",
    seller: { name: "Test GmbH", street: "Weg 1", zip: "10115", city: "Berlin", countryCode: "DE", vatId: "DE123456789", email: "a@b.de", phone: "+49 30 1", contactName: "Test", iban: "DE89370400440532013000" },
    buyer: { name: "Kunde AG", street: "Weg 2", zip: "20095", city: "Hamburg", countryCode: "DE", email: "k@b.de" },
    buyerReference: "PO-1",
    items: [{ title: "Leistung", quantity: 1, unitCode: "C62", unitPrice: 100, discountPercent: 0, taxRate: 19, taxCategory: "S" }],
  };
  try {
    const r = validateXRechnungXml(generateXRechnung(sample));
    checks.push({ id: "xrechnung", label: "XRechnung-Erzeugung", ok: r.ok, detail: r.ok ? `Testrechnung erzeugt, ${r.checked} Regeln bestanden` : r.issues.map((i) => i.field).join(", ") });
  } catch (e) {
    checks.push({ id: "xrechnung", label: "XRechnung-Erzeugung", ok: false, detail: e instanceof Error ? e.message : "Fehler" });
  }
  try {
    // Profil EN 16931 trägt nicht die XRechnung-Kennung (BR-DE-21), alles andere gilt genauso
    const r = validateXRechnungXml(generateFacturX(sample));
    const errors = r.issues.filter((i) => i.level === "error" && i.rule !== "BR-DE-21");
    checks.push({ id: "zugferd", label: "ZUGFeRD-Erzeugung", ok: errors.length === 0, detail: errors.length === 0 ? "Testrechnung im Profil EN 16931 erzeugt und geprüft" : errors.map((i) => i.field).join(", ") });
  } catch (e) {
    checks.push({ id: "zugferd", label: "ZUGFeRD-Erzeugung", ok: false, detail: e instanceof Error ? e.message : "Fehler" });
  }
  return checks;
}
