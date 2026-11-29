import type { Metadata } from "next";
import { NewDocumentPage } from "@/features/documents/pages";

export const metadata: Metadata = { title: "Neue Rechnung" };

export default function Page() {
  return <NewDocumentPage kind="INVOICE" />;
}
