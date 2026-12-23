# KI-gestützter Arbeitsablauf

Das Projekt ist für die fortlaufende Bearbeitung durch KI-Agenten vorbereitet. `AGENTS.md` enthält die Arbeitsanweisungen. `project/tasks.json` ist die gemeinsame Quelle für Aufgaben, Abhängigkeiten und Nachweise.

## Arbeitszyklus

1. `npm run project -- next` ausführen und die Abnahmekriterien lesen.
2. Mit `npm run project -- start ID` die Aufgabe beginnen.
3. Änderungen in kleinen, nachvollziehbaren Schritten umsetzen und passende Tests ergänzen.
4. `npm run verify` ausführen. Für Änderungen an der Oberfläche `npm run test:browser` verwenden, wenn Chrome verfügbar ist.
5. Manuelle Prüfungen mit Browser, Gerät, Ergebnis und Beobachtungen in `docs/Teststand.md` festhalten.
6. Erst nach vollständiger Abnahme mit `npm run project -- done ID "Nachweis"` abschließen. Bei einer Blockade den Grund mit `npm run project -- block ID "Grund"` speichern.

Bei offenen Aufgaben liefert `next` zuerst eine laufende, danach eine startbereite Aufgabe. Die Reihenfolge folgt den Abhängigkeiten im Register. Abweichungen vom Konzept werden in `docs/Entscheidungen.md` festgehalten.

Mit `npm run project -- next --agent` werden Aufgaben mit `execution: "human"` übersprungen. Deren offene Handprüfung und bisherige Nachweise stehen im Feld `progress`. Ohne `execution` gilt eine Aufgabe als KI-bearbeitbar. Abhängigkeiten gelten für beide Arten. Der lokale Pokaltest ist unabhängig von der spielerischen Kleinfeldabnahme ausführbar.

## Übergabe

Eine Übergabe nennt Aufgaben-ID, geänderte Dateien, ausgeführte Befehle, Ergebnisse und offene Abnahmepunkte. Ein fehlgeschlagener oder nicht ausgeführter Test wird ausdrücklich genannt. Keine Zugangsdaten, privaten Browserprofile oder ungeprüften externen Assets übernehmen.

## Automatisierung

Die GitHub-Prüfung führt Typprüfung, Tests, Build und Browser-Smoke-Test aus. Sie wird nach Einrichtung eines GitHub-Repositories bei Änderungen und Pull Requests gestartet. Das Register kann lokal von einem Agenten gepflegt werden. Eine dauerhaft laufende KI oder ein externer Dienst ist nicht eingerichtet.

Der lokale Codex-Runner liest die nächste ausführbare KI-Aufgabe aus dem Register. `npm run ai:next` startet einen Lauf. `npm run ai:run` startet höchstens zehn aufeinanderfolgende Läufe und hält bei unveränderter nächster Aufgabe an. `--dry-run` zeigt den Auftrag ohne KI-Aufruf. Über `CODEX_BIN` kann ein anderer Codex-Programmpfad gesetzt werden.

Sind nur Handprüfungen oder von ihnen abhängige Aufgaben offen, startet der Runner keinen KI-Aufruf. Nach dokumentierter Abnahme kann er mit den dann verfügbaren Aufgaben fortfahren.

Der Runner verwendet die lokale Codex-Konfiguration mit Schreibzugriff auf den Arbeitsbereich. Der konfigurierte Anbieter kann Projektinhalte erhalten und Nutzungskosten verursachen. Die Befehle starten nur bei ausdrücklichem Aufruf. Es werden keine Zugangsdaten im Projekt gespeichert.

Für Safari steht auf macOS `npm run test:safari` zur Verfügung. Der Test benötigt die Safari-Einstellung „Allow remote automation“. Der Test ändert diese Einstellung nicht.

## Aufgabenvorlage

Eine neue Aufgabe enthält eine eindeutige ID, einen klaren Titel, erforderliche Vorgänger und konkrete Abnahmekriterien. Ein Nachweis gehört erst zur abgeschlossenen Aufgabe. Für technische Entscheidungen wird der Grund in `docs/Entscheidungen.md` ergänzt.
