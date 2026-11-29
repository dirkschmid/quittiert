import { freshTestDatabase, removeTestDatabase, VITEST_DB_URL, VITEST_STORAGE_DIR } from "./test-db";

/** Vitest: vor allen Tests eine frisch migrierte, leere test.db; danach wieder weg. */
export default function setup() {
  freshTestDatabase(VITEST_DB_URL, VITEST_STORAGE_DIR);
  return () => removeTestDatabase(VITEST_DB_URL, VITEST_STORAGE_DIR);
}
