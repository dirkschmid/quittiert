import Link from "next/link";
import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { guideBySlug } from "./guides";

/**
 * Kleiner Verweis auf eine Anleitung „So geht’s“ an der Stelle, wo man sie braucht (DESIGN_PRINCIPLES §6a: kurzer Text
 * in der Oberfläche, der Rest einen Klick entfernt). Unbekannte Anleitung: nichts.
 */
export function GuideLink({ slug, className }: { slug: string; className?: string }) {
  const guide = guideBySlug(slug);
  if (!guide) return null;
  return (
    <Link href={`/hilfe/so-gehts/${slug}`} className={cn("tap-target inline-block text-xs text-muted-foreground underline decoration-muted-foreground/50 underline-offset-2 hover:text-foreground", className)}>
      <BookOpen className="mr-1.5 inline size-3.5 align-[-0.15em]" aria-hidden />
      So geht’s: {guide.title}
    </Link>
  );
}
