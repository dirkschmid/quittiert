import { cookies } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { formatDateTimeShort } from "@/lib/format";
import { LOGIN_NOTICE_COOKIE, parseLoginNotice } from "@/lib/auth/login-notice";
import { DismissLoginNotice } from "./dismiss-login-notice";

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * Nach der Anmeldung: Gab es seit der letzten Anmeldung Fehlversuche, steht das hier, bis du den Hinweis schließt
 * (höchstens einen Tag). In <Suspense> verwenden.
 */
export async function LoginNoticeBanner() {
  await connection();
  const notice = parseLoginNotice((await cookies()).get(LOGIN_NOTICE_COOKIE)?.value);
  if (!notice) return null;
  return (
    <div role="status" className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b bg-status-overdue-bg px-4 py-2 text-sm text-status-overdue md:px-6">
      <p>
        <strong className="font-semibold">
          {n(notice.failures, "Fehlversuch", "Fehlversuche")} seit deiner letzten Anmeldung
        </strong>{" "}
        am {formatDateTimeShort(notice.since)} Uhr, von {n(notice.addresses, "Adresse", "Adressen")}.{" "}
        <Link href="/einstellungen/system#anmeldungen" className="font-medium whitespace-nowrap underline underline-offset-2">
          Anmeldungen ansehen
        </Link>
      </p>
      <DismissLoginNotice />
    </div>
  );
}
