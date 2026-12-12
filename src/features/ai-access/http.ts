import "server-only";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { buildMcpServer } from "./tools";
import { recordAccess } from "@/lib/auth/access-log";
import { bearerKey, verifyAiKey } from "./keys";

/**
 * MCP über HTTP (Streamable HTTP, zustandslos): jede Anfrage bekommt einen frischen Server mit den Werkzeugen.
 * Der Schlüssel kommt als „Authorization: Bearer qk_…“ (Claude Code, Claude Desktop per Konfiguration) oder im Pfad
 * /api/mcp/qk_… (Connectoren, die keinen eigenen Header setzen können, z. B. in claude.ai). Ohne gültigen Schlüssel
 * gibt es 401 und keinerlei Daten.
 */

function baseUrlOf(req: Request) {
  const url = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || url.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host;
  return `${proto}://${host}`;
}

export async function handleMcp(req: Request, pathKey?: string): Promise<Response> {
  const access = await verifyAiKey(pathKey ?? bearerKey(req.headers.get("authorization")));
  if (!access) {
    // Nur Fehlversuche ins Anmeldeprotokoll; erfolgreiche Abrufe kommen ständig und würden es füllen
    await recordAccess("ai-key", { success: false }, req.headers);
    return Response.json(
      { error: "Kein gültiger Schlüssel. Einen KI-Zugang legst du in der App unter Einstellungen › KI-Assistenten an." },
      { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="mcp"', "Cache-Control": "no-store" } },
    );
  }
  const baseUrl = baseUrlOf(req);
  const handler = createMcpHandler(() => buildMcpServer({ accessName: access.name, baseUrl }));
  try {
    const res = await handler.fetch(req, { authInfo: { token: "", clientId: access.id, scopes: ["drafts"] } });
    res.headers.set("Cache-Control", "no-store");
    return res;
  } finally {
    await handler.close();
  }
}
