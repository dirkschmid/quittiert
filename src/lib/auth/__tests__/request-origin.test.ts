import { describe, expect, it } from "vitest";
import { clientIp, describeClient } from "../request-origin";

const headers = (o: Record<string, string>) => new Headers(o);
const ON_FLY = { FLY_APP_NAME: "quittiert" };

describe("Echte Adresse", () => {
  it("auf Fly geht Fly-Client-IP vor", () => {
    expect(clientIp(headers({ "fly-client-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1, 203.0.113.7" }), ON_FLY)).toBe("203.0.113.7");
  });

  it("außerhalb von Fly zählt ein mitgeschicktes Fly-Client-IP nicht", () => {
    expect(clientIp(headers({ "fly-client-ip": "6.6.6.6", "x-forwarded-for": "198.51.100.9" }), {})).toBe("198.51.100.9");
  });

  it("selbst mitgeschickte Adresse vorn in X-Forwarded-For zählt nicht, nur die vom Proxy angehängte", () => {
    expect(clientIp(headers({ "x-forwarded-for": "1.2.3.4, 198.51.100.9" }), {})).toBe("198.51.100.9");
  });

  it("X-Real-IP, sonst lokal", () => {
    expect(clientIp(headers({ "x-real-ip": "192.0.2.4" }), {})).toBe("192.0.2.4");
    expect(clientIp(headers({}), {})).toBe("lokal");
  });
});

describe("Programm", () => {
  it("Browser und System", () => {
    expect(describeClient("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1")).toBe("Safari auf iPhone");
    expect(describeClient("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36")).toBe("Chrome auf Mac");
    expect(describeClient("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0")).toBe("Firefox auf Windows");
  });

  it("Werkzeuge und Skripte mit Namen, leer als unbekannt", () => {
    expect(describeClient("curl/8.7.1")).toBe("curl");
    expect(describeClient("python-requests/2.32.3")).toBe("python-requests");
    expect(describeClient("")).toBe("unbekannt");
    expect(describeClient(null)).toBe("unbekannt");
  });
});
