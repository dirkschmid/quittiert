-- Korrigierte Rechnung nach einem Storno: Verweis auf die stornierte Rechnung in einer eigenen Spalte. sourceDocumentId
-- zeigt damit auch bei Korrekturen auf das Angebot. Nur eine neue Spalte: Die GoBD-Trigger auf "Document" bleiben
-- unberührt, und keine der hier gesetzten Spalten gehört zum geschützten Inhalt.
ALTER TABLE "Document" ADD COLUMN "correctsId" TEXT REFERENCES "Document" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Document_correctsId_idx" ON "Document"("correctsId");

-- Bisherige Korrekturen hingen über sourceDocumentId an der stornierten Rechnung
UPDATE "Document" SET "correctsId" = "sourceDocumentId"
WHERE "type" = 'INVOICE' AND "sourceDocumentId" IN (SELECT "id" FROM "Document" WHERE "type" = 'INVOICE');

-- Angebot, Abschlagsart und (wo leer) Projekt des Angebots von der ersten Rechnung der Kette übernehmen (auch bei Korrektur einer Korrektur)
WITH RECURSIVE chain("id", "root") AS (
  SELECT "id", "correctsId" FROM "Document" WHERE "correctsId" IS NOT NULL
  UNION
  SELECT chain."id", d."correctsId" FROM chain JOIN "Document" d ON d."id" = chain."root" WHERE d."correctsId" IS NOT NULL
), origin AS (
  SELECT chain."id" AS "id", r."sourceDocumentId" AS "quote", r."installmentKind" AS "kind", r."installmentNo" AS "no", q."projectId" AS "project"
  FROM chain
  JOIN "Document" r ON r."id" = chain."root" AND r."correctsId" IS NULL
  JOIN "Document" q ON q."id" = r."sourceDocumentId" AND q."type" = 'QUOTE'
)
UPDATE "Document" SET
  "sourceDocumentId" = (SELECT "quote" FROM origin WHERE origin."id" = "Document"."id"),
  "installmentKind" = (SELECT "kind" FROM origin WHERE origin."id" = "Document"."id"),
  "installmentNo" = (SELECT "no" FROM origin WHERE origin."id" = "Document"."id"),
  "projectId" = COALESCE("projectId", (SELECT "project" FROM origin WHERE origin."id" = "Document"."id"))
WHERE "id" IN (SELECT "id" FROM origin);
