import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Pfeil zurück zur Liste, auf jeder Detail- und Editorseite links neben dem Titel. Am Handy 44 px groß und mit Rand,
 * damit er als Knopf zu erkennen ist (DESIGN_PRINCIPLES §7a). `onLeave`: offene Änderungen, erst nachfragen.
 */
export function BackButton({ href, label, onLeave, className }: { href: string; label: string; onLeave?: () => void; className?: string }) {
  const look = cn("shrink-0 max-md:size-11 max-md:border-border max-md:bg-card max-md:[&_svg]:size-5!", className);
  if (onLeave)
    return (
      <Button type="button" variant="ghost" size="icon" className={look} aria-label={label} onClick={onLeave}>
        <ArrowLeft />
      </Button>
    );
  return (
    <Button variant="ghost" size="icon" className={look} asChild>
      <Link href={href} aria-label={label}>
        <ArrowLeft />
      </Link>
    </Button>
  );
}
