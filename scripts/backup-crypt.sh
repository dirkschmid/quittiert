#!/usr/bin/env bash
# Verschlüsselt und entschlüsselt eine Datensicherung (AES-256, Schlüssel per PBKDF2 aus deinem Passwort).
# Nur openssl nötig, das auf macOS, Linux und im GitHub-Runner schon da ist.
#
#   Verschlüsseln (macht der GitHub-Job):
#     BACKUP_PASSPHRASE=... bash scripts/backup-crypt.sh encrypt sicherung.zip sicherung.zip.enc
#   Entschlüsseln (du, z. B. auf dem Mac; das Passwort wird abgefragt):
#     bash scripts/backup-crypt.sh decrypt sicherung.zip.enc sicherung.zip
set -euo pipefail

usage() {
  echo "Nutzung: bash scripts/backup-crypt.sh encrypt|decrypt <Eingabe> <Ausgabe>" >&2
  exit 2
}

mode="${1:-}"
in="${2:-}"
out="${3:-}"
{ [ "$mode" = encrypt ] || [ "$mode" = decrypt ]; } && [ -f "$in" ] && [ -n "$out" ] || usage

if [ -z "${BACKUP_PASSPHRASE:-}" ]; then
  [ "$mode" = decrypt ] || { echo "BACKUP_PASSPHRASE fehlt." >&2; exit 2; }
  read -r -s -p "Passwort der Sicherung: " BACKUP_PASSPHRASE
  echo
  export BACKUP_PASSPHRASE
fi

flags=(enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:BACKUP_PASSPHRASE)

if [ "$mode" = encrypt ]; then
  openssl "${flags[@]}" -in "$in" -out "$out"
else
  openssl "${flags[@]}" -d -in "$in" -out "$out" 2>/dev/null || { rm -f "$out"; echo "Entschlüsseln fehlgeschlagen. Passwort falsch oder Datei beschädigt." >&2; exit 1; }
  # Ein falsches Passwort fällt bei CBC nicht immer durch den Padding-Test: zur Sicherheit ZIP-Signatur prüfen
  [ "$(head -c 2 "$out")" = "PK" ] || { rm -f "$out"; echo "Entschlüsseln fehlgeschlagen. Passwort falsch oder Datei beschädigt." >&2; exit 1; }
fi
