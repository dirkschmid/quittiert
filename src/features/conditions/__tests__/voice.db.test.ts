import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { TEMPLATE_DEFAULTS } from "@/features/templates/types";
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

  it("Vorlagen: unveränderte Standardtexte wechseln mit, eigene bleiben", async () => {
    await syncBlockVoice(null);
    const t = await db.documentTemplate.create({
      data: { name: `Ton ${Date.now()}`, quoteIntroText: TEMPLATE_DEFAULTS.quoteIntroText, invoiceIntroText: "Moin, hier meine Rechnung:" },
    });
    await syncBlockVoice("GmbH");
    let row = await db.documentTemplate.findUniqueOrThrow({ where: { id: t.id } });
    expect(row.quoteIntroText).toBe("gerne unterbreiten wir Ihnen folgendes Angebot:");
    expect(row.invoiceIntroText).toBe("Moin, hier meine Rechnung:");
    await syncBlockVoice("e. K.");
    row = await db.documentTemplate.findUniqueOrThrow({ where: { id: t.id } });
    expect(row.quoteIntroText).toBe(TEMPLATE_DEFAULTS.quoteIntroText);
    await db.documentTemplate.delete({ where: { id: t.id } });
  });
});
