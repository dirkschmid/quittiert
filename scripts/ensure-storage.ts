/** Teil von `npm run setup`: legt storage/ an, bevor Prisma die Datenbank erzeugt. */
import { ensureStorage } from "../src/lib/server/ensure-storage";
import { STORAGE_ROOT, sqliteFilePath } from "../src/lib/server/storage-root";

ensureStorage();
console.log(`storage/ bereit: ${STORAGE_ROOT}`);
console.log(`Datenbank:       ${sqliteFilePath() ?? process.env.DATABASE_URL}`);
