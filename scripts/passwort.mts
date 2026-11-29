/** `npm run passwort` – fragt ein Passwort ab und gibt die Zeile für die .env aus. */
import { createInterface } from "node:readline/promises";
import { hashPassword } from "../src/lib/auth/password";

const rl = createInterface({ input: process.stdin, output: process.stdout });
const pw = process.argv[2] ?? (await rl.question("Neues Passwort (mind. 12 Zeichen): "));
rl.close();
if (pw.length < 12) {
  console.error("Bitte mindestens 12 Zeichen.");
  process.exit(1);
}
console.log(`\nIn die .env eintragen:\nADMIN_PASSWORD=${await hashPassword(pw)}\n`);
