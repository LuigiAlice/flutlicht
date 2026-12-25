# Flutlicht

Ein lokales 3D-Fußballspiel für den Browser mit Trainingsplatz, Schnellspiel, Pokal und einer lokalen Liga mit 20 [LaLiga-Vereinen](https://www.laliga.com/laliga-easports/clubes). Im Ligamenü kannst du mit jedem Verein direkt die volle Saison 2025/26 starten. Alternativ beginnst du mit einem der ersten acht Vereine in einer Mini-Liga und übernimmst ihre Ergebnisse nach sieben Spieltagen in die volle Liga. Für jeden Verein sind 14 ausgewählte Spielernamen hinterlegt. Rückennummern, Wappen und Trikots sind spielintern gestaltet. Die Simulation und alle eigenen Werkzeuge sind in TypeScript geschrieben.

Die Webfassung wird über [GitHub Pages](https://luigialice.github.io/flutlicht/) bereitgestellt.

## Start

Vorausgesetzt wird Node.js 22.6 oder neuer mit npm.

```sh
npm ci
npm run dev
```

Danach [http://127.0.0.1:5173](http://127.0.0.1:5173) öffnen. Für die 3D-Ansicht wird WebGL 2 benötigt. Der Server lauscht nur lokal.

## Spielen

| Aktion | Standard |
|---|---|
| Bewegen und zielen | Pfeiltasten |
| Sprint | E |
| Kurzpass oder stellen | S |
| Schuss oder Ball erobern | D |
| Steilpass oder Torwart herausrufen | W |
| Flanke oder Grätsche | A |
| Mitspieler starten / Spieler wechseln | Q |
| Pause | Esc |

Die Belegung orientiert sich am Tastaturmodus von FIFA/EA SPORTS FC. Eine vollständige offizielle Tastenliste für FC 26 wurde nicht bestätigt. Pass, Schuss und Flanke können für mehr Kraft gehalten werden. Tastaturbelegung, Passhilfe, Ton und Grafikqualität lassen sich im Menü ändern. Standard-Gamepads werden automatisch erkannt. Einstellungen, Pokal und Liga bleiben getrennt im lokalen Browserspeicher.

Auf Handy und Tablet erscheint während des Spiels automatisch die Touch-Steuerung. Links bewegt der Stick die Figur und zielt. Rechts hältst du die gewünschte Aktion für mehr Kraft und lässt sie zum Ausführen los. Sprint lässt sich antippen. Die Wechseltaste startet einen Lauf oder wechselt die Figur. Querformat bietet mehr Platz. Unter Einstellungen kannst du Touch ein- oder ausschalten. Bei schwacher Grafikleistung hilft die Qualitätsstufe „Reduziert“.

Pinch- und Doppeltipp-Zoom sind auf der Seite für Touch-Eingaben deaktiviert. Die Menüs lassen sich weiterhin scrollen.

Im Menü lässt sich die Spielweise wählen. Während einer Pause kannst du sie ändern. Im Großfeld können bis zu drei Wechsel für die nächste Unterbrechung vorgemerkt werden. Standards zeigen die passende Aktion direkt im Spielfeld an.

Im Ligamodus kannst du jeden Verein direkt in die doppelte Saison mit 20 Teams und 38 Spieltagen setzen. Alternativ spielst du zunächst eine einfache Runde mit acht Teams. Nach sieben Spieltagen kannst du die gespeicherten Ergebnisse in die volle Saison übernehmen. Die übrigen Partien werden reproduzierbar simuliert. Tabelle, Spieltag und Ergebnisse werden lokal gesichert.

Die Steuerung wechselt automatisch zum eigenen Ballführer, zum Passempfänger oder zum geeigneten Verteidiger. Der Marker zeigt die gesteuerte Figur. Ohne eigenen Ballbesitz kannst du mit Q auch manuell wechseln. Bei eigenem Ballbesitz startet Q einen Mitspieler. Q zusammen mit S lässt den Passgeber nachlaufen.

Die Stadionansicht nutzt die Fensterbreite. Über die Vollbildtaste oben rechts lässt sie sich auf den gesamten Bildschirm erweitern. Mit Esc lässt sich der Vollbildmodus verlassen.

## Prüfen und bauen

```sh
npm run check
npm run test
npm run build
npm run preview
```

`npm run verify` bündelt Typprüfung, Tests, Build, Ladebudget und Prüfung des Aufgabenregisters. `npm run test:browser` prüft die Oberfläche mit Chrome. Über `CHROME_PATH` lässt sich ein anderer Chrome-Pfad angeben. Der Test startet einen temporären lokalen Server und ein separates Browserprofil.

Mit `?diagnostics=1` an der lokalen Adresse lässt sich ein Bildzeitbericht als JSON speichern. Dort startet auch der geführte 20-Minuten-Test mit 3, 7 oder 11 Spielern pro Team. Der Test läuft mit KI-Mannschaften und endet automatisch. Ein unterbrochener Lauf wird im Bericht gekennzeichnet. Die Speichermessung ist verfügbar, sofern der Browser sie bereitstellt. `npm run budget` prüft die komprimierte Größe des Builds.

`npm run build` erzeugt eine statische Fassung in `dist/`. Sie kann auf einem statischen Webserver bereitgestellt werden. Der Workflow `pages.yml` veröffentlicht geprüfte Builds vom Hauptzweig auf GitHub Pages.

```sh
npm run release:prepare
npm run release:verify
```

Diese Befehle erstellen ein lokales Archiv mit Webfassung, Quellprojekt und Prüfsummen. Die Prüfung baut die Webfassung aus dem Archiv erneut. Details stehen in [Release und Wiederherstellung](docs/Release.md).

Mit `SMOKE_BUILD=1 npm run test:browser` wird der Build geprüft. Auf macOS steht zusätzlich `npm run test:safari` bereit. Safari muss dafür die WebDriver-Option „Allow remote automation“ erlauben.

## Projektführung mit KI

[AGENTS.md](AGENTS.md) ist der Einstieg für KI-Agenten. Das maschinenlesbare [Aufgabenregister](project/tasks.json) hält Status, Abhängigkeiten und Abnahmekriterien fest.

```sh
npm run project:status
npm run project -- next
```

Mit installiertem und eingerichteten Codex CLI kann ein Agent Aufgaben bearbeiten.

```sh
npm run ai:next -- --dry-run
npm run ai:next
npm run ai:run
```

`ai:next` startet einen Lauf für die nächste ausführbare KI-Aufgabe. `ai:run` bearbeitet bis zu zehn Aufgaben nacheinander und stoppt, sobald dieselbe Aufgabe offen bleibt. Aufgaben mit erforderlicher Handprüfung bleiben im Register sichtbar. Die Befehle nutzen den konfigurierten KI-Anbieter und können Nutzungskosten verursachen. Der Probelauf startet keinen Agenten.

[KI-Arbeitsablauf](docs/AI-Workflow.md), [Architektur](docs/Architektur.md), [Entscheidungen](docs/Entscheidungen.md), [LaLiga-Daten 2025/26](docs/LaLiga-2025-26-Daten.md) und [Teststand](docs/Teststand.md) beschreiben den aktuellen Stand. Die ursprüngliche Planung bleibt als Referenz erhalten.

## Weiterentwicklung

Der [Verbesserungsplan](docs/Verbesserungsplan.md) beschreibt die Aufgaben T12 bis T19 von der Touch-Steuerung bis zum Saisonmodus.

## Konzept

1. [Spielkonzept](01-Spielkonzept.md)
2. [Technik und Produktion](02-Technik.md)
3. [Entwicklungsplan](03-Meilensteine.md)
4. [Testplan und Entscheidungen](04-Testplan.md)

## Technik

Die 3D-Darstellung nutzt eine lokal mitgelieferte Three.js-Laufzeit. Spielfeld, Figuren, Wappen und Töne werden im Projekt erzeugt. Die Lizenz der Laufzeit liegt unter [vendor/THREE-LICENSE.txt](vendor/THREE-LICENSE.txt). Details zur Wahl der Technik stehen in den Entscheidungen.
