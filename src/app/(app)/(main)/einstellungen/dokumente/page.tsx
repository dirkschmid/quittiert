import type { Metadata } from "next";
import { SettingsSectionPage } from "@/features/settings/settings-section";

export const metadata: Metadata = { title: "Dokumente & Nummern" };

export default function Page() {
  return <SettingsSectionPage section="dokumente" />;
}
