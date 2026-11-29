import type { Metadata } from "next";
import { DocumentDetailPage } from "@/features/documents/pages";

export const metadata: Metadata = { title: "Angebote" };

export default function Page({ params }: PageProps<"/angebote/[id]">) {
  return <DocumentDetailPage kind="QUOTE" params={params} />;
}
