/**
 * Bremse gegen Durchprobieren, im Speicher des Servers (quittiert hat einen Benutzer und läuft als ein Prozess).
 * Zwei Grenzen: je Adresse (5 Fehlversuche pro Minute) und für alle Adressen zusammen (20 in 10 Minuten), damit auch
 * ein Angriff von vielen Adressen gebremst wird. Nach einem Neustart beginnt die Zählung von vorn.
 */
export type Brake = {
  /** true, wenn gerade nichts mehr probiert werden darf */
  blocked(ip: string, now?: number): boolean;
  fail(ip: string, now?: number): void;
  /** Nach Erfolg: Fehlversuche dieser Adresse vergessen (die gemeinsame Grenze läuft von selbst aus) */
  reset(ip: string): void;
};

export const PER_IP = { max: 5, windowMs: 60_000 };
export const TOTAL = { max: 20, windowMs: 10 * 60_000 };

export function createBrake(perIp = PER_IP, total = TOTAL): Brake {
  const byIp = new Map<string, number[]>();
  let all: number[] = [];
  const recent = (list: number[], windowMs: number, now: number) => list.filter((t) => now - t < windowMs);
  return {
    blocked(ip, now = Date.now()) {
      all = recent(all, total.windowMs, now);
      const mine = recent(byIp.get(ip) ?? [], perIp.windowMs, now);
      if (mine.length) byIp.set(ip, mine);
      else byIp.delete(ip);
      return mine.length >= perIp.max || all.length >= total.max;
    },
    fail(ip, now = Date.now()) {
      byIp.set(ip, [...recent(byIp.get(ip) ?? [], perIp.windowMs, now), now]);
      all = [...recent(all, total.windowMs, now), now];
    },
    reset(ip) {
      byIp.delete(ip);
    },
  };
}
