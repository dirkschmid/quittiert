import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { todayInput } from "@/lib/dates";
import { assertTestDatabase } from "@/test/test-db";
import { setDispatched } from "../actions";
import { isUndispatched } from "../status";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

assertTestDatabase(process.env.DATABASE_URL!);
const add = (data: object = {}) =>
  db.document.create({ data: { type: "INVOICE", status: "OPEN", number: `T-VS-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, finalizedAt: new Date(), sentAt: new Date(), ...data } });
const state = async (id: string) => {
  const d = await db.document.findUniqueOrThrow({ where: { id } });
  return { at: d.dispatchedAt, open: isUndispatched(d.status, d.finalizedAt, d.dispatchedAt) };
};

describe("Als versendet markieren", { retry: 2 }, () => {
  it("geht trotz Festschreibung, auch rückdatiert, und lässt sich zurücknehmen", async () => {
    const d = await add();
    expect(await state(d.id)).toEqual({ at: null, open: true });
    expect((await setDispatched(d.id, "2026-12-01")).ok).toBe(true);
    const marked = await state(d.id);
    expect(marked.at?.toISOString().slice(0, 10)).toBe("2026-12-01");
    expect(marked.open).toBe(false);
    expect((await setDispatched(d.id, null)).ok).toBe(true);
    expect((await state(d.id)).open).toBe(true);
    expect((await setDispatched(d.id, todayInput())).ok).toBe(true);
  });

  it("lehnt Entwürfe, Zukunft und Unsinn ab; Bezahltes braucht kein Häkchen", async () => {
    const draft = await add({ status: "DRAFT", number: null, finalizedAt: null });
    expect((await setDispatched(draft.id, todayInput())).ok).toBe(false);
    const d = await add();
    expect((await setDispatched(d.id, "2099-01-01")).ok).toBe(false);
    expect((await setDispatched(d.id, "morgen")).ok).toBe(false);
    expect((await state((await add({ status: "PAID" })).id)).open).toBe(false);
  });
});
