"use server";

import { timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { clearSetupCode, configuredSetupCode, MIN_PASSWORD_LENGTH, normalizeSetupCode, setupCode, writeStoredAuth } from "@/lib/auth/local-auth";
import { hashPassword } from "@/lib/auth/password";
import { recordAccess } from "@/lib/auth/access-log";
import { createBrake } from "@/lib/auth/brake";
import { clientIp } from "@/lib/auth/client-ip";
import { authMode, createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

// Bremse gegen Durchprobieren des Codes: je Adresse und für alle zusammen (siehe brake.ts)
const brake = createBrake();

export type SetupState = { error?: string; field?: "code" | "password" | "repeat" };

/**
 * Einrichtung: Code aus dem Server-Protokoll prüfen, Passwort festlegen, anmelden. Nur solange es noch kein
 * Passwort gibt; danach führt /einrichtung zur Anmeldung.
 */
export async function completeSetup(_: SetupState | undefined, form: FormData): Promise<SetupState> {
  if (authMode() === "on") redirect("/login");
  if (authMode() === "demo") redirect("/");
  const h = await headers();
  const ip = clientIp(h);
  if (brake.blocked(ip)) return { error: "Zu viele Versuche. Bitte in ein paar Minuten noch einmal." };

  const code = normalizeSetupCode(String(form.get("code") ?? ""));
  const expected = setupCode();
  const codeOk = code.length === expected.length && timingSafeEqual(Buffer.from(code), Buffer.from(expected));
  if (!codeOk) {
    brake.fail(ip);
    await recordAccess("setup", false, h);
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

  brake.reset(ip);
  writeStoredAuth(await hashPassword(password));
  clearSetupCode();
  await recordAccess("setup", true, h);
  (await cookies()).set(SESSION_COOKIE, await createSessionToken(), sessionCookieOptions());
  redirect("/?willkommen=1");
}
