import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { deleteConditionBlock, moveConditionBlock, saveConditionBlock } from "../actions";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = Date.now();
const order = async () => (await db.conditionBlock.findMany({ orderBy: [{ sort: "asc" }, { title: "asc" }], select: { id: true } })).map((b) => b.id);

describe("Textbausteine speichern", () => {
  it("Grundbestand aus der Migration ist da", async () => {
    const keys = (await db.conditionBlock.findMany({ select: { key: true } })).map((b) => b.key);
    expect(keys).toEqual(expect.arrayContaining(["zahlung", "haftung", "abnahme"]));
    // Englische Fassung aus der zweiten Migration
    expect(await db.conditionBlock.findUniqueOrThrow({ where: { key: "abnahme" } })).toMatchObject({ titleEn: "Acceptance" });
  });

  it("anlegen, Kürzel eindeutig und im YAML-Format, verschieben, ändern, löschen", async () => {
    const key = `test_${RUN}`;
    expect((await saveConditionBlock(null, { title: "Test", key, text: "Text", defaultOn: false })).ok).toBe(true);
    const dup = await saveConditionBlock(null, { title: "Doppelt", key, text: "Text", defaultOn: false });
    expect(dup.ok).toBe(false);
    expect(dup.ok ? null : dup.fieldErrors?.key?.[0]).toMatch(/Schon vergeben/);
    const bad = await saveConditionBlock(null, { title: "X", key: "Mit Leerzeichen", text: "Text", defaultOn: false });
    const halfEn = await saveConditionBlock(null, { title: "X", key: `${key}_en`, text: "Text", titleEn: "Only title", textEn: "", defaultOn: false });
    expect(halfEn.ok ? null : halfEn.fieldErrors?.textEn?.[0]).toMatch(/zusammen/);
    expect(bad.ok ? null : bad.fieldErrors?.key).toBeTruthy();

    const row = await db.conditionBlock.findUniqueOrThrow({ where: { key } });
    const before = await order();
    expect(before.at(-1)).toBe(row.id); // neu steht am Ende
    await moveConditionBlock(row.id, -1);
    expect((await order()).indexOf(row.id)).toBe(before.indexOf(row.id) - 1);

    expect((await saveConditionBlock(row.id, { title: "Test neu", key, text: "Neuer Text", defaultOn: true })).ok).toBe(true);
    expect(await db.conditionBlock.findUniqueOrThrow({ where: { key } })).toMatchObject({ title: "Test neu", defaultOn: true });
    expect((await deleteConditionBlock(row.id)).ok).toBe(true);
    expect(await db.conditionBlock.count({ where: { key } })).toBe(0);
  });
});
