import type { Metadata } from "next";
import { DocumentListPage } from "@/features/documents/pages";

export const metadata: Metadata = { title: "Rechnungen" };

export default function Page() {
  return <DocumentListPage kind="INVOICE" />;
}
