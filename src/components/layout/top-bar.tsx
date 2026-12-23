import Link from "next/link";
import { Suspense } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { AppBreadcrumbs } from "./app-breadcrumbs";
import { CommandSearch } from "./command-search";
import { CreateMenu } from "./create-menu";
import { ShortcutsDialog } from "./shortcuts-dialog";
import { ThemeToggle } from "./theme-toggle";

export function TopBar({ timer }: { timer?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      {/* Handy: Navigation liegt in der unteren Tab-Leiste, oben bleibt nur die Marke */}
      <Link href="/" aria-label="Zum Dashboard" className="tap-target flex rounded-lg md:hidden">
        <LogoMark />
      </Link>
      <SidebarTrigger className="-ml-1 size-8 max-md:hidden" />
      <Separator orientation="vertical" className="data-[orientation=vertical]:h-4 max-sm:hidden" />
      {/* Auf schmalen Displays genügt die Seitenüberschrift – Breadcrumbs würden die Leiste sprengen */}
      <div className="hidden min-w-0 overflow-hidden sm:block">
        <Suspense fallback={<div className="h-5 w-24" />}>
          <AppBreadcrumbs />
        </Suspense>
      </div>
      <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
        {timer}
        <CommandSearch />
        {/* Handy: Hell/Dunkel liegt im Menü „Mehr“, oben zählt jeder Platz */}
        <div className="max-md:hidden">
          <ThemeToggle />
        </div>
        <div className="max-md:hidden">
          <CreateMenu />
        </div>
      </div>
      <ShortcutsDialog />
    </header>
  );
}
