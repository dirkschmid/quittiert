"use server";

import { timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { clearSetupCode, configuredSetupCode, MIN_PASSWORD_LENGTH, normalizeSetupCode, setupCode, writeStoredAuth } from "@/lib/auth/local-auth";
import { hashPassword } from "@/lib/auth/password";
import { authMode, createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

// Bremse gegen Durchprobieren des Codes: höchstens 5 Fehlversuche je Minute und Adresse
const attempts = new Map<string, number[]>();
const WINDOW = 60_000;
const MAX = 5;

export type SetupState = { error?: string; field?: "code" | "password" | "repeat" };

/**
 * Einrichtung: Code aus dem Server-Protokoll prüfen, Passwort festlegen, anmelden. Nur solange es noch kein
 * Passwort gibt; danach führt /einrichtung zur Anmeldung.
 */
export async function completeSetup(_: SetupState | undefined, form: FormData): Promise<SetupState> {
  if (authMode() === "on") redirect("/login");
  if (authMode() === "demo") redirect("/");
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "lokal";
  const now = Date.now();
  const recent = (attempts.get(ip) ?? []).filter((t) => now - t < WINDOW);
  if (recent.length >= MAX) return { error: "Zu viele Versuche. Bitte in einer Minute noch einmal." };

  const code = normalizeSetupCode(String(form.get("code") ?? ""));
  const expected = setupCode();
  const codeOk = code.length === expected.length && timingSafeEqual(Buffer.from(code), Buffer.from(expected));
  if (!codeOk) {
    attempts.set(ip, [...recent, now]);
    await new Promise((r) => setTimeout(r, 400));
    return {
      field: "code",
      error: configuredSetupCode()
        ? "Der Einrichtungs-Code stimmt nicht. Es ist der Wert, den du als SETUP_CODE eingetragen hast."
        : "Der Einrichtungs-Code stimmt nicht. Er steht im Protokoll des Servers, siehe unten.",
    };
  }
  const password = String(form.get("password") ?? "");
  if (password.length < MIN_PASSWORD_LENGTH)
    return { field: "password", error: `Bitte mindestens ${MIN_PASSWORD_LENGTH} Zeichen. Ein Satz aus mehreren Wörtern ist leicht zu merken und sicher.` };
  if (password !== String(form.get("repeat") ?? "")) return { field: "repeat", error: "Die beiden Passwörter sind nicht gleich." };

  attempts.delete(ip);
  writeStoredAuth(await hashPassword(password));
  clearSetupCode();
  (await cookies()).set(SESSION_COOKIE, await createSessionToken(), sessionCookieOptions());
  redirect("/?willkommen=1");
}
