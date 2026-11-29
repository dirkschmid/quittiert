import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { syncBlockVoice } from "../voice";

/** Gegen die echte Datenbank: Der Grundbestand aus der Migration ist textgleich mit blocks.ts und wechselt die Form. */
assertTestDatabase(process.env.DATABASE_URL!);

afterAll(async () => {
  await syncBlockVoice(null);
});

describe("Textbausteine zur Rechtsform", () => {
  it("GmbH: Haftung in der Wir-Form; danach Einzelunternehmen: wieder Ich-Form; ein zweites Mal ändert nichts", async () => {
    await syncBlockVoice(null);
    expect(await syncBlockVoice("GmbH")).toBeGreaterThanOrEqual(8);
    const h = await db.conditionBlock.findFirstOrThrow({ where: { key: "haftung" } });
    expect(h.text).toMatch(/^Wir haften/);
    expect(h.textEn).toMatch(/^We are liable/);
    expect(await syncBlockVoice("GmbH")).toBe(0);
    expect(await syncBlockVoice("Einzelunternehmen")).toBeGreaterThanOrEqual(8);
    expect((await db.conditionBlock.findFirstOrThrow({ where: { key: "haftung" } })).text).toMatch(/^Ich hafte/);
  });
});
