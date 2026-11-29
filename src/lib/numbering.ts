import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { numberPattern, renderNumber, type NumberContext, type NumberedType } from "./number-format";

/**
 * Lückenlose Nummernvergabe (GoBD, § 14 Abs. 4 Nr. 4 UStG) nach Vorlage, z. B. {COMPANY}-R-YYYYMMDD-{SEQ4}.
 * Nur innerhalb der Transaktion aufrufen, die das Dokument festschreibt – scheitert sie, verfällt die Nummer nicht.
 * Entwürfe erhalten bewusst keine Nummer, damit gelöschte Entwürfe keine Lücken erzeugen.
 *
 * Ein globaler Zähler je Dokumentart: Rechnungen, Angebote und Stornos zählen jeweils fortlaufend über alle
 * Tage, Jahre und Kunden hinweg (EM-R-20261113-0001, EM-R-20261114-0002, …). Datum und Kürzel in der Vorlage
 * setzen ihn nicht zurück.
 */
export const counterKey = (type: NumberedType) => `NUM:${type}`;

type SeqTx = Pick<Prisma.TransactionClient, "numberSequence" | "document">;

/**
 * Stand des Zählers. Fehlt er (erste Vergabe nach dem Update), wird er aus den bereits vergebenen Nummern im
 * aktuellen Format übernommen: Anzahl bzw. höchster Zähler – je nachdem, was größer ist. So kann keine
 * Nummer doppelt entstehen, auch wenn vorher je Tag gezählt wurde.
 */
async function currentCount(tx: SeqTx, type: NumberedType, template: string): Promise<{ value: number; stored: boolean }> {
  const seq = await tx.numberSequence.findUnique({ where: { key: counterKey(type) } });
  if (seq) return { value: seq.lastNumber, stored: true };
  const pattern = numberPattern(template);
  const docs = await tx.document.findMany({ where: { type, number: { not: null } }, select: { number: true } });
  let count = 0;
  let max = 0;
  for (const d of docs) {
    const m = pattern.exec(d.number!);
    if (!m) continue;
    count++;
    max = Math.max(max, Number(m.groups!.seq));
  }
  return { value: Math.max(count, max), stored: false };
}

export async function allocateDocumentNumber(tx: Prisma.TransactionClient, type: NumberedType, template: string, ctx: NumberContext) {
  const key = counterKey(type);
  const current = await currentCount(tx, type, template);
  const seq = current.stored
    ? await tx.numberSequence.update({ where: { key }, data: { lastNumber: { increment: 1 } } })
    : await tx.numberSequence.create({ data: { key, lastNumber: current.value + 1 } });
  return renderNumber(template, ctx, seq.lastNumber);
}

/** Vorschau der nächsten Nummer, ohne sie zu verbrauchen. */
export async function peekDocumentNumber(tx: SeqTx, type: NumberedType, template: string, ctx: NumberContext) {
  const current = await currentCount(tx, type, template);
  return renderNumber(template, ctx, current.value + 1);
}
