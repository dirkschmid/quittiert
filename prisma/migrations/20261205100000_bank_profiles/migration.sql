-- Bankprofile: gemerkte Spaltenzuordnung für CSV-Formate, die quittiert nicht kennt
CREATE TABLE "BankProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "signature" TEXT NOT NULL,
    "settings" TEXT NOT NULL,
    "mapping" TEXT NOT NULL,
    "lastUsedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "BankProfile_signature_key" ON "BankProfile"("signature");
