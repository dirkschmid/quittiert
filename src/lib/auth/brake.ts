/**
 * Bremse gegen Durchprobieren, im Speicher des Servers (quittiert hat einen Benutzer und läuft als ein Prozess).
 * Zwei Grenzen: je Adresse und für alle Adressen zusammen, damit auch ein Angriff von vielen Adressen gebremst wird.
 * Die gemeinsame Grenze kann kurz auch den Inhaber aussperren, höchstens für ihr Zeitfenster; das ist gewollt.
 * Nach einem Neustart beginnt die Zählung von vorn.
 */
export type Limit = { max: number; windowMs: number };
export const PER_ADDRESS: Limit = { max: 5, windowMs: 60_000 };
export const ALL_ADDRESSES: Limit = { max: 20, windowMs: 10 * 60_000 };

export type Brake = {
  /** true, wenn gerade nichts mehr probiert werden darf */
  blocked(ip: string, now?: number): boolean;
  fail(ip: string, now?: number): void;
  /** Nach Erfolg: Fehlversuche dieser Adresse vergessen (die gemeinsame Grenze läuft von selbst aus) */
  reset(ip: string): void;
};

export function createBrake(): Brake {
  const byAddress = new Map<string, number[]>();
  let all: number[] = [];
  const within = (times: number[], limit: Limit, now: number) => times.filter((t) => now - t < limit.windowMs);
  return {
    blocked(ip, now = Date.now()) {
      all = within(all, ALL_ADDRESSES, now);
      const mine = within(byAddress.get(ip) ?? [], PER_ADDRESS, now);
      if (mine.length) byAddress.set(ip, mine);
      else byAddress.delete(ip);
      return mine.length >= PER_ADDRESS.max || all.length >= ALL_ADDRESSES.max;
    },
    fail(ip, now = Date.now()) {
      byAddress.set(ip, [...within(byAddress.get(ip) ?? [], PER_ADDRESS, now), now]);
      all = [...within(all, ALL_ADDRESSES, now), now];
    },
    reset(ip) {
      byAddress.delete(ip);
    },
  };
}
