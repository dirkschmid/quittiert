/** Wo die App läuft, soweit es für Hinweise zählt (Einrichtungs-Code finden, aktualisieren). Sliplane setzt `SLIPLANE_SERVICE_ID`. */
export type Hosting = "sliplane" | null;

export function hosting(env: NodeJS.ProcessEnv = process.env): Hosting {
  return env.SLIPLANE_SERVICE_ID ? "sliplane" : null;
}
