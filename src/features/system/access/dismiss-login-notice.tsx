"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LOGIN_NOTICE_COOKIE } from "@/lib/auth/login-notice";

/** Schließt den Hinweis zu Fehlversuchen: Cookie löschen, Seite neu rendern. */
export function DismissLoginNotice() {
  const router = useRouter();
  return (
    // Schließen ist eine leise Aktion: ghost (DESIGN_PRINCIPLES §1)
    <Button
      variant="ghost"
      size="sm"
      onClick={() => {
        document.cookie = `${LOGIN_NOTICE_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
        router.refresh();
      }}
    >
      Verstanden
    </Button>
  );
}
