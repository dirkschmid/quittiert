import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { markFollowedUp, rejectQuote, setDocumentStatus } from "../actions";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/** Nachfassen und Absage mit Grund an einem abgeschlossenen (GoBD-geschützten) Angebot. */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();

async function sentQuote() {
  return db.document.create({
    data: { type: "QUOTE", status: "OPEN", number: `T-NF-${RUN}-${Math.random().toString(36).slice(2, 7)}`, finalizedAt: new Date(), sentAt: new Date(), buyerName: "Nachfass GmbH", grossTotal: 1190, netTotal: 1000 },
  });
}

describe("Angebote nachfassen", { retry: 2 }, () => {
  it("vermerkt das Nachfassen trotz Festschreibung, zählt mit", async () => {
    const q = await sentQuote();
    expect((await markFollowedUp(q.id)).ok).toBe(true);
    expect((await markFollowedUp(q.id)).ok).toBe(true);
    const after = await db.document.findUniqueOrThrow({ where: { id: q.id } });
    expect(after.followUpCount).toBe(2);
    expect(after.followedUpAt).not.toBeNull();
  });

  it("Absage mit Grund und Notiz; zurück auf offen löscht den Grund", async () => {
    const q = await sentQuote();
    expect((await rejectQuote(q.id, "UNSINN")).ok).toBe(false);
    const res = await rejectQuote(q.id, "TIMING", "  Budget erst im Frühjahr  ");
    expect(res).toMatchObject({ ok: true, message: "Als abgelehnt markiert: Zeitpunkt passt nicht" });
    expect(await db.document.findUniqueOrThrow({ where: { id: q.id } })).toMatchObject({ status: "REJECTED", rejectionReason: "TIMING", rejectionNote: "Budget erst im Frühjahr" });
    // Nachfassen geht nur bei offenen Angeboten
    expect((await markFollowedUp(q.id)).ok).toBe(false);
    expect((await setDocumentStatus(q.id, "OPEN")).ok).toBe(true);
    expect(await db.document.findUniqueOrThrow({ where: { id: q.id } })).toMatchObject({ status: "OPEN", rejectionReason: null, rejectionNote: null, acceptedAt: null });
  });
});
