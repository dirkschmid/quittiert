"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { verifyPassword } from "@/lib/auth/password";
import { authMode, createSessionToken, passwordHash, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

// Bremse gegen Durchprobieren: höchstens 5 Fehlversuche je Minute und Adresse (Einzelbenutzer, ein Prozess)
const attempts = new Map<string, number[]>();
const WINDOW = 60_000;
const MAX = 5;

const safeTarget = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/login") ? s : "/";
};

export async function login(_: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  if (authMode() === "demo") redirect("/");
  if (authMode() !== "on") redirect("/einrichtung");
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "lokal";
  const now = Date.now();
  const recent = (attempts.get(ip) ?? []).filter((t) => now - t < WINDOW);
  if (recent.length >= MAX) return { error: "Zu viele Versuche. Bitte in einer Minute noch einmal." };

  const password = String(form.get("password") ?? "");
  const ok = password.length > 0 && (await verifyPassword(password, passwordHash() ?? ""));
  if (!ok) {
    attempts.set(ip, [...recent, now]);
    await new Promise((r) => setTimeout(r, 400)); // gleichmäßige Antwortzeit
    return { error: "Das Passwort stimmt nicht." };
  }
  attempts.delete(ip);
  (await cookies()).set(SESSION_COOKIE, await createSessionToken(), sessionCookieOptions());
  redirect(safeTarget(form.get("weiter")));
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
