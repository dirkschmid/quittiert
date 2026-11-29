import { handleMcp } from "@/features/ai-access/http";

type Ctx = { params: Promise<{ key: string }> };

/** KI-Assistenten per MCP, Schlüssel im Pfad für Connectoren ohne eigenen Header (siehe features/ai-access/http.ts) */
export const POST = async (req: Request, { params }: Ctx) => handleMcp(req, (await params).key);
export const GET = async (req: Request, { params }: Ctx) => handleMcp(req, (await params).key);
export const DELETE = async (req: Request, { params }: Ctx) => handleMcp(req, (await params).key);
