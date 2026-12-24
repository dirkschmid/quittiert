import type { Metadata } from "next";
import { NewDocumentPage } from "@/features/documents/pages";

export const metadata: Metadata = { title: "Neue Rechnung" };

export default function Page({ searchParams }: { searchParams: Promise<{ beleg?: string | string[]; kunde?: string | string[] }> }) {
  return <NewDocumentPage kind="INVOICE" searchParams={searchParams} />;
}
