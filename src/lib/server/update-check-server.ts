import "server-only";
import { SOURCE_URL } from "@/lib/brand";
import { compareVersions, githubRepo } from "@/lib/update-check";
import { APP_VERSION } from "@/lib/version";

export type AvailableUpdate = { version: string; url: string };

const DAY_MS = 24 * 60 * 60 * 1000;
let cache: { at: number; latest: AvailableUpdate | null } | null = null;

/** Neuestes Release laut GitHub, einmal am Tag abgefragt. Fehler (offline, privates Repo) ergeben null. */
async function latestRelease(now: number): Promise<AvailableUpdate | null> {
  if (cache && now - cache.at < DAY_MS) return cache.latest;
  const repo = githubRepo(SOURCE_URL);
  let latest: AvailableUpdate | null = null;
  if (repo) {
    try {
      const res = await fetch(`https://api.github.com/repos/${repo.owner}/${repo.repo}/releases/latest`, {
        headers: { Accept: "application/vnd.github+json", "User-Agent": "quittiert-update-check" },
        signal: AbortSignal.timeout(4000),
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as { tag_name?: string; html_url?: string };
        if (json.tag_name && json.html_url) latest = { version: json.tag_name.replace(/^v/, ""), url: json.html_url };
      }
    } catch {
      // offline oder GitHub nicht erreichbar: still, morgen wieder
    }
  }
  cache = { at: now, latest };
  return latest;
}

/** Neuere Version als die laufende, sonst null. Aus in der Entwicklung und mit UPDATE_CHECK=off. */
export async function availableUpdate(env: NodeJS.ProcessEnv = process.env, now = Date.now()): Promise<AvailableUpdate | null> {
  if (env.UPDATE_CHECK === "off" || env.NODE_ENV !== "production" || env.DEMO === "1") return null;
  const latest = await latestRelease(now);
  return latest && compareVersions(latest.version, APP_VERSION) > 0 ? latest : null;
}
