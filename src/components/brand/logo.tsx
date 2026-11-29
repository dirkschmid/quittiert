import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/brand";

/**
 * Bildmarke von quittiert: weißer Kassenbon mit Haken auf Indigo. Gleiche Form wie public/logo.svg und die App-Icons;
 * Indigo bleibt in beiden Themes gleich, damit die Marke wiedererkennbar ist.
 */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn("size-8 shrink-0", className)} role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <rect width="512" height="512" rx="116" fill="#4f46e5" />
      <path d="M182 92H330Q360 92 360 122V392L334 412L308 392L282 412L256 392L230 412L204 392L178 412L152 392V122Q152 92 182 92Z" fill="#fff" />
      <path d="M206 252L244 290L310 216" fill="none" stroke="#4f46e5" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Schriftzug „quittiert.“ in Space Grotesk, der Punkt in der Akzentfarbe. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-heading font-semibold tracking-[-0.04em]", className)}>
      {APP_NAME}
      <span className="text-primary">.</span>
    </span>
  );
}
