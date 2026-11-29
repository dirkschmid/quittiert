import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Statische Prüfung des GitHub-Workflows: Ohne Lauf auf GitHub fallen so wenigstens grobe Fehler auf. */
const root = process.cwd();
const wf = readFileSync(path.join(root, ".github/workflows/backup.yml"), "utf8");
const doc = readFileSync(path.join(root, "docs/backup.md"), "utf8");
/** Abruf, Prüfung und Verschlüsselung stehen in einem Skript, das nächtliche Sicherung und Deploy teilen */
const fetchScript = readFileSync(path.join(root, "scripts/backup-fetch.sh"), "utf8");
const ci = readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8");

describe("Workflow „Backup“", () => {
  it("läuft jede Nacht und lässt sich von Hand starten", () => {
    expect(wf).toMatch(/schedule:\s*\n\s*- cron: "\d+ \d+ \* \* \*"/);
    expect(wf).toContain("workflow_dispatch:");
  });

  it("braucht drei Secrets und nennt sie in der Anleitung", () => {
    for (const name of ["FLY_URL", "BACKUP_TOKEN", "BACKUP_PASSPHRASE"]) {
      expect(wf).toContain(`secrets.${name}`);
      expect(doc).toContain(`\`${name}\``);
    }
  });

  it("schlägt bei fehlenden Secrets fehl, statt still zu überspringen (sonst merkt niemand, dass nichts gesichert wird)", () => {
    expect(fetchScript).toMatch(/for v in FLY_URL BACKUP_TOKEN BACKUP_PASSPHRASE[\s\S]*fail "Secret \$v fehlt/);
    expect(fetchScript).toContain("set -euo pipefail");
    expect(wf).not.toMatch(/if: \$\{\{ env\.BACKUP_TOKEN == '' \}\}/);
  });

  it("ruft das Skript auf, das es gibt, und prüft die Gegenprobe", () => {
    expect(wf).toContain("bash scripts/backup-fetch.sh");
    expect(fetchScript).toContain("scripts/backup-crypt.sh");
    expect(existsSync(path.join(root, "scripts/backup-crypt.sh"))).toBe(true);
    expect(fetchScript).toContain("cmp backup.zip check.zip");
    expect(fetchScript).toMatch(/unzip -tq backup\.zip/);
  });

  it("legt nur die verschlüsselte Datei ab, nie das ZIP im Klartext", () => {
    expect(wf).toMatch(/path: buchhaltung-backup-\*\.zip\.enc/);
    expect(fetchScript).toContain("rm -f backup.zip check.zip");
    expect(wf).toContain("if-no-files-found: error");
  });

  it("schreibt weder Schlüssel noch Passwort ins Log", () => {
    for (const text of [wf, fetchScript, ci]) {
      expect(text).not.toMatch(/echo[^\n]*\$\{?(BACKUP_TOKEN|BACKUP_PASSPHRASE)/);
      expect(text).not.toMatch(/set -x|--verbose|curl -v/);
    }
  });

  it("hat nur Lesezugriff auf das Repository", () => {
    expect(wf).toMatch(/permissions:\s*\n\s*contents: read/);
  });

  it("die Aufbewahrung im Workflow stimmt mit der Anleitung überein", () => {
    const days = /retention-days: (\d+)/.exec(wf)?.[1];
    expect(days).toBeDefined();
    expect(doc).toContain(`${days} Tage`);
  });
});

describe("Sicherung vor dem Ausrollen", () => {
  it("holt die Sicherung vor dem Deploy, legt sie verschlüsselt ab und rollt sonst nicht aus", () => {
    const backup = ci.indexOf("bash scripts/backup-fetch.sh");
    expect(backup).toBeGreaterThan(-1);
    expect(backup).toBeLessThan(ci.indexOf("flyctl deploy"));
    expect(ci).toMatch(/path: vor-deploy-\*\.zip\.enc/);
    expect(ci).not.toMatch(/name: Sicherung vor dem Ausrollen[\s\S]{0,200}continue-on-error/);
  });
});

describe("Ausrollen auf Fly.io", () => {
  it("liest den App-Namen als Variable oder Secret und bricht ohne ihn klar ab (der Name steht nicht in fly.toml)", () => {
    expect(ci).toContain("FLY_APP: ${{ vars.FLY_APP || secrets.FLY_APP }}");
    expect(ci).toMatch(/flyctl deploy --remote-only --app "\$FLY_APP"/);
    expect(ci).toMatch(/\[ -n "\$FLY_APP" \] \|\| \{ echo "::error::FLY_APP fehlt/);
    expect(readFileSync(path.join(root, "fly.toml"), "utf8")).not.toMatch(/^app\s*=/m);
  });
});
