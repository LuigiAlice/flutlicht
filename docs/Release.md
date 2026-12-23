# Release und Wiederherstellung

## Lokales Paket

```sh
npm run verify
npm run release:prepare
npm run release:verify
```

Der Vorbereitungsschritt baut die statische Webfassung und legt ein Archiv unter `artifacts/` ab. `artifacts/latest.json` verweist auf das zuletzt erstellte Archiv und enthält dessen SHA-256-Prüfsumme. Der Dateiname enthält eine Kennung des Inhalts. Ein vorhandenes Archiv mit derselben Kennung bleibt erhalten.

Im Archiv liegen `site/` für das Hosting, `source/` mit Projekt, Tests und Dokumentation sowie `release-manifest.json` mit Dateigrößen und Prüfsummen. Abhängigkeiten werden über die beiliegende Lockdatei installiert. `release:verify` prüft das Archiv, stellt es temporär wieder her und vergleicht den neu gebauten Webstand mit `site/`. Dafür werden eine installierte Node.js-Version, die Projektabhängigkeiten und das Kommando `tar` benötigt.

## Bereitstellung

Der Workflow `.github/workflows/pages.yml` prüft und veröffentlicht Builds vom Hauptzweig auf GitHub Pages. Dafür muss im Repository unter Pages die Quelle GitHub Actions ausgewählt sein.

Den Inhalt von `site/` auf einen statischen Webserver laden. JavaScript-Module müssen mit einem passenden JavaScript-Medientyp ausgeliefert werden. Für das Ladebudget sollte der Server gzip oder Brotli aktivieren. Vor einer öffentlichen Freigabe Hostingbedingungen und Rechte prüfen. Einen frischen Browser über den freigegebenen Link öffnen, Training und Partie starten sowie die lokale Speicherung prüfen.

## Rückkehr zu einer früheren Fassung

Das gewünschte Archiv und seine Prüfsumme getrennt sichern. Nach Prüfung des Archivs den Inhalt von `site/` erneut bereitstellen. Für den Quellstand `source/` wiederherstellen, darin `npm ci` ausführen und anschließend `npm run verify` starten. Archive und Prüfsummen zusätzlich außerhalb des Entwicklungsgeräts sichern. Prüfsummen erkennen Änderungen, bestätigen jedoch keine Herausgeberidentität.

Das lokale Archiv und seine Prüfsumme zusätzlich außerhalb des Entwicklungsgeräts sichern.
