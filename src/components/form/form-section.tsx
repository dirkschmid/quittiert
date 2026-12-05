import { Card, CardContent } from "@/components/ui/card";

/** Zweispaltiger Einstellungsblock im Stripe-Stil: Beschreibung links, Felder rechts. */
export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
      <div>
        <h2 className="font-heading text-[0.9375rem] font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      <Card className="py-0 shadow-none">
        <CardContent className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-6">{children}</CardContent>
      </Card>
    </section>
  );
}
