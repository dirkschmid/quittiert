import type { Metadata } from "next";
import { DocumentListPage } from "@/features/documents/pages";

export const metadata: Metadata = { title: "Angebote" };

export default function Page() {
  return <DocumentListPage kind="QUOTE" />;
}
