import { describe, expect, it } from "vitest";
import { companySettingsSchema } from "../schema";

const field = companySettingsSchema.shape.taxState;

/** Bundesland des Finanzamts: optional, passt dann aber zur Steuernummer (sonst scheitert die Datei für Mein ELSTER). */
describe("Bundesland des Finanzamts", () => {
  it("leer und „Keine Angabe“ speichern nichts", () => {
    expect(field.parse("")).toBeNull();
    expect(field.parse("none")).toBeNull();
    expect(field.parse(undefined)).toBeNull();
    expect(field.parse("BY")).toBe("BY");
    expect(field.safeParse("XX").success).toBe(false);
  });
});
