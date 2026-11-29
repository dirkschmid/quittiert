import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { saveService } from "../actions";
import { listServices } from "../queries";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/** Leistungskatalog mit Kategorie gegen die Testdatenbank. */
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = Date.now();

describe("Leistungskatalog: Kategorie", () => {
  it("speichert die Kategorie, leere Kategorie wird null", async () => {
    const base = { description: "", defaultRate: "120,00", unit: "HUR", taxRate: "19" as const };
    expect((await saveService(null, { ...base, title: `Workshop ${RUN}`, category: "  Beratung " })).ok).toBe(true);
    expect((await saveService(null, { ...base, title: `Pflege ${RUN}`, category: "" })).ok).toBe(true);
    const rows = (await listServices()).filter((s) => s.title.endsWith(String(RUN)));
    expect(rows.map((r) => [r.title, r.category])).toEqual(expect.arrayContaining([[`Workshop ${RUN}`, "Beratung"], [`Pflege ${RUN}`, null]]));
    await db.serviceItem.deleteMany({ where: { title: { endsWith: String(RUN) } } });
  });

  it("begrenzt die Kategorie auf 60 Zeichen", async () => {
    const r = await saveService(null, { title: `Zu lang ${RUN}`, description: "", defaultRate: "1", unit: "HUR", taxRate: "19", category: "x".repeat(61) });
    expect(r.ok).toBe(false);
  });
});
