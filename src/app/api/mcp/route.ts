import { handleMcp } from "@/features/ai-access/http";

/** KI-Assistenten per MCP, Schlüssel als „Authorization: Bearer …“ (siehe features/ai-access/http.ts) */
export const POST = (req: Request) => handleMcp(req);
export const GET = (req: Request) => handleMcp(req);
export const DELETE = (req: Request) => handleMcp(req);
