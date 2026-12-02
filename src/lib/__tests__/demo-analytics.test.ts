import { describe, expect, it } from "vitest";
import { DEFAULT_ANALYTICS_SRC, DEFAULT_PRIVACY_URL, demoAnalytics } from "../demo-analytics";

const ID = "0b7f3c52-9a1e-4d2c-8f61-2a5c7e9d1b34";
const env = (v: Record<string, string>) => v as unknown as NodeJS.ProcessEnv;

describe("Demo-Statistik", () => {
  it("nur in der Demo und nur mit gültiger Kennung", () => {
    expect(demoAnalytics(env({ DEMO_ANALYTICS_ID: ID }))).toBeNull(); // normale Installation
    expect(demoAnalytics(env({ DEMO: "1" }))).toBeNull(); // keine Kennung
    expect(demoAnalytics(env({ DEMO: "1", DEMO_ANALYTICS_ID: "abc" }))).toBeNull();
    expect(demoAnalytics(env({ DEMO: "true", DEMO_ANALYTICS_ID: ID }))).toBeNull();
  });

  it("Standard ist Umami Cloud, die Adresse ist änderbar, aber nur https", () => {
    expect(demoAnalytics(env({ DEMO: "1", DEMO_ANALYTICS_ID: ` ${ID} ` }))).toEqual({
      src: DEFAULT_ANALYTICS_SRC,
      websiteId: ID,
      privacyUrl: DEFAULT_PRIVACY_URL,
    });
    expect(
      demoAnalytics(
        env({
          DEMO: "1",
          DEMO_ANALYTICS_ID: ID,
          DEMO_ANALYTICS_SRC: "https://stats.example.org/script.js",
        }),
      )?.src,
    ).toBe("https://stats.example.org/script.js");
    expect(
      demoAnalytics(
        env({
          DEMO: "1",
          DEMO_ANALYTICS_ID: ID,
          DEMO_ANALYTICS_SRC: "http://stats.example.org/script.js",
        }),
      ),
    ).toBeNull();
    expect(
      demoAnalytics(
        env({
          DEMO: "1",
          DEMO_ANALYTICS_ID: ID,
          DEMO_ANALYTICS_SRC: "javascript:alert(1)",
        }),
      ),
    ).toBeNull();
    expect(
      demoAnalytics(
        env({
          DEMO: "1",
          DEMO_ANALYTICS_ID: ID,
          DEMO_ANALYTICS_SRC: "kein link",
        }),
      ),
    ).toBeNull();
  });

  it("verlinkt eine eigene Datenschutzerklärung, aber nur über https", () => {
    const base = { DEMO: "1", DEMO_ANALYTICS_ID: ID };
    expect(demoAnalytics(env({ ...base, DEMO_PRIVACY_URL: "https://example.org/datenschutz" }))?.privacyUrl).toBe("https://example.org/datenschutz");
    expect(demoAnalytics(env({ ...base, DEMO_PRIVACY_URL: "http://example.org/datenschutz" }))).toBeNull();
    expect(demoAnalytics(env({ ...base, DEMO_PRIVACY_URL: "kein link" }))).toBeNull();
  });
});
