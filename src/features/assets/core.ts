import "server-only";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { fromDateInput, toDateInput } from "@/lib/dates";
import { bookValueAt, contributionValue, presetOf, yearlySchedule } from "@/lib/depreciation";
import { GWG_LIMIT } from "@/lib/skr03";
import { logChange } from "@/lib/server/change-log";
import { dbFailure } from "@/lib/server/db-errors";
import { getCompanySettings } from "@/features/settings/queries";

/**
 * Anlagen anlegen und entfernen (ohne refresh, damit auch Tests und andere Server-Module es nutzen; die Server-Actions
 * in actions.ts rufen danach refresh auf). Jede Änderung landet im Änderungsprotokoll (GoBD).
 */

export type LifeInput = { category: string; usefulLifeYears?: number | null };

/** Nutzungsdauer aus Vorlage oder eigener Angabe; Computer mit 1 Jahr voll im Anschaffungsjahr */
export function lifeOf(i: LifeInput): { months: number; fullFirstYear: boolean; category: string } | string {
  const preset = presetOf(i.category);
  if (preset) return { months: preset.years * 12, fullFirstYear: !!preset.fullFirstYear, category: preset.key };
  const years = Number(i.usefulLifeYears);
  if (!Number.isFinite(years) || years < 1 || years > 50) return "Bitte eine Nutzungsdauer zwischen 1 und 50 Jahren angeben.";
  return { months: Math.round(years * 12), fullFirstYear: false, category: "custom" };
}

const isoDay = /^\d{4}-\d{2}-\d{2}$/;

export async function createAssetFromReceipt(i: { receiptId: string; name: string; acquiredAt: string } & LifeInput): Promise<ActionResult<{ id: string }>> {
  const name = i.name.trim();
  if (!name) return { ok: false, message: "Gib der Anlage einen Namen, zum Beispiel „MacBook Pro 14“." };
  if (!isoDay.test(i.acquiredAt)) return { ok: false, message: "Bitte ein Anschaffungsdatum angeben." };
  const life = lifeOf(i);
  if (typeof life === "string") return { ok: false, message: life };
  const [receipt, company] = await Promise.all([db.receipt.findUnique({ where: { id: i.receiptId }, include: { asset: { select: { id: true } } } }), getCompanySettings()]);
  if (!receipt) return { ok: false, message: "Beleg nicht gefunden." };
  if (receipt.asset) return { ok: false, message: "Dieser Beleg ist schon als Anlage erfasst." };
  // Kleinunternehmer: keine Vorsteuer, die Anschaffungskosten sind brutto
  const gross = receipt.grossAmount?.toNumber() ?? 0;
  const cost = company?.isSmallBusiness ? gross : (receipt.netAmount?.toNumber() ?? gross - (receipt.taxAmount?.toNumber() ?? 0));
  if (cost <= 0) return { ok: false, message: "Der Beleg hat noch keinen Betrag. Trag ihn zuerst am Beleg ein." };
  try {
    const asset = await db.$transaction(async (tx) => {
      const a = await tx.asset.create({
        data: { name, kind: "PURCHASE", acquiredAt: fromDateInput(i.acquiredAt)!, cost, usefulLifeMonths: life.months, fullFirstYear: life.fullFirstYear, category: life.category, receiptId: receipt.id },
      });
      await logChange(tx, {
        entity: "asset", entityId: a.id, refId: receipt.id, action: "create", channel: "Anlagen",
        changes: [{ field: "asset", label: "Als Anlage erfasst", from: null, to: `${name}, ${cost.toFixed(2)} €, ${life.months / 12} Jahre` }],
      });
      return a;
    });
    const hint = cost <= GWG_LIMIT ? " Hinweis: bis 800 € darfst du das Gerät auch sofort voll absetzen." : "";
    return { ok: true, message: `${name} als Anlage erfasst.${hint}`, data: { id: asset.id } };
  } catch (e) {
    return dbFailure(e, "Anlage anlegen");
  }
}

export async function createContribution(
  i: { name: string; privateAcquiredAt: string; privateCost: number; contributedAt: string; fairValue?: number | null } & LifeInput,
): Promise<ActionResult<{ id: string } | { value: 0 }>> {
  const name = i.name.trim();
  if (!name) return { ok: false, message: "Gib dem Gerät einen Namen, zum Beispiel „Laptop“." };
  if (!isoDay.test(i.privateAcquiredAt) || !isoDay.test(i.contributedAt)) return { ok: false, message: "Bitte Kaufdatum und Datum der Einlage angeben." };
  if (i.contributedAt < i.privateAcquiredAt) return { ok: false, message: "Die Einlage kann nicht vor dem Kauf liegen." };
  if (!(i.privateCost > 0)) return { ok: false, message: "Bitte den Kaufpreis angeben." };
  const life = lifeOf(i);
  if (typeof life === "string") return { ok: false, message: life };
  const v = contributionValue({ privateCost: i.privateCost, privateAcquiredAt: i.privateAcquiredAt, contributedAt: i.contributedAt, usefulLifeMonths: life.months, fairValue: i.fairValue });
  if (v.needsFairValue) return { ok: false, message: "Das Gerät ist älter als drei Jahre. Dann zählt sein heutiger Zeitwert: Bitte trag ihn ein (was du beim Verkauf etwa bekämst)." };
  if (v.value <= 0) {
    return { ok: true, message: `Nichts abzuschreiben: Nach ${v.elapsedMonths} Monaten ist die Nutzungsdauer vorbei, der Einlagewert ist 0 €.`, data: { value: 0 } };
  }
  try {
    const a = await db.$transaction(async (tx) => {
      const a = await tx.asset.create({
        data: {
          name, kind: "CONTRIBUTION", acquiredAt: fromDateInput(i.contributedAt)!, cost: v.value, usefulLifeMonths: v.remainingMonths,
          // Computer: Rest im Jahr der Einlage voll absetzen wie beim Kauf
          fullFirstYear: life.fullFirstYear, category: life.category,
          privateAcquiredAt: fromDateInput(i.privateAcquiredAt), privateCost: i.privateCost,
        },
      });
      await logChange(tx, {
        entity: "asset", entityId: a.id, refId: a.id, action: "create", channel: "Anlagen",
        changes: [{ field: "asset", label: "Aus Privatvermögen eingelegt", from: null, to: `${name}, Einlagewert ${v.value.toFixed(2)} €, ${v.remainingMonths} Monate` }],
      });
      return a;
    });
    return { ok: true, message: `${name} eingelegt: ${v.value.toLocaleString("de-DE", { style: "currency", currency: "EUR" })}, abgeschrieben über ${v.remainingMonths} Monate.`, data: { id: a.id } };
  } catch (e) {
    return dbFailure(e, "Einlage anlegen");
  }
}

/** Entfernen: der Beleg zählt danach wieder ganz als Ausgabe */
export async function deleteAsset(id: string): Promise<ActionResult> {
  const a = await db.asset.findUnique({ where: { id } });
  if (!a) return { ok: false, message: "Anlage nicht gefunden." };
  try {
    await db.$transaction(async (tx) => {
      await tx.asset.delete({ where: { id } });
      await logChange(tx, {
        entity: "asset", entityId: id, refId: a.receiptId ?? id, action: "delete", channel: "Anlagen",
        changes: [{ field: "asset", label: "Anlage entfernt", from: `${a.name}, ${a.cost.toFixed(2)} €, seit ${toDateInput(a.acquiredAt)}`, to: null }],
      });
    });
    return { ok: true, message: a.receiptId ? `${a.name} entfernt. Der Beleg zählt wieder ganz als Ausgabe.` : `${a.name} entfernt.` };
  } catch (e) {
    return dbFailure(e, "Anlage entfernen");
  }
}

export type DisposalKind = "SALE" | "WITHDRAWAL" | "SCRAP";
const DISPOSAL_LABEL: Record<DisposalKind, string> = { SALE: "Verkauft", WITHDRAWAL: "Privat entnommen", SCRAP: "Ausgemustert" };

/**
 * Abgang: AfA läuft bis einschließlich des Abgangsmonats, der Restbuchwert wird dann Ausgabe. Verkauf: Der Erlös
 * kommt über eine Rechnung an den Käufer (mit der richtigen Umsatzsteuer), deshalb hier nur zur Information.
 * Entnahme: Der Zeitwert zählt als Einnahme.
 */
export async function disposeAsset(id: string, i: { kind: DisposalKind; date: string; value?: number | null }): Promise<ActionResult> {
  const a = await db.asset.findUnique({ where: { id } });
  if (!a) return { ok: false, message: "Anlage nicht gefunden." };
  if (a.disposedAt) return { ok: false, message: "Für diese Anlage ist schon ein Abgang erfasst." };
  if (!isoDay.test(i.date)) return { ok: false, message: "Bitte das Datum des Abgangs angeben." };
  if (i.date < toDateInput(a.acquiredAt)) return { ok: false, message: "Der Abgang kann nicht vor der Anschaffung liegen." };
  if (!["SALE", "WITHDRAWAL", "SCRAP"].includes(i.kind)) return { ok: false, message: "Bitte angeben, was mit dem Gerät passiert ist." };
  const value = i.value != null && Number.isFinite(i.value) && i.value >= 0 ? Math.round(i.value * 100) / 100 : null;
  if (i.kind === "WITHDRAWAL" && value == null) return { ok: false, message: "Bei einer Entnahme zählt der Zeitwert als Einnahme: Bitte trag ihn ein." };
  const rest = bookValueAt({ acquiredAt: toDateInput(a.acquiredAt), cost: a.cost.toNumber(), usefulLifeMonths: a.usefulLifeMonths, fullFirstYear: a.fullFirstYear, disposedAt: i.date }, i.date);
  try {
    await db.$transaction(async (tx) => {
      await tx.asset.update({ where: { id }, data: { disposedAt: fromDateInput(i.date), disposalKind: i.kind, disposalProceeds: i.kind === "SCRAP" ? null : value } });
      await logChange(tx, {
        entity: "asset", entityId: id, refId: a.receiptId ?? id, action: "update", channel: "Anlagen",
        changes: [{ field: "disposal", label: "Abgang", from: null, to: `${DISPOSAL_LABEL[i.kind]} am ${i.date}${value != null ? `, ${value.toFixed(2)} €` : ""}, Restbuchwert ${rest.toFixed(2)} €` }],
      });
    });
    const money = (v: number) => v.toLocaleString("de-DE", { style: "currency", currency: "EUR" });
    const extra =
      i.kind === "SALE"
        ? " Schreib dem Käufer eine Rechnung in der App; der Erlös zählt dann wie jede Einnahme."
        : i.kind === "WITHDRAWAL"
          ? ` Der Zeitwert von ${money(value!)} zählt als Einnahme.`
          : "";
    return { ok: true, message: `Abgang erfasst: Restbuchwert ${money(rest)} zählt als Ausgabe.${extra}` };
  } catch (e) {
    return dbFailure(e, "Abgang erfassen");
  }
}

/** Abgang zurücknehmen (Tippfehler): die Anlage läuft wieder weiter */
export async function undoDisposal(id: string): Promise<ActionResult> {
  const a = await db.asset.findUnique({ where: { id } });
  if (!a?.disposedAt) return { ok: false, message: "Kein Abgang erfasst." };
  try {
    await db.$transaction(async (tx) => {
      await tx.asset.update({ where: { id }, data: { disposedAt: null, disposalKind: null, disposalProceeds: null } });
      await logChange(tx, {
        entity: "asset", entityId: id, refId: a.receiptId ?? id, action: "update", channel: "Anlagen",
        changes: [{ field: "disposal", label: "Abgang", from: `${DISPOSAL_LABEL[(a.disposalKind ?? "SCRAP") as DisposalKind]} am ${toDateInput(a.disposedAt!)}`, to: null }],
      });
    });
    return { ok: true, message: "Abgang zurückgenommen." };
  } catch (e) {
    return dbFailure(e, "Abgang zurücknehmen");
  }
}

/** Anlagenverzeichnis mit AfA je Jahr */
export async function listAssetsWithSchedule() {
  const rows = await db.asset.findMany({ orderBy: { acquiredAt: "desc" }, include: { receipt: { select: { id: true, supplierName: true, receiptNumber: true } } } });
  return rows.map((a) => {
    const base = { acquiredAt: toDateInput(a.acquiredAt), cost: a.cost.toNumber(), usefulLifeMonths: a.usefulLifeMonths, fullFirstYear: a.fullFirstYear, disposedAt: a.disposedAt ? toDateInput(a.disposedAt) : null };
    return {
      id: a.id,
      name: a.name,
      kind: a.kind as "PURCHASE" | "CONTRIBUTION",
      category: a.category,
      ...base,
      privateAcquiredAt: a.privateAcquiredAt ? toDateInput(a.privateAcquiredAt) : null,
      privateCost: a.privateCost?.toNumber() ?? null,
      disposalKind: (a.disposalKind as DisposalKind | null) ?? null,
      disposalProceeds: a.disposalProceeds?.toNumber() ?? null,
      restAtDisposal: a.disposedAt ? bookValueAt(base, base.disposedAt!) : null,
      receipt: a.receipt ? { id: a.receipt.id, label: [a.receipt.supplierName, a.receipt.receiptNumber].filter(Boolean).join(" · ") || "Beleg" } : null,
      schedule: yearlySchedule(base),
    };
  });
}

export type AssetRow = Awaited<ReturnType<typeof listAssetsWithSchedule>>[number];
