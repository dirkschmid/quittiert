/**
 * Anonyme Nutzungsstatistik, nur in der öffentlichen Demo (`DEMO=1`) und nur mit gesetzter Kennung.
 * Umami (ohne Cookies, ohne Banner): zählt Seitenaufrufe und die Klicks aus dem Hinweisband, nie Inhalte.
 * Normale Installationen laden nie ein fremdes Skript. Zur Laufzeit lesen (nach `connection()`), nie beim Build.
 *
 * DEMO_ANALYTICS_ID  Website-ID (UUID) aus Umami; ohne sie bleibt alles aus
 * DEMO_ANALYTICS_SRC Skript-Adresse (https), Standard Umami Cloud; für eine selbst betriebene Umami-Instanz ändern
 * DEMO_PRIVACY_URL   Datenschutzerklärung (https), auf die das Hinweisband verlinkt; Standard die der quittiert-Website
 */
export const DEFAULT_ANALYTICS_SRC = "https://cloud.umami.is/script.js";
export const DEFAULT_PRIVACY_URL = "https://dirkschmid.github.io/quittiert/datenschutz.html#demo";

export type DemoAnalytics = {
  src: string;
  websiteId: string;
  privacyUrl: string;
};

export function demoAnalytics(env: NodeJS.ProcessEnv = process.env): DemoAnalytics | null {
  if (env.DEMO !== "1") return null;
  const websiteId = env.DEMO_ANALYTICS_ID?.trim() ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(websiteId)) return null;
  try {
    const url = new URL(env.DEMO_ANALYTICS_SRC?.trim() || DEFAULT_ANALYTICS_SRC);
    const privacy = new URL(env.DEMO_PRIVACY_URL?.trim() || DEFAULT_PRIVACY_URL);
    // Ohne erreichbare Datenschutzerklärung keine Statistik
    if (url.protocol !== "https:" || privacy.protocol !== "https:") return null;
    return { src: url.toString(), websiteId, privacyUrl: privacy.toString() };
  } catch {
    return null;
  }
}
