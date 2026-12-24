import { connection } from "next/server";
import { LogOut } from "lucide-react";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { authMode } from "@/lib/auth/session";
import { logout } from "@/features/auth-actions";

/** „Abmelden“ nur, wenn die Anmeldung aktiv ist – zur Laufzeit geprüft, nicht beim Build. In <Suspense> verwenden. */
export async function LogoutSlot() {
  await connection();
  if (authMode() !== "on") return null;
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <form action={logout} data-leaves="">
          <SidebarMenuButton type="submit" size="sm" tooltip="Abmelden" className="text-muted-foreground">
            <LogOut />
            <span>Abmelden</span>
          </SidebarMenuButton>
        </form>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
