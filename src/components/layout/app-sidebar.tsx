"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { APP_COMMIT, APP_VERSION } from "@/lib/version";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { APP_NAME, LICENSE_NAME, SOURCE_URL } from "@/lib/brand";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { isNavActive, navGroups, type NavItem } from "@/config/navigation";
import { badgeSpoken, type NavCounts } from "@/features/navigation/badges";
import { NavBadge } from "./nav-badge";
import { useVisible } from "./work-profile";
import { useNavCounts } from "./nav-counts";



type NavGroupProps = { label: string; items: NavItem[]; counts: NavCounts };

/** usePathname() ist Laufzeitwissen → in Suspense; Fallback ohne aktive Markierung. */
function NavGroup(props: NavGroupProps) {
  return (
    <Suspense fallback={<NavGroupView {...props} pathname="" />}>
      <ActiveNavGroup {...props} />
    </Suspense>
  );
}

function ActiveNavGroup(props: NavGroupProps) {
  return <NavGroupView {...props} pathname={usePathname()} />;
}

/** Handy: Nach dem Tippen auf einen Menüpunkt schließt der Drawer, damit die neue Seite sichtbar ist */
function useCloseOnNavigate() {
  const { isMobile, setOpenMobile } = useSidebar();
  return () => {
    if (isMobile) setOpenMobile(false);
  };
}

function NavGroupView({ label, items, counts, pathname }: NavGroupProps & { pathname: string }) {
  const close = useCloseOnNavigate();
  return (
    // Eingeklappt: Titel ganz weglassen (sonst überdeckt der unsichtbare Titel das Icon darüber und fängt Klicks ab),
    // stattdessen trennt eine feine Linie die Gruppen
    <SidebarGroup className="group-data-[collapsible=icon]:not-first:mt-1 group-data-[collapsible=icon]:not-first:border-t">
      <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden">{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const count = item.badge ? counts[item.badge] : 0;
            return (
              <SidebarMenuItem key={item.href}>
                {/* Eingeklappt nennt der Tooltip auch den Zähler, die Icon-Ecke zeigt nur die dringenden */}
                <SidebarMenuButton
                  asChild
                  isActive={isNavActive(pathname, item)}
                  tooltip={item.badge && count > 0 ? `${item.title} · ${badgeSpoken(item.badge, count)}` : item.title}
                  // Eingeklappt sitzt der Zähler auf der Ecke des runden Knopfs; ohne overflow-visible schnitt der Knopf ihn ab
                  className="relative group-data-[collapsible=icon]:overflow-visible"
                >
                  <Link href={item.href} onClick={close}>
                    <item.icon />
                    {/* Eingeklappt nur für Screenreader, sonst ragte der Text über den Knopf hinaus */}
                    <span className="flex-1 group-data-[collapsible=icon]:sr-only">{item.title}</span>
                    {item.badge && <NavBadge badge={item.badge} count={count} />}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar({ brand, footer, logout, update }: { brand: React.ReactNode; footer: React.ReactNode; logout?: React.ReactNode; update?: React.ReactNode }) {
  const visible = useVisible();
  const close = useCloseOnNavigate();
  const counts = useNavCounts();
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/" onClick={close}>
                {/* size-8!: SidebarMenuButton setzt alle SVGs darin auf Icon-Größe */}
                <LogoMark title={APP_NAME} className="size-8!" />
                <div className="grid flex-1 text-left leading-tight">
                  {brand}
                  <Wordmark className="truncate text-xs text-muted-foreground" />
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent role="navigation" aria-label="Hauptmenü">
        {/* Nur Bereiche der Arbeitsweise (Entscheidung E5); leere Gruppen fallen weg */}
        {navGroups
          .map((g) => ({ ...g, items: g.items.filter(visible) }))
          .filter((g) => g.items.length > 0)
          .map((g) => (
            <NavGroup key={g.label} label={g.label} items={g.items} counts={counts} />
          ))}
      </SidebarContent>
      <SidebarFooter>
        <div className="rounded-lg border bg-background px-3 py-2.5 text-xs group-data-[collapsible=icon]:hidden">{footer}</div>
        {logout}
        {update}
        <div className="flex items-center gap-1.5 px-2 text-[11px] text-muted-foreground group-data-[collapsible=icon]:hidden">
          <Link href="/einstellungen/system" onClick={close} className="num hover:text-foreground" title={APP_COMMIT ? `Build ${APP_COMMIT}` : undefined}>
            Version {APP_VERSION}
          </Link>
          <span aria-hidden>·</span>
          <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="hover:text-foreground" title={`Quellcode unter ${LICENSE_NAME}`}>
            Quellcode
          </a>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
