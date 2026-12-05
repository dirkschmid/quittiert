import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Reveal } from "@/components/reveal";
import { Skeleton } from "@/components/ui/skeleton";
import { loadProjectDetail } from "@/features/projects/detail";
import { ProjectDetailView } from "@/features/projects/project-detail";

export const metadata: Metadata = { title: "Projekt" };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const data = await loadProjectDetail(id);
  if (!data) notFound();
  return <ProjectDetailView data={data} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Reveal
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <Content params={params} />
    </Reveal>
  );
}
