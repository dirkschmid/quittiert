/**
 * Hinweis nach der Anmeldung („Seit deiner letzten Anmeldung gab es 7 Fehlversuche“). Die Anmeldung legt ihn als
 * kurzlebiges Cookie ab, das Hinweisband liest es und löscht es beim Schließen. Ohne Server-only, damit beide Seiten
 * dieselbe Form benutzen.
 */
export const LOGIN_NOTICE_COOKIE = "mb_login_notice";
export const LOGIN_NOTICE_MAX_AGE = 24 * 60 * 60;

export type LoginNoticeValue = { failures: number; addresses: number; since: string };

export const encodeLoginNotice = (v: LoginNoticeValue) => `${v.failures}.${v.addresses}.${v.since}`;

export function parseLoginNotice(raw: string | null | undefined): LoginNoticeValue | null {
  const m = /^(\d{1,6})\.(\d{1,6})\.(\d{4}-\d{2}-\d{2}T[\d:.]+Z)$/.exec(raw ?? "");
  if (!m) return null;
  const failures = Number(m[1]);
  const addresses = Number(m[2]);
  if (!failures || !addresses || Number.isNaN(Date.parse(m[3]))) return null;
  return { failures, addresses, since: m[3] };
}
