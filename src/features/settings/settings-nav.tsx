"use client";

import { SectionNav } from "@/components/section-nav";

const ITEMS = [
  { href: "/einstellungen", label: "Unternehmen" },
  { href: "/vorlagen", label: "Vorlagen" },
  { href: "/einstellungen/leistungen", label: "Leistungskatalog" },
  { href: "/einstellungen/textbausteine", label: "Textbausteine" },
  { href: "/einstellungen/kalender", label: "Kalender" },
  { href: "/einstellungen/bankprofile", label: "Bankprofile" },
  { href: "/einstellungen/ki-assistenten", label: "KI-Assistenten" },
  { href: "/einstellungen/system", label: "Datensicherung & System" },
];

export function SettingsNav() {
  return <SectionNav items={ITEMS} label="Bereiche der Einstellungen" />;
}
