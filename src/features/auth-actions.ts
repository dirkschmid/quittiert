"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { verifyPassword } from "@/lib/auth/password";
import { noticeSinceLastLogin, recordAccess } from "@/lib/auth/access-log";
import { createBrake } from "@/lib/auth/brake";
import { clientIp } from "@/lib/auth/client-ip";
import { encodeLoginNotice, LOGIN_NOTICE_COOKIE, LOGIN_NOTICE_MAX_AGE } from "@/lib/auth/login-notice";
import { authMode, createSessionToken, passwordHash, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

// Bremse gegen Durchprobieren: je Adresse und für alle zusammen (siehe brake.ts)
const brake = createBrake();

const safeTarget = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/login") ? s : "/";
};

export async function login(_: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  if (authMode() === "demo") redirect("/");
  if (authMode() !== "on") redirect("/einrichtung");
  const h = await headers();
  const ip = clientIp(h);
  if (brake.blocked(ip)) return { error: "Zu viele Versuche. Bitte in ein paar Minuten noch einmal." };

  const password = String(form.get("password") ?? "");
  const ok = password.length > 0 && (await verifyPassword(password, passwordHash() ?? ""));
  if (!ok) {
    brake.fail(ip);
    await recordAccess("password", false, h);
    await new Promise((r) => setTimeout(r, 400)); // gleichmäßige Antwortzeit
    return { error: "Das Passwort stimmt nicht." };
  }
  brake.reset(ip);
  // Erst nachsehen, was seit der letzten Anmeldung war, dann diese eintragen
  const notice = await noticeSinceLastLogin();
  await recordAccess("password", true, h);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await createSessionToken(), sessionCookieOptions());
  if (notice) jar.set(LOGIN_NOTICE_COOKIE, encodeLoginNotice(notice), { ...sessionCookieOptions(), httpOnly: false, maxAge: LOGIN_NOTICE_MAX_AGE });
  redirect(safeTarget(form.get("weiter")));
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
