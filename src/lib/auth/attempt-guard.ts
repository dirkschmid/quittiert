import "server-only";
import { recordAccess, type AccessKind } from "./access-log";
import { createBrake } from "./brake";
import { clientIp } from "./request-origin";

/**
 * Eine Tür mit Passwort oder Code: bremst Durchprobieren und schreibt jeden Versuch ins Anmeldeprotokoll, auch die,
 * die die Bremse abweist. Je Tür eine eigene Bremse (Anmeldung und Einrichtung zählen getrennt).
 */
export function createAttemptGuard(kind: AccessKind) {
  const brake = createBrake();
  return {
    /** true, wenn die Bremse den Versuch abweist; das Passwort wird dann gar nicht geprüft */
    async refuse(headers: Pick<Headers, "get">): Promise<boolean> {
      if (!brake.blocked(clientIp(headers))) return false;
      await recordAccess(kind, { success: false, blocked: true }, headers);
      return true;
    },
    async failed(headers: Pick<Headers, "get">) {
      brake.fail(clientIp(headers));
      await recordAccess(kind, { success: false }, headers);
    },
    async succeeded(headers: Pick<Headers, "get">) {
      brake.reset(clientIp(headers));
      await recordAccess(kind, { success: true }, headers);
    },
  };
}
