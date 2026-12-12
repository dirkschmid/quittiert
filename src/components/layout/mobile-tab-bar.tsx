"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, ViewTransition, useState } from "react";
import { Ellipsis, Plus } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { createActions, isNavActive, mobileTabs, moreNavGroups, type NavItem } from "@/config/navigation";
import { badgeSpoken } from "@/features/navigation/badges";
import { cn } from "@/lib/utils";
import { TabBadge } from "./nav-badge";
import { useVisible } from "./work-profile";
import { useNavCounts } from "./nav-counts";



type Props = { footer?: React.ReactNode };

/** usePathname() ist Laufzeitwissen → in Suspense; Fallback ohne aktive Markierung. */
export function MobileTabBar(props: Props) {
  return (
    <Suspense fallback={<TabBarView {...props} pathname="" />}>
      <ActiveTabBar {...props} />
    </Suspense>
  );
}

function ActiveTabBar(props: Props) {
  return <TabBarView {...props} pathname={usePathname()} />;
}

const tabClass =
  "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-lg text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring";

function TabIcon({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span className={cn("relative isolate flex h-8 w-14 items-center justify-center rounded-full", active ? "text-primary" : "text-muted-foreground")}>
      {/* Die Pille ist ein eigenes Element mit festem Namen: beim Wechsel gleitet sie zum neuen Tab (.tab-glide in globals.css) */}
      {active && (
        <ViewTransition name="mobile-tab-pill" share="tab-glide" default="none">
          <span aria-hidden className="absolute inset-0 -z-10 rounded-full bg-primary/10" />
        </ViewTransition>
      )}
      {children}
    </span>
  );
}

function TabBarView({ footer, pathname }: Props & { pathname: string }) {
  const counts = useNavCounts();
  const visible = useVisible();
  // Nur Bereiche der Arbeitsweise (Entscheidung E5)
  const moreGroups = moreNavGroups.map((g) => ({ ...g, items: g.items.filter(visible) })).filter((g) => g.items.length > 0);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = moreGroups.some((g) => g.items.some((i) => isNavActive(pathname, i)));
  // Wartet unter „Mehr“ etwas (Belege zu prüfen, offene Bankumsätze), zeigt der Tab einen Punkt
  const moreWaiting = moreGroups.some((g) => g.items.some((i) => i.badge && counts[i.badge] > 0));
  const [first, second, third] = mobileTabs;

  const tab = ({ item, label }: { item: NavItem; label: string }) => {
    const active = isNavActive(pathname, item);
    const count = item.badge ? counts[item.badge] : 0;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          aria-current={active ? "page" : undefined}
          className={cn(tabClass, active ? "font-semibold text-primary" : "text-muted-foreground")}
        >
          <TabIcon active={active}>
            <item.icon className="size-[22px]" />
            {item.badge && count > 0 && <TabBadge badge={item.badge} count={count} className="absolute -top-1 right-1" />}
          </TabIcon>
          {label}
        </Link>
      </li>
    );
  };

  return (
    <nav
      aria-label="Hauptnavigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-background/85 md:hidden print:hidden"
    >
      <ul className="grid grid-cols-5 items-center px-2 pt-1.5 pb-1.5">
        {tab(first)}
        {tab(second)}
        <li className="flex justify-center">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Neu erstellen"
                className="-mt-6 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <Plus className="size-6" strokeWidth={2.4} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="center" sideOffset={12} className="w-56">
              {createActions.filter(visible).map((action) => (
                <DropdownMenuItem key={action.href} asChild className="min-h-11 text-base">
                  <Link href={action.href}>
                    <action.icon />
                    {action.title}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </li>
        {tab(third)}
        <li>
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            className={cn(tabClass, "w-full", moreActive ? "font-semibold text-primary" : "text-muted-foreground")}
          >
            <TabIcon active={moreActive}>
              <Ellipsis className="size-[22px]" />
              {moreWaiting && <span className="absolute top-1 right-3 size-2 rounded-full bg-status-open" aria-hidden />}
            </TabIcon>
            Mehr
            {moreWaiting && <span className="sr-only"> (es wartet etwas)</span>}
          </button>
        </li>
      </ul>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          // Fokus aufs Blatt statt auf das erste Bedienelement: Sonst springt der Tooltip „Hell / Dunkel“ auf und
          // schluckt das erste Escape
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement | null)?.focus();
          }}
          className="max-h-[85dvh] gap-3 overflow-y-auto rounded-t-2xl px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        >
          <SheetHeader className="px-0">
            <SheetTitle className="font-heading text-lg font-semibold">Mehr</SheetTitle>
            <SheetDescription className="sr-only">Weitere Bereiche der Buchhaltung</SheetDescription>
          </SheetHeader>
          {moreGroups.map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h3 className="mb-2 text-xs font-medium text-muted-foreground">{g.label}</h3>
              <ul className="grid grid-cols-2 gap-2">
                {g.items.map((item) => {
                  const active = isNavActive(pathname, item);
                  const count = item.badge ? counts[item.badge] : 0;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMoreOpen(false)}
                        aria-current={active ? "page" : undefined}
                        title={item.badge && count > 0 ? badgeSpoken(item.badge, count) : undefined}
                        className={cn(
                          "relative flex min-h-14 items-center gap-3 rounded-xl border px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          active ? "border-primary bg-primary/10 text-primary" : "bg-card text-foreground",
                        )}
                      >
                        <item.icon className="size-5 shrink-0 text-muted-foreground" />
                        <span className="flex-1">{item.title}</span>
                        {item.badge && <TabBadge badge={item.badge} count={count} />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {footer}
        </SheetContent>
      </Sheet>
    </nav>
  );
}
