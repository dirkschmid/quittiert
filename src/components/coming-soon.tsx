import { Construction } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function ComingSoon({ phase, features }: { phase: string; features: string[] }) {
  return (
    <Card className="border-dashed shadow-none">
      <CardContent className="flex flex-col items-center px-6 py-16 text-center">
        <div className="mb-4 flex size-10 items-center justify-center rounded-lg border bg-background">
          <Construction className="size-5 text-muted-foreground" />
        </div>
        <p className="text-sm font-medium">In Vorbereitung · {phase}</p>
        <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
          {features.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
