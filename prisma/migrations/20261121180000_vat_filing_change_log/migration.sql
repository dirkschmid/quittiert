-- CreateTable
CREATE TABLE "VatFiling" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "periodKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "from" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "lines" TEXT NOT NULL,
    "payable" DECIMAL NOT NULL,
    "filedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ChangeLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "refId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "changes" TEXT NOT NULL,
    "filedPeriod" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "VatFiling_periodKey_idx" ON "VatFiling"("periodKey");

-- CreateIndex
CREATE UNIQUE INDEX "VatFiling_periodKey_version_key" ON "VatFiling"("periodKey", "version");

-- CreateIndex
CREATE INDEX "ChangeLog_refId_createdAt_idx" ON "ChangeLog"("refId", "createdAt");

-- CreateIndex
CREATE INDEX "ChangeLog_entity_entityId_idx" ON "ChangeLog"("entity", "entityId");


-- GoBD: Abgaben und Änderungsprotokoll sind unveränderbar; Korrekturen entstehen als neue Einträge.
CREATE TRIGGER "gobd_vatfiling_no_update" BEFORE UPDATE ON "VatFiling"
BEGIN
  SELECT RAISE(ABORT, 'GoBD: Abgegebene Voranmeldung ist unveränderbar');
END;
CREATE TRIGGER "gobd_vatfiling_no_delete" BEFORE DELETE ON "VatFiling"
BEGIN
  SELECT RAISE(ABORT, 'GoBD: Abgegebene Voranmeldung darf nicht gelöscht werden');
END;
CREATE TRIGGER "gobd_changelog_no_update" BEFORE UPDATE ON "ChangeLog"
BEGIN
  SELECT RAISE(ABORT, 'GoBD: Änderungsprotokoll ist unveränderbar');
END;
CREATE TRIGGER "gobd_changelog_no_delete" BEFORE DELETE ON "ChangeLog"
BEGIN
  SELECT RAISE(ABORT, 'GoBD: Änderungsprotokoll darf nicht gelöscht werden');
END;
