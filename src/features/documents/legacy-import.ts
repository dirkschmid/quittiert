"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import type { LegacyInput, LegacyItem, LegacyKind, LegacyStatus } from "@/lib/legacy-import";
import { createLegacyDocument } from "./legacy-core";

const text = (f: FormData, k: string) => (typeof f.get(k) === "string" ? (f.get(k) as string) : "");

/** Positionen kommen als JSON; alles auf Text und Ja/Nein gebracht, geprüft wird in legacy-core.ts */
function readItems(json: string): LegacyItem[] {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 200).map((x: Record<string, unknown> | null) => {
    const s = (k: string) => (typeof x?.[k] === "string" ? (x[k] as string) : "");
    return { title: s("title"), description: s("description"), quantity: s("quantity"), quantityMax: s("quantityMax"), unitCode: s("unitCode"), unitPrice: s("unitPrice"), taxRate: s("taxRate"), estimate: x?.estimate === true };
  });
}

/** Altbeleg (Formular mit PDF) importieren, siehe legacy-core.ts */
export async function importLegacyDocument(form: FormData): Promise<ActionResult<{ id: string; number: string; type: LegacyKind }>> {
  const type: LegacyKind = text(form, "type") === "QUOTE" ? "QUOTE" : "INVOICE";
  const input: LegacyInput = {
    type,
    number: text(form, "number"),
    issueDate: text(form, "issueDate"),
    serviceDate: text(form, "serviceDate"),
    dueDate: text(form, "dueDate"),
    status: (text(form, "status") || "OPEN") as LegacyStatus,
    paidAt: text(form, "paidAt"),
    subject: text(form, "subject"),
    customerId: text(form, "customerId"),
    items: readItems(text(form, "items")),
    bankOnOriginal: text(form, "bankOnOriginal") === "on",
  };
  const file = form.get("pdf");
  const pdf = file instanceof File ? new Uint8Array(await file.arrayBuffer()) : new Uint8Array(0);
  const res = await createLegacyDocument(input, pdf);
  if (res.ok) refresh();
  return res.ok ? { ...res, data: res.data && { ...res.data, type } } : res;
}
