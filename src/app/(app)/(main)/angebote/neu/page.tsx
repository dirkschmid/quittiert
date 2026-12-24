import type { Metadata } from "next";
import { NewDocumentPage } from "@/features/documents/pages";

export const metadata: Metadata = { title: "Neues Angebot" };

export default function Page({ searchParams }: { searchParams: Promise<{ kunde?: string | string[] }> }) {
  return <NewDocumentPage kind="QUOTE" searchParams={searchParams} />;
}
