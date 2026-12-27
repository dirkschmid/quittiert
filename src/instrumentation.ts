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
  // Zurückspielen unterbrochen? Erst den vorherigen Stand herstellen, dann hochgeladene und entpackte Reste wegräumen
  const { discardRestore, recoverInterruptedRestore } = await import("@/features/system/restore/restore");
  recoverInterruptedRestore();
  await discardRestore().catch((e) => console.error("Zurückspielen: Reste nicht weggeräumt", e));
  // Sicherung nach Zeitplan (Einstellungen › System): schaut regelmäßig, ob eine fällig ist, und holt Verpasstes nach
  const { startBackupScheduler } = await import("@/features/system/scheduled-backup/scheduler");
  startBackupScheduler();
  // Neue Installation ohne Passwort: Einrichtungs-Code ins Protokoll, damit nur, wer den Server sieht, sie einrichtet
  const { passwordHash } = await import("@/lib/auth/session");
  if (!passwordHash()) {
    const { configuredSetupCode, formatSetupCode, MIN_SETUP_CODE_LENGTH, setupCode } = await import("@/lib/auth/local-auth");
    if (configuredSetupCode()) {
      // Selbst gewählt: nicht ins Protokoll schreiben, wer ihn eingetragen hat, kennt ihn
      console.log("\n  quittiert ist noch nicht eingerichtet.\n  Öffne die App im Browser und gib als Einrichtungs-Code den Wert von SETUP_CODE ein.\n");
    } else {
      if (process.env.SETUP_CODE?.trim()) console.warn(`  SETUP_CODE ist zu kurz (mindestens ${MIN_SETUP_CODE_LENGTH} Buchstaben oder Ziffern) und wird nicht verwendet.`);
      const code = formatSetupCode(setupCode());
      console.log(`\n  quittiert ist noch nicht eingerichtet.\n  Öffne die App im Browser und gib diesen Einrichtungs-Code ein:  ${code}\n`);
    }
  }
}
