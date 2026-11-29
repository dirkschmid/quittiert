import { afterEach, describe, expect, it, vi } from "vitest";
import { compareVersions, githubRepo } from "../update-check";
import { availableUpdate } from "../server/update-check-server";

describe("Versionen vergleichen", () => {
  it("numerisch je Stelle, mit oder ohne v, Vorabversionen wie die Hauptversion", () => {
    expect(compareVersions("0.65.0", "0.64.9")).toBeGreaterThan(0);
    expect(compareVersions("v0.10.0", "0.9.12")).toBeGreaterThan(0);
    expect(compareVersions("1.0.0", "1.0.0")).toBe(0);
    expect(compareVersions("0.64.0", "0.65.0")).toBeLessThan(0);
    expect(compareVersions("1.2.0-rc.1", "1.2.0")).toBe(0);
  });

  it("Repository nur von github.com", () => {
    expect(githubRepo("https://github.com/dirkschmid/quittiert")).toEqual({ owner: "dirkschmid", repo: "quittiert" });
    expect(githubRepo("https://github.com/a-b/c.d.git/")).toEqual({ owner: "a-b", repo: "c.d" });
    expect(githubRepo("https://gitlab.com/a/b")).toBeNull();
  });
});

describe("Hinweis auf neue Version", () => {
  afterEach(() => vi.unstubAllGlobals());
  const prod = { NODE_ENV: "production" } as NodeJS.ProcessEnv;
  const DAY = 24 * 60 * 60 * 1000;

  it("aus in der Entwicklung und mit UPDATE_CHECK=off, ohne Anfrage", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await availableUpdate({ NODE_ENV: "development" } as NodeJS.ProcessEnv)).toBeNull();
    expect(await availableUpdate({ ...prod, UPDATE_CHECK: "off" })).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("fragt höchstens einmal am Tag, nur nach der Versionsnummer; Fehler bleiben still", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ tag_name: "v99.0.0", html_url: "https://github.com/x/y/releases/v99.0.0" })));
    vi.stubGlobal("fetch", fetch);
    const t0 = 1_000_000_000_000;
    expect(await availableUpdate(prod, t0)).toEqual({ version: "99.0.0", url: "https://github.com/x/y/releases/v99.0.0" });
    expect(await availableUpdate(prod, t0 + DAY / 2)).toEqual({ version: "99.0.0", url: "https://github.com/x/y/releases/v99.0.0" });
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toMatch(/^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+\/releases\/latest$/);
    expect(init.headers["User-Agent"]).toBe("quittiert-update-check");

    // Nach einem Tag: GitHub nicht erreichbar → kein Hinweis, kein Fehler
    fetch.mockRejectedValueOnce(new Error("offline"));
    expect(await availableUpdate(prod, t0 + DAY + 1)).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
