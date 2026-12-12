"use client";

import { useRouter } from "next/navigation";
import { LOGIN_NOTICE_COOKIE } from "@/lib/auth/login-notice";

/** Schließt den Hinweis zu Fehlversuchen: Cookie löschen, Seite neu rendern. */
export function DismissLoginNotice() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="tap-target ml-auto font-medium underline underline-offset-2"
      onClick={() => {
        document.cookie = `${LOGIN_NOTICE_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
        router.refresh();
      }}
    >
      Verstanden
    </button>
  );
}
