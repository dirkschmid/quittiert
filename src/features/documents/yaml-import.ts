"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { createYamlDraft, previewYaml, type YamlDraftResult, type YamlPreview } from "./yaml-draft";

/** Import-Dialog: Vorschau und Anlegen (Kern in yaml-draft.ts, den auch der KI-Zugang per MCP nutzt) */
export async function previewYamlQuote(source: string): Promise<ActionResult<YamlPreview>> {
  return previewYaml(source);
}

export async function importYamlQuote(source: string): Promise<ActionResult<YamlDraftResult>> {
  const result = await createYamlDraft(source);
  if (result.ok) refresh();
  return result;
}
