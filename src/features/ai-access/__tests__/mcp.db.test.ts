import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { createAiAccess, hashKey, revokeAiAccess, verifyAiKey } from "../keys";
import { handleMcp } from "../http";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/**
 * KI-Zugang per MCP, Ende zu Ende über die HTTP-Route: Schlüssel prüfen, Werkzeuge auflisten, Format lesen, Entwurf
 * prüfen und anlegen. Festschreiben und Versenden gibt es nicht als Werkzeug.
 */
assertTestDatabase(process.env.DATABASE_URL!);

const URL_BASE = "https://buchhaltung.example";
let key = "";
let accessId = "";
let seq = 0;

async function rpc(method: string, params: unknown, opts: { key?: string | null; pathKey?: string } = {}) {
  const k = opts.key === undefined ? key : opts.key;
  const req = new Request(`${URL_BASE}/api/mcp${opts.pathKey ? `/${opts.pathKey}` : ""}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2025-06-18",
      ...(k ? { Authorization: `Bearer ${k}` } : {}),
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++seq, method, params }),
  });
  const res = await handleMcp(req, opts.pathKey);
  const text = await res.text();
  const body = text.startsWith("{") ? JSON.parse(text) : JSON.parse(text.split("\n").find((l) => l.startsWith("data: "))!.slice(6));
  return { status: res.status, body };
}

const call = async (name: string, args: Record<string, unknown> = {}) => {
  const r = await rpc("tools/call", { name, arguments: args });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const result = r.body.result as { content: { text: string }[]; isError?: boolean };
  return { text: result.content[0].text, isError: !!result.isError };
};

const YAML = `format: 3
art: angebot
kunde:
  kuerzel: MCPT
  name: MCP Testkunde GmbH
  adresse: ["Teststraße 5", "10115 Berlin"]
datum: 2026-11-27
betreff: Workshop KI-Zugang
teile:
  - titel: Workshop
    abschnitte:
      - titel: Vorbereitung und Durchführung
        preis: pauschale
        betrag: 1800
        leistungen:
          - Vorgespräch und Agenda
          - Workshop vor Ort
`;

beforeAll(async () => {
  const c = await createAiAccess("Claude Test");
  key = c.key;
  accessId = c.access.id;
});

afterAll(async () => {
  await db.document.deleteMany({ where: { createdVia: "Claude Test" } });
  await db.customer.deleteMany({ where: { shortCode: "MCPT" } });
  await db.aiAccess.deleteMany({ where: { name: { startsWith: "Claude Test" } } });
});

describe("Schlüssel", () => {
  it("speichert nur den Hash und erkennt den Schlüssel", async () => {
    const row = await db.aiAccess.findUniqueOrThrow({ where: { id: accessId } });
    expect(row.keyHash).toBe(hashKey(key));
    expect(row.keyHash).not.toContain(key.slice(3));
    expect(row.keyPrefix).toBe(key.slice(0, 7));
    expect(await verifyAiKey(key)).toEqual({ id: accessId, name: "Claude Test" });
    expect(await verifyAiKey("qk_" + "0".repeat(40))).toBeNull();
    expect(await verifyAiKey("irgendwas")).toBeNull();
    expect(await verifyAiKey(null)).toBeNull();
  });

  it("ohne oder mit falschem Schlüssel: 401 ohne Daten", async () => {
    const none = await rpc("tools/list", {}, { key: null });
    expect(none.status).toBe(401);
    expect(JSON.stringify(none.body)).not.toContain("entwurf_anlegen");
    expect((await rpc("tools/list", {}, { key: "qk_" + "f".repeat(40) })).status).toBe(401);
  });

  it("Schlüssel im Pfad funktioniert wie der Header", async () => {
    const r = await rpc("tools/list", {}, { key: null, pathKey: key });
    expect(r.status).toBe(200);
  });

  it("gesperrter Zugang kommt nicht mehr hinein", async () => {
    const other = await createAiAccess("Claude Test gesperrt");
    expect((await rpc("tools/list", {}, { key: other.key })).status).toBe(200);
    await revokeAiAccess(other.access.id);
    expect((await rpc("tools/list", {}, { key: other.key })).status).toBe(401);
  });
});

describe("Werkzeuge", () => {
  it("initialize nennt Anleitung, tools/list die Werkzeuge, aber kein Festschreiben oder Versenden", async () => {
    const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } });
    expect(init.status).toBe(200);
    expect(init.body.result.instructions).toContain("entwurf_pruefen");
    const list = await rpc("tools/list", {});
    const names = (list.body.result.tools as { name: string }[]).map((t) => t.name).sort();
    expect(names).toEqual(["angebote", "entwurf_anlegen", "entwurf_pruefen", "format_beschreibung", "kunden", "leistungen", "rechnungen", "textbausteine", "ueberblick"]);
    expect(names.some((n) => /festschreib|senden|storn|loesch/.test(n))).toBe(false);
  });

  it("format_beschreibung liefert die Format-3-Beschreibung mit Beispiel", async () => {
    const r = await call("format_beschreibung");
    expect(r.text).toContain("Format 3");
    expect(r.text).toContain("```yaml\nformat: 3");
  });

  it("Lesewerkzeuge antworten mit JSON", async () => {
    for (const name of ["kunden", "leistungen", "textbausteine", "angebote", "rechnungen", "ueberblick"]) {
      const r = await call(name);
      expect(r.isError, name).toBe(false);
      expect(() => JSON.parse(r.text), name).not.toThrow();
    }
    const overview = JSON.parse((await call("ueberblick")).text);
    expect(overview.jahr).toHaveProperty("steuer_ruecklage");
    expect(overview.forderungen).toHaveProperty("offen");
  });

  it("entwurf_pruefen meldet Fehler verständlich und legt nichts an", async () => {
    const before = await db.document.count();
    const bad = await call("entwurf_pruefen", { yaml: "format: 3\nart: angebot\n" });
    expect(bad.isError).toBe(true);
    expect(bad.text).toMatch(/^Fehler: /);
    const ok = await call("entwurf_pruefen", { yaml: YAML });
    expect(ok.isError).toBe(false);
    const p = JSON.parse(ok.text);
    expect(p).toMatchObject({ ok: true, art: "angebot", netto: 1800, kunde: { status: "wird neu angelegt" } });
    expect(await db.document.count()).toBe(before);
  });

  it("entwurf_anlegen legt einen Entwurf an, markiert die Herkunft und gibt den Link zurück", async () => {
    const r = await call("entwurf_anlegen", { yaml: YAML });
    expect(r.isError, r.text).toBe(false);
    const out = JSON.parse(r.text);
    expect(out).toMatchObject({ ok: true, art: "angebot", kunde_neu: true });
    expect(out.link).toMatch(new RegExp(`^${URL_BASE}/angebote/[a-z0-9]+$`));
    const doc = await db.document.findUniqueOrThrow({ where: { id: out.link.split("/").pop() } });
    expect(doc).toMatchObject({ type: "QUOTE", status: "DRAFT", number: null, createdVia: "Claude Test", subject: "Workshop KI-Zugang" });
    expect(doc.netTotal.toNumber()).toBe(1800);
    // Zweites Mal: Kunde wird per Kürzel gefunden, nicht doppelt angelegt
    const again = JSON.parse((await call("entwurf_anlegen", { yaml: YAML })).text);
    expect(again.kunde_neu).toBe(false);
    expect(await db.customer.count({ where: { shortCode: "MCPT" } })).toBe(1);
  });

  it("kunden findet den neuen Kunden per Suche", async () => {
    const rows = JSON.parse((await call("kunden", { suche: "mcpt" })).text);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kuerzel: "MCPT", name: "MCP Testkunde GmbH" });
  });

  it("zuletzt genutzt wird gesetzt", async () => {
    const row = await db.aiAccess.findUniqueOrThrow({ where: { id: accessId } });
    expect(row.lastUsedAt).not.toBeNull();
  });
});
