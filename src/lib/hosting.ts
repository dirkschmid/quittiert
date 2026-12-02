/** Wo die App läuft, soweit es für Hinweise zählt (Einrichtungs-Code finden, aktualisieren). Render setzt `RENDER=true`. */
export type Hosting = "render" | null;

export function hosting(env: NodeJS.ProcessEnv = process.env): Hosting {
  return env.RENDER === "true" ? "render" : null;
}
