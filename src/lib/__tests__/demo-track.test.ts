import { afterEach, describe, expect, it, vi } from "vitest";
import { externalHost, trackDemo } from "../demo-track";

afterEach(() => vi.unstubAllGlobals());

describe("Ausstiege", () => {
  const origin = "https://quittiert-latest.onrender.com";

  it("nur der Host bei Links in eine andere Domain", () => {
    expect(externalHost("https://github.com/dirkschmid/quittiert?x=1", origin)).toBe("github.com");
    expect(externalHost("http://example.org/pfad#a", origin)).toBe("example.org");
  });

  it("interne Links, Anker, mailto und leere Ziele zählen nicht", () => {
    expect(externalHost("/rechnungen/123", origin)).toBeNull();
    expect(externalHost(`${origin}/hilfe`, origin)).toBeNull();
    expect(externalHost("#oben", origin)).toBeNull();
    expect(externalHost("mailto:a@b.de", origin)).toBeNull();
    expect(externalHost("javascript:void(0)", origin)).toBeNull();
    expect(externalHost(null, origin)).toBeNull();
  });
});

describe("trackDemo", () => {
  it("tut ohne Statistik-Skript nichts und wirft nie", () => {
    expect(() => trackDemo("suche-geoeffnet")).not.toThrow(); // kein window
    vi.stubGlobal("window", {});
    expect(() => trackDemo("suche-geoeffnet")).not.toThrow(); // kein umami
  });

  it("gibt Name und Angaben an Umami weiter", () => {
    const track = vi.fn();
    vi.stubGlobal("window", { umami: { track } });
    trackDemo("ausstieg-link", { ziel: "github.com" });
    expect(track).toHaveBeenCalledWith("ausstieg-link", { ziel: "github.com" });
  });
});
