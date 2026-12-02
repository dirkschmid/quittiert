# quittiert einrichten, ohne Technik

Diese Anleitung ist für alle, die mit Servern nichts zu tun haben wollen. Du brauchst nur einen Browser und etwa 20 Minuten. quittiert läuft danach bei dem Anbieter [Render](https://render.com) in **deinem eigenen Konto**, im Rechenzentrum in Frankfurt. Niemand sonst hat Zugriff, auch nicht die Leute hinter quittiert.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/dirkschmid/quittiert)

Den Knopf brauchst du in Schritt 2. Lies vorher kurz, was es kostet.

## Was es kostet

| Posten | Preis im Monat |
|---|---|
| Server (Render nennt ihn Instanz `0.5c-512mb`) | 7 $ |
| Speicher für deine Daten, 1 GB | 0,25 $ |
| **Zusammen** | **etwa 7,25 $**, rund 7 € |

Render rechnet sekundengenau ab und braucht dafür eine Kreditkarte. Die Preise sind vom Dezember 2026, die aktuellen stehen auf [render.com/pricing](https://render.com/pricing). 1 GB reicht für viele Jahre Belege; der Speicher lässt sich später vergrößern, aber nicht verkleinern.

Die Oberfläche von Render ist englisch. Die Namen der Knöpfe stehen hier deshalb so, wie du sie dort siehst.

## 1. Konto bei Render anlegen

1. Auf [render.com](https://render.com) **Get Started** wählen und ein Konto anlegen, mit E-Mail-Adresse oder einem Google- oder GitHub-Konto.
2. Oben rechts im Menü unter **Billing** eine Kreditkarte hinterlegen. Ohne sie startet Render nur kostenlose Dienste, und die verlieren ihre Daten bei jedem Neustart.

## 2. quittiert starten

1. Auf den Knopf **Deploy to Render** oben klicken.
2. Render zeigt eine Übersicht (*Blueprint*). Bei **Blueprint Name** etwas eintragen, etwa `quittiert`.
3. Prüfen, dass dort ein Dienst **quittiert** mit Region **Frankfurt** und einer **Disk** steht. Dann **Deploy Blueprint** wählen.
4. Warten, bis beim Dienst **Live** steht. Das dauert beim ersten Mal drei bis fünf Minuten.

## 3. quittiert einrichten

1. Den Dienst **quittiert** öffnen. Oben steht deine Adresse, etwa `https://quittiert-ab12.onrender.com`. Sie öffnen.
2. quittiert fragt nach einem **Einrichtungs-Code**. Er schützt deine neue Installation davor, dass jemand anderes sie zuerst einrichtet. Du findest ihn bei Render im Dienst unter **Logs**, in einer Zeile mit „Einrichtungs-Code“, etwa `K7QM-4XPA`.
3. Ein **Passwort** festlegen, mindestens 12 Zeichen. Ein Satz aus mehreren Wörtern ist leicht zu merken und sicher.
4. Fertig. Die Übersicht zeigt **Erste Schritte**: Firmendaten, Steuern, Bankverbindung, Rechnungsvorlage, Sicherung. Willst du dich erst umsehen, lädt **Mit Beispieldaten starten** eine ausgedachte Firma, die du später mit einem Klick wieder entfernst.

Tipp: Die Adresse als Lesezeichen speichern und auf dem Handy zum Home-Bildschirm hinzufügen. Dann fotografierst du Belege direkt in quittiert.

## 4. Sicherung einrichten

Render sichert deinen Speicher jeden Tag und hält die Sicherungen sieben Tage vor. Das hilft bei einem Fehler, aber alles liegt beim selben Anbieter. Richte deshalb zusätzlich eine eigene Sicherung ein:

- **Automatisch:** In quittiert unter *Einstellungen › Datensicherung & System* die **Sicherung nach Zeitplan** einrichten, etwa in eine Nextcloud per WebDAV oder in eine Hetzner Storage Box. Die Sicherung ist verschlüsselt. Einzelheiten in [`backup.md`](./backup.md).
- **Von Hand:** Ab und zu **Backup herunterladen** und die Datei auf deinem Rechner oder einem USB-Stick ablegen.

## 5. Neue Versionen

Gibt es eine neue Version, zeigt quittiert das unter *Einstellungen › Datensicherung & System*. Dann bei Render den Dienst öffnen, **Manual Deploy** und **Deploy latest reference** wählen. Vor dem Start der neuen Version sichert quittiert seine Datenbank selbst. Die App ist dabei ein paar Sekunden nicht erreichbar. Von allein aktualisiert sich nichts.

## Kündigen, ohne Daten zu verlieren

1. In quittiert **Backup herunterladen** und die Datei gut aufheben.
2. Bei Render im Dienst unter **Settings** ganz unten **Delete Web Service** wählen. Damit sind der Speicher und die Sicherungen bei Render gelöscht, und es fallen keine Kosten mehr an.

Mit der heruntergeladenen Sicherung kannst du quittiert jederzeit woanders weiter nutzen, siehe [Wiederherstellen](./backup.md#wiederherstellen).

## Gut zu wissen

- **Eigene Adresse:** Unter **Settings › Custom Domains** lässt sich eine eigene Domain eintragen, etwa `buchhaltung.deine-firma.de`. Nötig ist das nicht.
- **Immer erreichbar:** Anders als die kostenlose Online-Demo schläft dein Dienst nicht ein.
- **Hilfe:** Hängst du an einer Stelle, schreib ein [Issue auf GitHub](https://github.com/dirkschmid/quittiert/issues). Schick dabei nie deinen Einrichtungs-Code, dein Passwort oder Daten aus deiner Buchhaltung mit.
