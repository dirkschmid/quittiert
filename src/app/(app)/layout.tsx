import { Suspense } from "react";
import Link from "next/link";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { NavCountsProvider } from "@/components/layout/nav-counts";
import { NavCountsSlot, WorkProfileSlot } from "@/components/layout/nav-slots";
import { WorkProfileProvider } from "@/components/layout/work-profile";
import { APP_VERSION } from "@/lib/version";
import { CompanyBrand, CompanyBrandFallback, TaxProfile } from "@/components/layout/company-brand";
import { TopBar } from "@/components/layout/top-bar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LogoutSlot } from "@/components/layout/logout-slot";
import { DemoBanner } from "@/components/layout/demo-banner";
import { SetupGate } from "@/features/setup/setup-gate";
import { SampleDataBanner } from "@/features/sample-data/sample-data-banner";
import { LoginNoticeBanner } from "@/features/system/access/login-notice-banner";
import { UpdateSlot } from "@/components/layout/update-slot";
import { TimerSlot } from "@/features/time/timer-slot";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { HelpProvider } from "@/components/help/help-provider";
import { UnsavedGuard } from "@/components/unsaved-changes";
import { ScrollToTop } from "@/components/layout/scroll-to-top";
import { StandaloneFileLinks } from "@/components/layout/standalone-file-links";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const slots = {
    logout: (
      <Suspense fallback={null}>
        <LogoutSlot />
      </Suspense>
    ),
    brand: (
      <Suspense fallback={<CompanyBrandFallback />}>
        <CompanyBrand />
      </Suspense>
    ),
    footer: (
      <Suspense fallback={<span className="block h-8" />}>
        <TaxProfile />
      </Suspense>
    ),
    update: (
      <Suspense fallback={null}>
        <UpdateSlot />
      </Suspense>
    ),
  };
  return (
    <SidebarProvider>
      <HelpProvider>
      <NavCountsProvider>
      <WorkProfileProvider>
        {/* Tastatur: am Menü und an der Kopfzeile vorbei direkt zum Inhalt; sichtbar erst mit Fokus (WCAG 2.4.1) */}
        <a href="#inhalt" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground">
          Zum Inhalt springen
        </a>
        <AppSidebar {...slots} />
        {/* Vom Homescreen: PDFs und andere Dateien in eigenem Fenster, sonst gibt es keinen Weg zurück */}
        <StandaloneFileLinks />
        <UnsavedGuard />
        <Suspense fallback={null}>
          <ScrollToTop />
        </Suspense>
        {/* Zähler am Menü aus der Datenbank; bis sie da sind, erscheinen keine Pillen */}
        <Suspense fallback={null}>
          <NavCountsSlot />
        </Suspense>
        <Suspense fallback={null}>
          <WorkProfileSlot />
        </Suspense>
        {/* Handy: Platz für die untere Tab-Leiste */}
        <SidebarInset className="min-w-0 bg-background max-md:pb-[calc(4.75rem+env(safe-area-inset-bottom))]">
          {/* Neue Installation: zuerst der Einrichtungsassistent */}
          <Suspense fallback={null}>
            <SetupGate />
          </Suspense>
          <Suspense fallback={null}>
            <DemoBanner />
          </Suspense>
          <Suspense fallback={null}>
            <SampleDataBanner />
          </Suspense>
          <Suspense fallback={null}>
            <LoginNoticeBanner />
          </Suspense>
          <TopBar
            timer={
              <Suspense fallback={<div className="h-8 w-32 rounded-lg border bg-card max-md:w-8 max-md:border-0" />}>
                <TimerSlot />
              </Suspense>
            }
          />
          <div id="inhalt" tabIndex={-1} className="scroll-mt-14 outline-none" />
          {children}
        </SidebarInset>
        <MobileTabBar
          footer={
            <div className="flex items-center justify-between gap-3 border-t pt-3">
              <div className="min-w-0 flex-1">{slots.logout}</div>
              <ThemeToggle />
              <Link href="/einstellungen/system" className="num shrink-0 text-xs text-muted-foreground">
                Version {APP_VERSION}
              </Link>
            </div>
          }
        />
      </WorkProfileProvider>
      </NavCountsProvider>
      </HelpProvider>
    </SidebarProvider>
  );
}
