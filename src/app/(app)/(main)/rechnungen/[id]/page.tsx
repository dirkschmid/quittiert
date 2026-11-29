import type { Metadata } from "next";
import { DocumentDetailPage } from "@/features/documents/pages";

export const metadata: Metadata = { title: "Rechnungen" };

export default function Page({ params }: PageProps<"/rechnungen/[id]">) {
  return <DocumentDetailPage kind="INVOICE" params={params} />;
}
