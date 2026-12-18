---
name: migration
description: Datenbankänderung in quittiert (Prisma 7, SQLite) sicher anlegen, ohne die GoBD-Trigger zu verlieren. Benutzen bei jeder Änderung an prisma/schema.prisma.
---

# Migration

Die Tabelle `Document` (und andere) tragen GoBD-Trigger, die festgeschriebene Inhalte schützen. `prisma migrate dev` würde Tabellen bei manchen Änderungen neu anlegen und die Trigger verlieren. Deshalb:

1. **Schema ändern** in `prisma/schema.prisma`, neue Felder optional (`String?`, `Int?`) oder mit `@default`. Kommentar mit `///` darüber.
2. **Migration von Hand:** `prisma/migrations/<JJJJMMTThhmmss>_<name>/migration.sql`, Zeitstempel nach der neuesten vorhandenen Migration:
   ```sql
   -- Wozu die Spalten dienen. Nur neue Spalten: Die GoBD-Trigger auf "Document" bleiben unberührt.
   ALTER TABLE "Document" ADD COLUMN "feld" TEXT;
   ```
   Kein `CREATE TABLE … new_…`/`DROP TABLE` für bestehende Tabellen. Neue Tabellen mit `CREATE TABLE` sind in Ordnung.
3. **Abgleich:** `npx prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.prisma --script` muss `-- This is an empty migration.` ausgeben.
4. `npx prisma generate`, dann `npx tsc --noEmit -p .`.
5. **Trigger:** Der Trigger auf `Document` schützt nur aufgezählte Spalten. Neue Spalten bleiben nach dem Festschreiben änderbar; muss eine neue Spalte geschützt sein, den Trigger in einer eigenen Migration erweitern (bestehenden Trigger aus der letzten Migration übernehmen, die ihn anlegt).
6. **Tests:** DB-Tests legen Dokumente erst mit Positionen an und schreiben sie danach per Update fest.
7. Nach Branchwechseln mit anderem Schema immer `npx prisma generate`.
