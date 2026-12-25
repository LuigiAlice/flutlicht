# Flutlicht weiterentwickeln

## Ziel für die nächste Version

Eine erste Partie auf dem Handy soll ohne Erklärung gelingen. Wer mit dem linken Daumen läuft, soll mit dem rechten passen, nach Ballverlust verteidigen und jederzeit erkennen, welche Figur er steuert. Dieselben Spielsituationen müssen mit Tastatur und Gamepad beherrschbar bleiben.

Der [Teststand](Teststand.md) dokumentiert emulierte Touch-Eingaben. Ob sich die Tasten auf echten Geräten gut erreichen lassen und die automatische Spielerwahl nachvollziehbar ist, bleibt offen. Deshalb beginnt der Plan mit kurzen, wiederholbaren Spielsituationen.

## Reihenfolge

| Priorität | Aufgaben | Ergebnis | Aufwand |
|---|---|---|---|
| 1 | T12–T14 | Touch, Kamera und Spielerwahl in einer Partie prüfen | Mittel |
| 2 | T15–T16 | Präzisere Pässe und abwechslungsreichere Gegner | Groß |
| 3 | T17 | Tore und entscheidende Szenen nachvollziehen | Mittel |
| 4 | T18–T19 | Mit dem Lieblingsverein eine Saison spielen | Groß |

Der Aufwand ist relativ geschätzt. Jede Aufgabe ist einzeln prüfbar. Die Reihenfolge ist eine Empfehlung, die Abhängigkeiten stehen im [Aufgabenregister](../project/tasks.json).

## 1 · Steuerung und Übersicht

**T12 · Touch im Spiel.** Heute heißt die Schusstaste auch in der Abwehr „Schuss“. Bei gegnerischem Besitz wechseln die Beschriftungen zu „Erobern“, „Stellen“, „Grätsche“ und „Torwart“. Tastenpositionen bleiben gleich. Beim Halten bleibt die begonnene Aktion erkennbar. Standards zeigen Touch-Befehle. Zwei Tastengrößen und eine spiegelbare Anordnung helfen bei unterschiedlichen Handgrößen.

**T13 · Kamera und Spielerwahl.** „Nah“, „Standard“ und „Weit“ als speicherbare Kamerastufen anbieten. Den Browser-Zoom unverändert lassen. Eine dezente zweite Markierung zeigt, wen die Wechseltaste auswählen würde. Nach einem Fehlpass darf die Auswahl nicht auf einem unerreichbaren Empfänger hängen bleiben. Testfälle sind Steilpass, abgefälschte Flanke, Abpraller und manueller Wechsel.

**T14 · Praxistest.** Auf Handy und Tablet jeweils im Hoch- und Querformat testen. Drei neue Personen spielen ohne Anleitung ein 3 gegen 3. Pro Person festhalten, ob Pass, Schuss, Verteidigen und Pause ohne Hilfe gelingen. Ziel sind drei abgeschlossene Partien ohne blockierte Eingabe. Bei Problemen zuerst die missverständliche Aktion verbessern. Ergebnisse auch für die passenden offenen Abnahmen T02–T05 verwenden.

## 2 · Zusammenspiel und Gegner

**T15 · Passspiel.** Im Training Richtung und Kraft beim Aufladen anzeigen. Identische Eingaben aus festgelegten Startpositionen mit und ohne Passhilfe vergleichen. Ein Pass in den Lauf soll den Empfänger vorwärtsführen. Ein Verteidiger im Passweg muss den Ball weiterhin abfangen können.

**T16 · Gegnerprofile.** Gegen dieselbe Aufstellung drei Varianten spielen lassen. Frühes Pressing soll den Ball weiter vorn angreifen, Konter sollen schneller Raum gewinnen und Ballbesitzteams häufiger sichere Anspielstationen wählen. Über je zehn identische Ausgangsszenen Pressinghöhe, Raumgewinn und Passwahl protokollieren. Spieltempo und physikalische Grenzen bleiben für beide Seiten gleich.

## 3 · Spielhöhepunkte

**T17 · Torwiederholung.** Die letzten sechs Sekunden aus einem begrenzten Speicher abspielen. Torschütze und Spielminute einblenden. Überspringen funktioniert per Touch, Tastatur und Controller. Wiederholung und Abbruch dürfen weder Spielzeit noch Spielstand verändern. Auf schwächeren Geräten muss die Funktion abschaltbar sein.

## 4 · Saisonmodus

**T18 · Mini-Liga.** Mit den acht vorhandenen Vereinen starten. Sieben Spieltage mit vier Begegnungen ergeben 28 Partien. Jede Paarung kommt einmal vor. Ergebnisse der übrigen Spiele simulieren, Tabelle nach Punkten, Tordifferenz und erzielten Toren sortieren. Saison und Pokal getrennt speichern. Ein Neuladen nach Abpfiff darf kein Ergebnis doppelt zählen.

**T19 · Vollständige Liga.** Nach erfolgreichem Durchlauf der Mini-Liga auf 20 Vereine mit Hin- und Rückrunde erweitern. Kader und Vereinszugehörigkeit für dieselbe Saison prüfen. Stabile Vereinskennungen und eine Migration schützen bestehende Spielstände. Der Acht-Team-Pokal bleibt separat spielbar.

## Prüfungen und Freigabe

Pro Änderung TypeScript-Prüfung, gezielte Tests und `npm run verify` ausführen. Für Spiel und Oberfläche zusätzlich den Chrome-Test starten. Die KI dokumentiert reproduzierbare Ergebnisse. Spielgefühl und echte Geräte bleiben Handprüfungen. Der zuvor übersprungene Dauerlasttest bleibt separat offen. Eine Veröffentlichung erfolgt nach Freigabe.
