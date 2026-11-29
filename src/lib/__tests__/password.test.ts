import { describe, expect, it } from "vitest";
import { hashPassword, isPasswordHash, verifyPassword } from "../auth/password";

describe("Passwort-Hash", () => {
  it("richtiges Passwort passt, falsches nicht", async () => {
    const h = await hashPassword("Mein-sicheres-Passwort-2026");
    expect(await verifyPassword("Mein-sicheres-Passwort-2026", h)).toBe(true);
    expect(await verifyPassword("Mein-sicheres-Passwort-2027", h)).toBe(false);
    expect(await verifyPassword("", h)).toBe(false);
  });

  it("derselbe Text ergibt jedes Mal einen anderen Hash (Salz), beide passen", async () => {
    const a = await hashPassword("gleich");
    const b = await hashPassword("gleich");
    expect(a).not.toBe(b);
    expect(await verifyPassword("gleich", a)).toBe(true);
    expect(await verifyPassword("gleich", b)).toBe(true);
  });

  it("Format ohne Dollarzeichen (Next.js würde es in .env als Variable auflösen)", async () => {
    const h = await hashPassword("x");
    expect(h).toMatch(/^scrypt:32768:8:1:/);
    expect(h).not.toContain("$");
    expect(isPasswordHash(h)).toBe(true);
  });

  it("Umlaute werden normalisiert: gleiche Eingabe in anderer Unicode-Form passt", async () => {
    const h = await hashPassword("Müller-Größe");
    expect(await verifyPassword("Müller-Größe", h)).toBe(true);
  });

  it("ungültige Hash-Formate lassen nie jemanden herein", async () => {
    for (const bad of ["", "klartext-passwort", "scrypt:1:2", "scrypt:a:b:c:d:e", undefined as unknown as string]) {
      expect(isPasswordHash(bad)).toBe(false);
      expect(await verifyPassword("klartext-passwort", bad)).toBe(false);
    }
  });
});
