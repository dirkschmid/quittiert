import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { GUIDES, guideBySlug, guideImage } from "@/features/guides/guides";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = guideBySlug((await params).slug);
  return { title: guide ? `So geht’s: ${guide.title}` : "So geht’s" };
}

/** Eine Anleitung: Schritte untereinander, je ein Satz und das Bild aus der App (npm run anleitungen). */
export default async function Page({ params }: Props) {
  const guide = guideBySlug((await params).slug);
  if (!guide) notFound();
  return (
    <>
      <PageHeader back={{ href: "/hilfe/so-gehts", label: "Zurück zu den Anleitungen" }} title={guide.title} description={guide.summary} crumb={guide.title} />
      <div className="max-w-3xl space-y-10">
        <ol className="space-y-10">
          {guide.steps.map((step, i) => (
            <li key={step.title} className="space-y-3">
              <div className="flex gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground" aria-hidden>
                  {i + 1}
                </span>
                <div className="min-w-0 space-y-1 pt-0.5">
                  <h2 className="font-medium">
                    <span className="sr-only">Schritt {i + 1}: </span>
                    {step.title}
                  </h2>
                  <p className="text-sm text-muted-foreground">{step.text}</p>
                </div>
              </div>
              {/* Antippen öffnet das Bild in voller Größe, auf dem Handy zum Vergrößern */}
              <a href={guideImage(guide.slug, i)} target="_blank" rel="noopener" className="block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Image src={guideImage(guide.slug, i)} alt={`Bildschirmfoto: ${step.title} (öffnet in voller Größe)`} width={1280} height={800} unoptimized preload={i === 0} className="h-auto w-full rounded-lg border shadow-sm" />
              </a>
            </li>
          ))}
        </ol>
        <Link href="/hilfe/so-gehts" className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-2 hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Alle Anleitungen
        </Link>
      </div>
    </>
  );
}
