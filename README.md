# IronLog 0.5.0

## Update von 0.4.1

1. In der bisherigen App unter **Einstellungen → Datensicherung** ein JSON-Backup exportieren. Bei mehreren Konten die Sicherung pro Konto anlegen. Den letzten Abgleich prüfen.
2. ZIP entpacken und den gesamten Inhalt von **ironlog-gym-app** am bisherigen GitHub-Pages-Pfad veröffentlichen. Die Datei **index.html** bleibt auf der bisherigen Ebene. Auch **assets/demo**, beide Schriftdateien und ihre Lizenzen, **photos.js**, **tools.js**, **IMAGES.md** und **sw.js** übernehmen. Supabase und Google bleiben unverändert. Kein SQL erneut ausführen.
3. App mit Netz öffnen. Nach dem Laden die App vollständig schließen und wieder öffnen. In **Einstellungen → Über IronLog** auf **0.5.0** prüfen. Alle verwendeten Geräte aktualisieren. Website-Daten und installierte App behalten.
4. Eine neue Sicherung erst nach Prüfung der Historie bestätigen. Bei zwei unterschiedlichen Datenständen zuerst ein lokales Backup exportieren. Die Pfeilrichtung zeigt die Quelle und das Ziel. Das Ziel wird ersetzt.

## Was sich geändert hat

- Die Startseite zeigt den aktiven Plan oder die laufende Einheit mit Zeit. Das Logo führt zur Startseite. Die Anmeldung über Google bestimmt weiterhin das Konto.
- Unter Pläne kannst du einen Split auswählen und Tage kopieren. Pro Tag legst du Übungen, Satzzahl und Pausen fest. Bei der Übersicht entscheidest du, ob der Plan aktiv wird. Ohne aktiven Plan ist freies Training vorausgewählt.
- Unfertige Planentwürfe bleiben auf diesem Gerät im jeweiligen Konto. Sie sind vom Cloud- und JSON-Backup ausgenommen. Erst nach dem Speichern ist der Plan Teil der Sicherungen.
- Das Sternsymbol merkt Favoriten. Die letzten fünf abgeschlossenen Trainings bestimmen die zuletzt verwendeten Übungen. Die Filter lassen sich miteinander kombinieren. Die Details zeigen Alternativen für dieselbe Muskelgruppe. 47 Übungen enthalten ein Bild. Die Quellen stehen in IMAGES.md.
- Über den Übungsnamen klappst du die Sätze ein. Die Gewichtstasten ändern um 2,5 kg oder 5 lb. Beim letzten Satz einer Übung entfernst du bei Bedarf die ganze Übung. Rückgängig gilt für das aktuelle geöffnete Training bis zum Neuladen. Über die Pfeiltaste mit Sekundenangabe startest du genau die Pause der jeweiligen Übung.
- Unter Letzte Workouts oder Historie kannst du Gewichte, Wiederholungen und Haken abgeschlossener Sätze korrigieren. Die App berechnet das Volumen neu und legt vor der Korrektur einen lokalen Sicherungsstand an.
- Die Statistik vergleicht die bisherige Woche mit der gesamten Vorwoche. Ohne Ausgangswert steht dort ein Strich. Die Frequenz zählt Einheiten je sieben Tage, mindestens eine Woche als Nenner. Bei Gesamt beginnt der Zeitraum am ersten Training. Für das geschätzte 1RM verwendet die App bei einer Wiederholung das tatsächliche Gewicht und bei 2–10 Wiederholungen Gewicht × (1 + Wiederholungen / 30). Der Planvergleich verwendet das höchste Arbeitsgewicht der ersten und letzten Einheit mit der ausgewählten Übung im Zeitraum. Alte Daten ohne Plan-ID können nur nach Namen gruppiert werden.
- Im Trainingsplan bleibt die Trennung von Konten und Versionen erhalten. Aus einem früheren Plan wiederhergestellte Versionen bekommen eine neue Versionsnummer. Die Beispielvorlage für neue Nutzer ordnet die zweite Armübung am Push-Tag dem Trizeps zu. Bereits gespeicherte Pläne bleiben erhalten.


## Update von 0.4.0

Den Ordnerinhalt am bisherigen Pfad veröffentlichen. Die App online öffnen, vollständig schließen und erneut öffnen. Die lokalen Profile und die Supabase-Konfiguration bleiben erhalten. Keine Website-Daten löschen.

Unter **Einstellungen → Cloud-Sicherung → Abmelden** ins Gastprofil wechseln. Bei **Mit Google anmelden** fordert IronLog jetzt die Kontoauswahl an. Um zum bisherigen Profil zurückzukehren, erneut abmelden und das ursprüngliche Google-Konto wählen.

## Update von 0.3.3

1. Auf dem bisherigen Gerät unter **Einstellungen → Datensicherung** ein JSON-Backup exportieren. Überprüfe, dass die Historie zu deinem Google-Konto gehört. Alte Versionen hatten nur einen gemeinsamen Gerätestand. Eine automatische Zuordnung einzelner Trainings zu früheren Konten ist daher nicht möglich.
2. Andere IronLog-Tabs schließen, Training möglichst beenden und vor dem Wechsel den letzten Abgleich prüfen. Die installierte App und die Website-Daten behalten.
3. Den gesamten Inhalt des entpackten Ordners ironlog-gym-app am bisherigen GitHub-Pages-Pfad veröffentlichen. Die index.html bleibt auf derselben Ebene. Alle neuen JS-Dateien, die XML-Datei, Manifest, Styles und assets werden benötigt. cloud-config.js enthält die bisherigen öffentlichen Projektwerte. SQL nicht erneut ausführen.
4. App online öffnen, vollständig schließen und wieder öffnen. Unter **Einstellungen → Über IronLog** auf 0.5.0 prüfen. Alle weiteren Geräte vor dem nächsten Abgleich aktualisieren.
5. Beim ersten Start ab 0.4.0 auf jedem Gerät wird der bisherige Stand dem dort angemeldeten Konto zugeordnet, ohne Anmeldung dem Gastprofil. Bei Gastdaten das exportierte Backup nach dem Anmelden nur in ein leeres Profil importieren. Ein Import ersetzt den gewählten lokalen Stand. Vorhandene Stände auf beiden Seiten vor manueller Auswahl sichern.
6. Unter **Einstellungen → Datensicherung → Lokale Sicherungen** lässt sich der ursprüngliche Gerätestand exportieren. Er bleibt zusätzlich zur aktuellen Fassung erhalten. Der ursprüngliche Stand kann mit 0.3.3 geöffnet werden. Für 0.4.0 gilt das neue Datenformat 3. Keine neueren Backups mit alten App-Versionen öffnen.

## Zählweise

Nur erledigte Sätze mit positiven Wiederholungen zählen zu Volumen, Muskelverteilung und Kraftverlauf. Nicht abgehakte Vorschläge bleiben mit einem Strich in den Details erhalten. Alte Sätze ohne Hakenfeld gelten bei positiven Wiederholungen als erledigt. Frühere Trainings bleiben auch dann im Kalender, wenn sie nach der Korrektur kein Volumen haben. Ihr ursprünglicher Aufwand lässt sich ohne Haken nicht zuverlässig rekonstruieren.

Das Volumen ist die Summe aus eingegebenem Gewicht in kg mal Wiederholungen. Bei Körpergewicht zählt nur eingegebenes Zusatzgewicht. Beim höchsten Gewicht gewinnt bei Gleichstand der Satz mit den meisten Wiederholungen. Bestleistungen zählen neue persönliche Gewichtsrekorde im Zeitraum. Die Vergleichsbasis umfasst die gesamte frühere Historie.

## Bedienung

- Das Logo oben links öffnet die Startseite. Das Profil zeigt Kontodaten und den aktiven Plan.
- Beim Hinzufügen von Übungen erkennt die App Push, Pull, Beine, Oberkörper und Unterkörper anhand des Trainingstags. Über „Alle Übungen“ bleibt der gesamte Katalog zugänglich.
- Der Timer läuft manuell. Nach Sperren oder Neuladen berechnet er die Restzeit anhand der gespeicherten Endzeit. Ein Signal bei gesperrtem Telefon ist nicht garantiert.
- Ein anderer Tab mit neueren Änderungen sperrt den alten Stand. Bei Speicherausfall kannst du das Training erneut speichern oder den Entwurf exportieren.
- Trainingsdaten liegen vorrangig in IndexedDB. Falls die API fehlt, nutzt die App localStorage mit Web Locks. Bei einem Fehler beim Öffnen einer vorhandenen Datenbank gibt es keinen stillen Wechsel auf einen möglicherweise veralteten Stand.
- Konto- und Cloud-Verhalten siehe CLOUD.md.

## Code und Prüfungen

Klassische getrennte Skripte ohne Build-Schritt. Die Reihenfolge steht in index.html. model.js validiert die Daten, storage.js verwaltet lokale Profile, cloud.js den Abgleich. Der Katalog verwendet stabile IDs. Frühere Verweise auf ex-extra-66 und ex-extra-120 werden auf ex-extra-70 und ex-extra-16 umgeleitet.

Im Projektordner mit Node.js 22 oder neuer ausführen

    node tests/regression.cjs
    node tests/cloud.cjs
    node tests/profile.cjs

Die Tests simulieren DOM, Speicher und Netzwerk. Für die Prüfung auf dem echten Gerät die App einmal online öffnen. Anschließend im Flugmodus ein Training starten, den Timer laufen lassen, das Gerät sperren und wieder entsperren. Einen Satz abschließen, App neu öffnen und die Historie kontrollieren. Online wieder verbinden und den Status unter Cloud-Sicherung prüfen.

Der optionale mobile Browsertest benötigt Python und Playwright mit installiertem Browser. Er startet einen temporären lokalen Server und nutzt einen eigenen Browserkontext. Die App selbst braucht keine Entwicklungsabhängigkeiten.

    python tests/mobile.py 390
    ENGINE=webkit python tests/mobile.py 393

Chromium nutzt die Offline-Simulation, für WebKit wird der lokale Server abgeschaltet. Die Tests simulieren Touch-Eingaben und legen Screenshots im temporären Verzeichnis ab.
