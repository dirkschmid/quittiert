// Frische Demo für die Anleitungsbilder: der Speicher wird bei jedem Lauf neu angelegt.
import { rmSync } from "node:fs";
rmSync("storage/anleitungen-demo", { recursive: true, force: true });
