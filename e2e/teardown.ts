import { E2E_DB_URL, E2E_FRESH_DB_URL, E2E_FRESH_STORAGE_DIR, E2E_STORAGE_DIR, removeTestDatabase } from "../src/test/test-db";

/** Nach den E2E-Tests: Testdatenbanken und Testdateien wieder entfernen (auch die der frischen Installation). */
export default function teardown() {
  removeTestDatabase(E2E_DB_URL, E2E_STORAGE_DIR);
  removeTestDatabase(E2E_FRESH_DB_URL, E2E_FRESH_STORAGE_DIR);
}
