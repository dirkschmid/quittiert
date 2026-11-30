import "server-only";
import { readBackupStatus } from "../backup-status";
import { readBackupSchedule } from "./config";
import { runScheduledBackup } from "./run";
import { isDue } from "./schedule";

/** Wie oft die App nachsieht, ob eine Sicherung fällig ist */
const CHECK_EVERY_MS = 10 * 60 * 1000;
/** Erster Blick kurz nach dem Start: holt Verpasstes nach (Server war aus, App auf Fly.io angehalten) */
const FIRST_CHECK_MS = 60 * 1000;

const g = globalThis as { __quittiertBackupTimer?: ReturnType<typeof setInterval> };

async function tick() {
  try {
    if (isDue(readBackupSchedule(), await readBackupStatus(), new Date())) await runScheduledBackup();
  } catch (e) {
    console.error("Zeitplan der Sicherung:", e);
  }
}

/** Startet den Zeitplan einmal je Serverprozess (instrumentation.ts) */
export function startBackupScheduler() {
  if (g.__quittiertBackupTimer) return;
  setTimeout(tick, FIRST_CHECK_MS).unref();
  g.__quittiertBackupTimer = setInterval(tick, CHECK_EVERY_MS);
  g.__quittiertBackupTimer.unref();
}
