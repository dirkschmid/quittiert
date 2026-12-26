import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { ReceiptUploader } from "@/features/receipts/receipt-uploader";

export const metadata: Metadata = { title: "Beleg hochladen" };

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Belege hochladen"
        back={{ href: "/belege", label: "Zurück zu den Belegen" }}
        description="Der Beleg wird automatisch ausgelesen, du schaust kurz drüber und verbuchst ihn."
      />
      <ReceiptUploader />
    </div>
  );
}
