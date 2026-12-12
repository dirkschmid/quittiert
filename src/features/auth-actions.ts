"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { verifyPassword } from "@/lib/auth/password";
import { noticeSinceLastLogin } from "@/lib/auth/access-log-queries";
import { createAttemptGuard } from "@/lib/auth/attempt-guard";
import { encodeLoginNotice, LOGIN_NOTICE_COOKIE, LOGIN_NOTICE_MAX_AGE } from "@/lib/auth/login-notice";
import { authMode, createSessionToken, passwordHash, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

// Bremse gegen Durchprobieren und Anmeldeprotokoll (siehe attempt-guard.ts)
const guard = createAttemptGuard("password");

const safeTarget = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/login") ? s : "/";
};

export async function login(_: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  if (authMode() === "demo") redirect("/");
  if (authMode() !== "on") redirect("/einrichtung");
  const requestHeaders = await headers();
  if (await guard.refuse(requestHeaders)) return { error: "Zu viele Versuche. Bitte in ein paar Minuten noch einmal." };

  const password = String(form.get("password") ?? "");
  const ok = password.length > 0 && (await verifyPassword(password, passwordHash() ?? ""));
  if (!ok) {
    await guard.failed(requestHeaders);
    await new Promise((r) => setTimeout(r, 400)); // gleichmäßige Antwortzeit
    return { error: "Das Passwort stimmt nicht." };
  }
  // Erst nachsehen, was seit der letzten Anmeldung war, dann diese eintragen
  const notice = await noticeSinceLastLogin();
  await guard.succeeded(requestHeaders);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await createSessionToken(), sessionCookieOptions());
  if (notice) jar.set(LOGIN_NOTICE_COOKIE, encodeLoginNotice(notice), { ...sessionCookieOptions(), httpOnly: false, maxAge: LOGIN_NOTICE_MAX_AGE });
  redirect(safeTarget(form.get("weiter")));
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
