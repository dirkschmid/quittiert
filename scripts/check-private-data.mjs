#!/usr/bin/env node
/**
 * Sucht in allen Dateien des Repositorys nach Daten, die wie echte persönliche Daten aussehen, und bricht dann ab.
 * Das Repository ist öffentlich: Tests, Beispiele und Doku nutzen nur erfundene Werte.
 *
 *  - IBANs: nur die bekannten Beispiel-IBANs unten sind erlaubt
 *  - deutsche Handynummern (+49 15x/16x/17x, 015x/016x/017x)
 *
 * Aufruf: npm run check:private (läuft auch in der CI). Ein neuer Beispielwert gehört in die Liste unten.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

/** Öffentlich dokumentierte Beispiel- und Test-IBANs */
const EXAMPLE_IBANS = new Set([
  "DE89370400440532013000",
  "DE02120300000000202051",
  "DE12500105170648489890",
  "DE75512108001245126199",
  "DE44500105175407324931",
  "DE91100000000123456789",
  "DE89370400440532013001",
  "DE00000000000000000000",
  "DE02100100109307118603",
  "DE02500105170137075030",
  "DE68210501700012345678",
]);

const SKIP = [/^package-lock\.json$/, /^src\/generated\//, /^\.agents\//, /^\.claude\//, /\.(png|jpe?g|webp|gif|ico|woff2?|ttf|otf|zip|enc|db|pdf)$/i];
const IBAN = /\b[A-Z]{2}\d{2}(?: ?[0-9A-Z]{4}){4}(?: ?[0-9A-Z]{1,4}){0,2}\b/g;
const MOBILE = /(?:\+49[\s/-]?|\b0)1[5-7]\d[\s/-]?\d{3,4}[\s/-]?\d{3,5}\b/g;

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter((f) => f && !SKIP.some((r) => r.test(f)));
const findings = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  text.split("\n").forEach((line, i) => {
    for (const m of line.matchAll(IBAN)) {
      const iban = m[0].replace(/ /g, "");
      if (iban.startsWith("DE") && iban.length === 22 && !EXAMPLE_IBANS.has(iban)) findings.push(`${file}:${i + 1}  IBAN ${iban.slice(0, 6)}…`);
    }
    for (const m of line.matchAll(MOBILE)) findings.push(`${file}:${i + 1}  Handynummer ${m[0].slice(0, 7)}…`);
  });
}

if (findings.length) {
  console.error("Mögliche echte persönliche Daten gefunden (bitte durch erfundene Werte ersetzen oder als Beispiel eintragen):");
  for (const f of findings) console.error("  " + f);
  process.exit(1);
}
console.log(`Keine persönlichen Daten gefunden (${files.length} Dateien geprüft).`);
