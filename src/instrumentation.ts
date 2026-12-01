/** Läuft einmal beim Start des Next.js-Servers, bevor Anfragen angenommen werden. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { ensureStorage } = await import("@/lib/server/ensure-storage");
  ensureStorage();
  // Öffentliche Demo: Beispieldaten frisch anlegen, nächtlich zurücksetzen; keine Sicherung, kein Einrichtungs-Code
  const { isDemo } = await import("@/lib/demo");
  if (isDemo()) {
    const { startDemo } = await import("@/lib/server/demo-reset");
    await startDemo();
    return;
  }
  // Sicherung nach Zeitplan (Einstellungen › System): schaut regelmäßig, ob eine fällig ist, und holt Verpasstes nach
  const { startBackupScheduler } = await import("@/features/system/scheduled-backup/scheduler");
  startBackupScheduler();
  // Neue Installation ohne Passwort: Einrichtungs-Code ins Protokoll, damit nur, wer den Server sieht, sie einrichtet
  const { passwordHash } = await import("@/lib/auth/session");
  if (!passwordHash()) {
    const { formatSetupCode, setupCode } = await import("@/lib/auth/local-auth");
    const code = formatSetupCode(setupCode());
    console.log(`\n  quittiert ist noch nicht eingerichtet.\n  Öffne die App im Browser und gib diesen Einrichtungs-Code ein:  ${code}\n`);
  }
}
