# Entscheidungen

## D01 · TypeScript als Projektsprache

Anwendung, Simulation, Tests und Werkzeuge verwenden TypeScript mit strikter Prüfung. HTML, CSS und JSON bleiben deklarative Dateien. Der Build übersetzt die Anwendung in Browsermodule.

## D02 · Lokale 3D-Laufzeit

Die Konzeptmappe schlägt PlayCanvas vor. Für die unmittelbar startbare lokale Fassung wurde Three.js 0.180.0 als unveränderte, lizenzierte Laufzeit mitgeliefert. Dadurch benötigt das Spiel weder ein Editor-Konto noch einen Onlinezugang. Der genutzte Teil der API ist in einer eigenen Deklarationsdatei beschrieben.

## D03 · Lokale Simulation

Die Simulation verwendet feste Zeitschritte und trennt Spielregeln von Darstellung und Eingabe. Ein Server-Spielstand für Mehrspieler ist für diese Fassung nicht vorgesehen.

## D04 · Prozedurale Inhalte

Stadion, Figuren, Wappen und Töne werden aus Projektcode erzeugt. Dadurch sind keine externen Modell- oder Audiodateien erforderlich. Aufwendige Bewegungsanimationen und die spielerische Abnahme bleiben weitere Arbeit.

## D05 · KI-Projektführung

Das Aufgabenregister, die Agentenanweisungen und wiederholbare Prüfungen bilden die lokale Projektführung. Automatische CI-Prüfungen stehen als Workflow bereit. Der optionale Codex-Runner bearbeitet eine Aufgabe oder eine begrenzte Folge von Aufgaben. Eine dauerhaft laufende KI ist nicht eingerichtet.

## D06 · Tastaturbelegung

Die Standardbelegung orientiert sich am Tastaturmodus von FIFA/EA SPORTS FC. Die öffentlich zugängliche [EA-Übersicht](https://www.ea.com/games/ea-sports-fc/fc-26/accessibility?isLocalized=true) führt keine vollständige Einzeltastenbelegung auf. Die konkrete Belegung wird als eigene, frei änderbare Vorgabe geführt. Q startet bei Ballbesitz einen Mitspieler, mit Kurzpass läuft der Passgeber nach. Ohne eigenen Ballbesitz wechselt Q den Spieler. Unveränderte frühere Standardtasten werden beim Laden ersetzt. Individuelle Belegungen bleiben erhalten.

## D07 · Mannschaftsverhalten und Standards

Die Simulation berechnet die Positionen einer Mannschaft gemeinsam. Spielweise, Balllage und Gegnerlinie beeinflussen die Laufziele. Pressing und Absicherung erhalten getrennte Rollen. Standards haben eine feste Ballposition und eine eigene Aufstellung. Im Großfeld erfolgen vorgemerkte Wechsel bei Unterbrechungen.

## D08 · Lokale Wiederherstellung

Das Releasepaket enthält Webfassung, Quellprojekt und SHA-256-Prüfsummen. Eine lokale Prüfung stellt die Quelle in einem temporären Verzeichnis wieder her und vergleicht den neuen Build mit der Webfassung. Veröffentlichung und externe Sicherung bleiben eigenständige Schritte.

## D09 · Automatische Spielerwahl

Bei eigenem Ballbesitz übernimmt die Steuerung den Ballführer. Bei einem Pass bleibt der Empfänger ausgewählt. Bei gegnerischem Besitz oder einem freien Ball bewertet die Simulation die voraussichtliche Erreichbarkeit. Kurze Haltezeiten begrenzen schnelle Wechsel. Die Wechseltaste bleibt ohne eigenen Ballbesitz für die manuelle Auswahl verfügbar.

## D10 · Touch-Steuerung

Ein virtueller Stick und getrennte Aktionstasten liefern dieselben Eingaben wie Tastatur und Gamepad. Mehrere Finger können gleichzeitig laufen und eine Aktion laden. Sprint wird per Tipp umgeschaltet. Die Touch-Ansicht wird auf Geräten mit Touch automatisch aktiviert und lässt sich in den Einstellungen überschreiben. Im Hochformat erhält der Stick einen eigenen Bereich unter dem Spielfeld.

Touch-Gesten verändern die Browser-Skalierung nicht. Die Seite begrenzt den Viewport, erlaubt in Menüs weiterhin Scrollen und unterbindet Pinch-Gesten auch in Safari. Auswahlfelder verwenden auf Touch-Geräten eine Schriftgröße von mindestens 16 Pixeln.

## D11 · Spanische Mannschaften

Die 20 LaLiga-Vereine verwenden jeweils 14 ausgewählte Spieler der Saison 2025/26. Die Rückennummern sind spielintern vergeben. Die Vereinsreihenfolge der ersten acht Clubs bleibt erhalten, damit gespeicherte Pokale dieselben Mannschaften meinen. Die Rückennummer bestimmt den Namen im jeweiligen Kader, einschließlich der Ersatzspieler 12 bis 14. Quellen und Datenumfang sind in [LaLiga-Daten 2025/26](LaLiga-2025-26-Daten.md) dokumentiert.

Die Teilnehmer stammen aus der [offiziellen Saisonmeldung von LaLiga](https://www.laliga.com/en-US/news/key-insights-from-this-weeks-laliga-ea-sports-action). Namen und Vereinszugehörigkeit sind mit den archivierten [Kaderlisten der Saison 2025/26](https://www.footballsquads.co.uk/spain/2025-2026/spalali.htm) abgeglichen.

## D12 · Liga und Migration

Alle 20 Vereine können direkt die volle Saison starten. Für die ersten acht Vereine ist alternativ eine Mini-Liga mit einer einfachen Runde wählbar. Nach sieben Spieltagen sind alle 28 Paarungen einmal gespielt. Anschließend lassen sich die Ergebnisse in einen 20-Team-Spielplan mit Hin- und Rückrunde übernehmen. Im erweiterten Spielplan sind 38 Spieltage und 380 Begegnungen enthalten. Bereits gespeicherte Heim- und Auswärtsergebnisse werden anhand stabiler Vereinskennungen migriert. Der Pokalstand liegt in einem eigenen Schlüssel und bleibt getrennt.

Nicht vom Nutzer gespielte Ergebnisse entstehen deterministisch aus Saison, Spieltag und Begegnung. Dadurch bleiben sie nach einem Neuladen gleich und benötigen keinen Server. Tabelle, Spieltag und Ligastand liegen lokal im Browser.
