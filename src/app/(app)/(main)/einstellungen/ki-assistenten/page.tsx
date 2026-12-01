import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { headers } from "next/headers";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AiAccessManager } from "@/features/ai-access/ai-access-manager";
import { listAiAccesses } from "@/features/ai-access/keys";
import { isDemo } from "@/lib/demo";

export const metadata: Metadata = { title: "KI-Assistenten" };

async function AiAccessContent() {
  await connection();
  const h = await headers();
  const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() || (process.env.NODE_ENV === "production" ? "https" : "http");
  const mcpUrl = `${proto}://${h.get("x-forwarded-host") || h.get("host")}/api/mcp`;
  const accesses = (await listAiAccesses()).map((a) => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
    lastUsedAt: a.lastUsedAt?.toISOString() ?? null,
    revokedAt: a.revokedAt?.toISOString() ?? null,
  }));

  return (
    <div className="space-y-6">
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>KI-Assistenten anbinden</CardTitle>
          <CardDescription>
            Claude oder ein anderer Assistent mit MCP arbeitet direkt mit deiner Buchhaltung: „Mach ein Angebot für Nordlicht über zwei Workshoptage“, am Ende steht ein Link zum fertigen Entwurf.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isDemo() ? (
            <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">In der Demo abgeschaltet. In deiner eigenen Installation legst du hier einen Zugang an und verbindest Claude oder einen anderen Assistenten mit deiner Buchhaltung.</p>
          ) : (
            <AiAccessManager accesses={accesses} mcpUrl={mcpUrl} />
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>Was der Assistent darf</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <span className="font-medium">Lesen:</span> Kunden, Leistungskatalog, Textbausteine, Angebote mit ihren Abschnitten, offene und überfällige Rechnungen, Umsatz, Gewinn, Steuer-Rücklage und Kontingente.
            </li>
            <li>
              <span className="font-medium">Prüfen:</span> ein Angebot oder eine Rechnung im YAML-Format wie in der Vorschau des Import-Dialogs. Das Format holt sich der Assistent selbst aus der App.
            </li>
            <li>
              <span className="font-medium">Entwürfe anlegen:</span> Angebote und Rechnungen, bei Bedarf mit neuem Kunden. Am Entwurf steht, welcher Zugang ihn angelegt hat.
            </li>
          </ul>
          <p className="text-muted-foreground">
            Festschreiben und Versenden bleiben bei dir in der App. Eine festgeschriebene Rechnung lässt sich nur per Storno zurücknehmen; das soll nicht aus einem Missverständnis im Chat entstehen.
          </p>
          <p className="text-muted-foreground">
            claude.ai und die Claude-App verbinden sich über die Server von Anthropic. Das klappt nur, wenn die App aus dem Internet erreichbar ist. Claude Code auf deinem Rechner erreicht auch eine App, die nur lokal läuft.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Page() {
  return (
    <Reveal fallback={<Skeleton className="h-[420px] w-full rounded-lg" />}>
      <AiAccessContent />
    </Reveal>
  );
}
