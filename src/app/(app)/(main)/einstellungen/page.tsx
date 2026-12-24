import type { Metadata } from "next";
import { SettingsSectionPage } from "@/features/settings/settings-section";

export const metadata: Metadata = { title: "Einstellungen" };

export default function Page() {
  return <SettingsSectionPage section="unternehmen" />;
}
