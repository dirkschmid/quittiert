-- KI-Assistenten per MCP: Zugänge mit eigenem Schlüssel (nur Hash gespeichert) und Herkunft eines Entwurfs.
-- createdVia steht nicht im GoBD-Trigger: Es wird nur beim Anlegen des Entwurfs gesetzt.
ALTER TABLE "Document" ADD COLUMN "createdVia" TEXT;

CREATE TABLE "AiAccess" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "keyPrefix" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" DATETIME,
    "revokedAt" DATETIME
);

CREATE UNIQUE INDEX "AiAccess_keyHash_key" ON "AiAccess"("keyHash");
