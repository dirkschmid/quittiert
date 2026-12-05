-- CreateTable
CREATE TABLE "RunningTimer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "startedAt" DATETIME,
    "description" TEXT NOT NULL DEFAULT '',
    "customerId" TEXT,
    "projectId" TEXT,
    "updatedAt" DATETIME NOT NULL
);

