import { describe, expect, it } from "vitest";
import { stageOf } from "../quote-section-meters";

/** Stufen eines Kontingents: im Rahmen, fast, ausgeschöpft (noch abrechnen), erledigt, überschritten. */
describe("Kontingent-Stufen", () => {
  it("erfasst (Projektseite und Dashboard)", () => {
    expect(stageOf("ok", 1, 3, 0, true)).toBe("ok");
    expect(stageOf("near", 2.5, 3, 0, true)).toBe("near");
    // 3 von 3 erfasst, nichts abgerechnet: voll, jetzt abrechnen
    expect(stageOf("near", 3, 3, 0, true)).toBe("full");
    // Angezeigt wird eine Nachkommastelle: 2,98 h stehen als „3 von 3“ da und gelten als voll
    expect(stageOf("near", 2.98, 3, 0, true)).toBe("full");
    // Geleistet und abgerechnet: erledigt
    expect(stageOf("near", 3, 3, 3, true)).toBe("done");
    expect(stageOf("over", 3.5, 3, 0, true)).toBe("over");
    // Genau erfasst, aber mehr abgerechnet als angeboten: überschritten
    expect(stageOf("over", 3, 3, 4, true)).toBe("over");
  });

  it("abgerechnet (Angebotsseite): voll heißt erledigt", () => {
    expect(stageOf("near", 3, 3, 3, false)).toBe("done");
    expect(stageOf("near", 2.5, 3, 2.5, false)).toBe("near");
  });
});
