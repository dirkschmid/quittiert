import { describe, expect, it } from "vitest";
import { tooLongMessage } from "../limits";
import { LIMITS } from "../schema";

const base = { subject: "Digitalisierung 2027", introText: "", closingText: "", items: [{ title: "Konzept", description: "x".repeat(2214) }] };

describe("Längen im YAML-Import", () => {
  it("Leistungsblöcke über 2.000 Zeichen sind erlaubt (Phase 1 eines echten Angebots hatte 2.214)", () => {
    expect(LIMITS.itemDescription).toBe(5000);
    expect(tooLongMessage(base)).toBeNull();
  });

  it("zu lang: Meldung nennt Position, Länge und Ausweg statt „items: Maximal … Zeichen“", () => {
    const msg = tooLongMessage({ ...base, items: [{ title: "Machbarkeit, Abstimmung und Lösungskonzept", description: "x".repeat(5300) }] });
    expect(msg).toBe(
      "Zu lang für ein Dokument. Die Leistungsbeschreibung von „Machbarkeit, Abstimmung und Lösungskonzept“ hat 5.300 Zeichen, erlaubt sind 5.000. Am besten auf zwei Abschnitte aufteilen.",
    );
  });

  it("prüft auch Betreff, Einleitung und Titel; lange Titel gekürzt", () => {
    const msg = tooLongMessage({ subject: "B".repeat(201), introText: "E".repeat(2001), closingText: "", items: [{ title: "T".repeat(250), description: "" }] })!;
    expect(msg).toContain("Der Betreff hat 201 Zeichen, erlaubt sind 200");
    expect(msg).toContain("Die Einleitung hat 2.001 Zeichen");
    expect(msg).toContain(`Der Titel von „${"T".repeat(60)}…“ hat 250 Zeichen`);
  });
});
