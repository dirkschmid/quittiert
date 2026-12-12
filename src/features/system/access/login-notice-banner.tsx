import { cookies } from "next/headers";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { connection } from "next/server";
import { formatCount, formatDateTimeShort } from "@/lib/format";
import { LOGIN_NOTICE_COOKIE, parseLoginNotice } from "@/lib/auth/login-notice";
import { DismissLoginNotice } from "./dismiss-login-notice";

/**
 * Nach der Anmeldung: Gab es seit der letzten Anmeldung Fehlversuche, steht das hier, bis du den Hinweis schließt
 * (höchstens einen Tag). In <Suspense> verwenden.
 */
export async function LoginNoticeBanner() {
  await connection();
  const notice = parseLoginNotice((await cookies()).get(LOGIN_NOTICE_COOKIE)?.value);
  if (!notice) return null;
  return (
    // Amber wie „zu prüfen“: etwas zum Ansehen, kein Fehler der App; mit Symbol, nie nur über die Farbe (DESIGN_PRINCIPLES §5)
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b bg-status-open-bg px-4 py-2 text-sm text-status-open md:px-6">
      <ShieldAlert className="size-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1">
        <strong className="font-semibold">
          {formatCount(notice.failures, "Fehlversuch", "Fehlversuche")} seit deiner letzten Anmeldung
        </strong>{" "}
        am {formatDateTimeShort(notice.since)} Uhr, von {formatCount(notice.addresses, "Adresse", "Adressen")}.{" "}
        <Link href="/einstellungen/system#anmeldungen" className="font-medium whitespace-nowrap underline underline-offset-2">
          Anmeldungen ansehen
        </Link>
      </p>
      <DismissLoginNotice />
    </div>
  );
}
