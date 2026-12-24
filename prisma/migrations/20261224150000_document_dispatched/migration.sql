-- Von Hand als versendet markiert. "sentAt" setzt die App schon beim Festschreiben und belegt den Versand deshalb nicht.
-- Nur eine neue Spalte: Die GoBD-Trigger auf "Document" bleiben unberührt.
ALTER TABLE "Document" ADD COLUMN "dispatchedAt" DATETIME;
-- Bisherige Dokumente galten mit dem Festschreiben als versendet; so bleibt es, sonst stünde an allen alten ein Hinweis.
UPDATE "Document" SET "dispatchedAt" = "sentAt" WHERE "finalizedAt" IS NOT NULL;
