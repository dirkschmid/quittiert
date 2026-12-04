# quittiert einrichten, ohne Technik

Diese Anleitung ist für alle, die mit Servern nichts zu tun haben wollen. Du brauchst nur einen Browser und etwa 20 Minuten. quittiert läuft danach bei [Sliplane](https://sliplane.io?utm_source=ref_ucqh9g0g1ipi), einer Firma aus Berlin, in **deinem eigenen Konto** auf einem Server in Deutschland. Niemand sonst hat Zugriff, auch nicht die Leute hinter quittiert.

Die Oberfläche von Sliplane ist englisch. Die Namen der Knöpfe stehen hier deshalb so, wie du sie dort siehst. Stand der Anleitung: Dezember 2026. Die Anmelde-Links zu Sliplane sind Empfehlungslinks: Meldest du dich darüber an, unterstützt das die Entwicklung von quittiert.

## Was es kostet

| Posten | Preis im Monat |
|---|---|
| Server „Starter“ (1 Prozessorkern, 1 GB Arbeitsspeicher, 20 GB Speicher) | 9 € zuzüglich Mehrwertsteuer, rund 10,70 € |

Speicher für deine Daten und eine tägliche Sicherung sind darin enthalten. Die aktuellen Preise stehen auf [sliplane.io/pricing](https://sliplane.io/pricing). Auf dem Server haben auch weitere Apps Platz, ohne dass es mehr kostet.

**Erst kostenlos ausprobieren:** Sliplane bietet einen Demo-Server ohne Zahlungsdaten an. Er wird nach 48 Stunden gelöscht, mit allem, was darauf liegt. Gefällt dir quittiert, hinterlegst du vorher ein Zahlungsmittel und kaufst den Server (siehe Schritt 2). Trag auf dem Demo-Server keine echten Daten ein, bevor du ihn gekauft hast.

## 1. Konto anlegen

1. Auf [sliplane.io](https://sliplane.io?utm_source=ref_ucqh9g0g1ipi) anmelden. Sliplane nutzt dafür ein GitHub-Konto. Hast du keins, legst du es vorher auf [github.com](https://github.com) kostenlos an.
2. Für einen dauerhaften Server unter *Team › Billing* ein Zahlungsmittel hinterlegen. Für den Demo-Server ist das nicht nötig.

## 2. Server anlegen

1. Unter **Servers** auf **Create Server** klicken.
2. Als Ort **Germany** wählen.
3. Den Typ **Starter** wählen, oder zum Ausprobieren den Demo-Server.
4. Später behalten: Beim Demo-Server auf den Countdown klicken und **Buy** wählen.

## 3. quittiert hinzufügen

1. Ein Projekt anlegen, etwa „Buchhaltung“, und darin **Deploy App** wählen.
2. Deinen Server auswählen, dann **Add service** und als Quelle **Registry**.
3. Diese Felder ausfüllen:

   | Feld | Eintrag |
   |---|---|
   | **Image URL** | `ghcr.io/dirkschmid/quittiert:latest` |
   | **Expose Service** | eingeschaltet, Protokoll **HTTP** |
   | **Health check route** | `/login` |
   | **Environment Variables** | Name `PORT`, Wert `3000` |
   | | Name `SETUP_CODE`, Wert: ein Einrichtungs-Code, den du dir ausdenkst, mindestens 8 Buchstaben oder Ziffern, etwa `SOMMER-RABE-42` |
   | **Service Name** | `quittiert` |

4. **Speicher anhängen, das ist wichtig:** Bei **Volumes** auf **Attach a Volume** klicken, **Create new Volume** wählen, als Name `quittiert-daten` und als Mount path `/app/storage` eintragen. Ohne diesen Speicher sind deine Daten beim nächsten Neustart weg.
5. **Add service** und **Deploy** klicken. Nach ein bis drei Minuten steht beim Dienst **Deploy successful**.

Abkürzung: Im Formular **Add service** gibt es ein Terminal-Symbol. Dort kannst du diesen Befehl einfügen, dann sind Image, Port und Speicher eingetragen. Den Einrichtungs-Code bei `SETUP_CODE` trägst du danach noch selbst ein. Prüf die Felder trotzdem mit der Tabelle oben.

```
docker run -p 3000:3000 -e PORT=3000 -v quittiert-daten:/app/storage ghcr.io/dirkschmid/quittiert:latest
```

## 4. quittiert einrichten

1. Beim Dienst **quittiert** steht deine Adresse, etwa `https://quittiert-ab12.sliplane.app`. Sie öffnen.
2. quittiert fragt nach einem **Einrichtungs-Code**. Er schützt deine neue Installation davor, dass jemand anderes sie zuerst einrichtet. Gib den Code ein, den du dir bei `SETUP_CODE` ausgedacht hast. Groß- und Kleinschreibung und Bindestriche spielen keine Rolle. Hast du keinen eingetragen, steht ein erzeugter Code im Dienst bei den **Logs**, in einer Zeile mit „Einrichtungs-Code“.
3. Ein **Passwort** festlegen, mindestens 12 Zeichen. Ein Satz aus mehreren Wörtern ist leicht zu merken und sicher.
4. Fertig. Die Übersicht zeigt **Erste Schritte**: Firmendaten, Steuern, Bankverbindung, Rechnungsvorlage, Sicherung. Willst du dich erst umsehen, lädt **Mit Beispieldaten starten** eine ausgedachte Firma, die du später mit einem Klick wieder entfernst.

Tipp: Die Adresse als Lesezeichen speichern und auf dem Handy zum Home-Bildschirm hinzufügen. Dann fotografierst du Belege direkt in quittiert.

## 5. Sicherung einrichten

Sliplane sichert den Speicher jeden Tag und hält die Sicherungen sieben Tage vor. Bei einer Datenbank, in die gerade geschrieben wird, kann so eine Sicherung aber unvollständig sein, und alles liegt beim selben Anbieter. Richte deshalb zusätzlich die Sicherung von quittiert ein:

- **Automatisch:** In quittiert unter *Einstellungen › Datensicherung & System* die **Sicherung nach Zeitplan** einrichten, etwa in eine Nextcloud per WebDAV oder in eine Hetzner Storage Box. Die Sicherung ist verschlüsselt. Einzelheiten in [`backup.md`](./backup.md).
- **Von Hand:** Ab und zu **Backup herunterladen** und die Datei auf deinem Rechner oder einem USB-Stick ablegen.

## 6. Neue Versionen

Gibt es eine neue Version, zeigt quittiert das unter *Einstellungen › Datensicherung & System*. Dann bei Sliplane den Dienst **quittiert** öffnen und **Redeploy** wählen. Vor dem Start der neuen Version sichert quittiert seine Datenbank selbst. Die App ist dabei ein paar Sekunden nicht erreichbar. Von allein aktualisiert sich nichts.

## Kündigen, ohne Daten zu verlieren

1. In quittiert **Backup herunterladen** und die Datei gut aufheben.
2. Bei Sliplane den **Server löschen**. Nur den Dienst zu löschen reicht nicht, der Server kostet sonst weiter. Mit dem Server sind auch der Speicher und die Sicherungen bei Sliplane gelöscht.

Mit der heruntergeladenen Sicherung kannst du quittiert jederzeit woanders weiter nutzen, siehe [Wiederherstellen](./backup.md#wiederherstellen).

## Andere Anbieter

quittiert läuft bei jedem Anbieter, der ein fertiges Docker-Image mit festem Speicher starten kann. Das braucht es:

| | |
|---|---|
| Image | `ghcr.io/dirkschmid/quittiert:latest` |
| Port | `3000` |
| Fester Speicher | eingehängt unter `/app/storage` |
| Arbeitsspeicher | mindestens 512 MB, besser 1 GB |
| Health Check | `/login` |

- **[Nodion](https://www.nodion.com)** aus Stuttgart, Rechenzentrum Frankfurt: günstiger, etwa 4 bis 5 € im Monat für 1 GB Arbeitsspeicher und Speicher. Eine Sicherung beim Anbieter ist nicht beschrieben, die Sicherung nach Zeitplan in quittiert ist dort Pflicht.
- **Bald vielleicht noch einfacher: [PikaPods](https://www.pikapods.com)** startet Open-Source-Apps mit einem Klick, mit Rechenzentrum in der EU, für wenige Euro im Monat. quittiert passt laut PikaPods zur Plattform, aufgenommen wird nach Nachfrage. [Stimm dort für quittiert ab](https://feedback.pikapods.com/posts/1306/quittiert-self-hosted-bookkeeping-for-freelancers-in-germany), wenn du es so nutzen möchtest.
- **Eigener Rechner, Server oder NAS:** [`selbst-hosten.md`](./selbst-hosten.md).

## Gut zu wissen

- **Eigene Adresse:** Im Dienst unter **Domains** mit **Add Domain** eine eigene Domain eintragen, etwa `buchhaltung.deine-firma.de`. Nötig ist das nicht.
- **Immer erreichbar:** Anders als die kostenlose Online-Demo schläft dein Dienst nicht ein.
- **Hilfe:** Hängst du an einer Stelle, schreib ein [Issue auf GitHub](https://github.com/dirkschmid/quittiert/issues). Schick dabei nie deinen Einrichtungs-Code, dein Passwort oder Daten aus deiner Buchhaltung mit.
