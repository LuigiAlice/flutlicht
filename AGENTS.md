# Flutlicht · Anweisungen für KI-Agenten

Flutlicht ist eine lokale 3D-Fußballsimulation für Desktop-, Handy- und Tablet-Browser. Eigener Anwendungscode, Tests und Werkzeuge werden in TypeScript gepflegt.

## Einstieg

1. Lies [README.md](README.md), [03-Meilensteine.md](03-Meilensteine.md) und [docs/Architektur.md](docs/Architektur.md).
2. Prüfe [project/tasks.json](project/tasks.json) mit `npm run project -- next` und den aktuellen Arbeitsstand. Bestehende Änderungen anderer Beteiligter bleiben erhalten.
3. Bearbeite die passende Aufgabe anhand ihrer Abnahmekriterien. Offene Produktentscheidungen und fehlende Messungen bleiben im Aufgabenregister sichtbar.
4. Führe `npm run verify` aus. Bei Änderungen am Spiel oder der Oberfläche zusätzlich `npm run test:browser`, sofern Chrome verfügbar ist.
5. Dokumentiere Ergebnis, Nachweis und verbleibende Arbeit. Schließe Aufgaben erst nach erfüllter Abnahme ab.

## Arbeitsweise

- Halte Simulation und Regeln in `src/simulation.ts` unabhängig von WebGL und DOM. Neue Regeln erhalten reproduzierbare Tests in `tests/`.
- Nutze die gemeinsamen Typen in `src/contracts.ts`. Vermeide `any`, unkontrollierte Typumwandlungen und handgeschriebene JavaScript-Dateien.
- Die Darstellung liegt in `src/stadium.ts`, Eingabe und Ton in `src/controls.ts`, die Oberfläche in `src/main.ts` und `src/style.css`.
- Verwende feste Simulationsschritte und behandle Neustarts, Pause, Halbzeit und Ende ausdrücklich.
- Ändere die kompilierten Dateien unter `vendor/` nur bei einem bewusst dokumentierten Versionswechsel. Prüfe Lizenz und den typisierten Ausschnitt in `vendor/three.module.min.d.ts`.
- Ergänze bei fremden Assets Herkunft und Lizenz in [docs/Assets.md](docs/Assets.md). Keine Zugangsdaten einchecken.
- Verwende keine erfundenen Messwerte. Browserleistung, Spielgefühl und Safari-Prüfungen brauchen tatsächliche Tests.
- Externe Veröffentlichung, kostenpflichtige Dienste und Änderungen an fremden Systemen erfolgen nur mit entsprechender Freigabe.

## Aufgabenregister

`npm run project -- status` zeigt alle Aufgaben. `npm run project -- next` nennt die nächste ausführbare Aufgabe. `npm run project -- next --agent` überspringt Aufgaben mit `execution: "human"`. Deren Handprüfung bleibt im Register offen.

- `npm run project -- start T03` startet eine Aufgabe mit erfüllten Abhängigkeiten.
- `npm run project -- block T03 "Grund"` dokumentiert eine Blockade.
- `npm run project -- done T03 "Nachweis"` führt die automatischen Prüfungen aus und speichert den Abnahmenachweis.

Die Beispiel-IDs sind durch die tatsächliche Aufgaben-ID zu ersetzen. Für neue Aufgaben ergänze das Register mit eindeutiger ID, Abhängigkeiten und prüfbaren Kriterien. [docs/AI-Workflow.md](docs/AI-Workflow.md) beschreibt Übergaben und Prüfungen.

Der optionale Codex-Runner ist über `npm run ai:next` oder `npm run ai:run` verfügbar. Innerhalb eines laufenden Agentenlaufs keinen weiteren Runner starten.

## Abschluss

Berichte knapp über Änderungen, ausgeführte Prüfungen und offene Punkte. Aktualisiere bei Architektur- oder Produktentscheidungen [docs/Entscheidungen.md](docs/Entscheidungen.md). Ein erfolgreicher Build allein erfüllt keine manuelle Spielabnahme.
