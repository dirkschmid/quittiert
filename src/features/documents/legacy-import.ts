"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import type { LegacyInput, LegacyKind, LegacyStatus } from "@/lib/legacy-import";
import { createLegacyDocument } from "./legacy-core";

const text = (f: FormData, k: string) => (typeof f.get(k) === "string" ? (f.get(k) as string) : "");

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
    itemsText: text(form, "itemsText"),
    bankOnOriginal: text(form, "bankOnOriginal") === "on",
  };
  const file = form.get("pdf");
  const pdf = file instanceof File ? new Uint8Array(await file.arrayBuffer()) : new Uint8Array(0);
  const res = await createLegacyDocument(input, pdf);
  if (res.ok) refresh();
  return res.ok ? { ...res, data: res.data && { ...res.data, type } } : res;
}
