import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Spinner } from "@/components/ui/spinner";
import { getCompanySettings } from "@/features/settings/queries";
import { TemplateEditor } from "@/features/templates/editor/template-editor";
import { getTemplate } from "@/features/templates/queries";

export const metadata: Metadata = { title: "Layout bearbeiten" };

async function Editor({ params }: { params: PageProps<"/vorlagen/[id]">["params"] }) {
  await connection();
  const { id } = await params;
  const [template, company] = await Promise.all([getTemplate(id), getCompanySettings()]);
  if (!template) notFound();
  // key: nach Duplizieren/Navigation frischen Editor-Zustand erzwingen
  return <TemplateEditor key={template.id} template={template} company={company} />;
}

export default function Page({ params }: PageProps<"/vorlagen/[id]">) {
  return (
    <Reveal
      fallback={
        <div className="flex h-[calc(100svh-3.5rem)] items-center justify-center text-muted-foreground">
          <Spinner className="size-5" />
        </div>
      }
    >
      <Editor params={params} />
    </Reveal>
  );
}
