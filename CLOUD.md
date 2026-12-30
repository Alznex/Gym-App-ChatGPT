# IronLog 0.3.3 auf GitHub Pages mit Supabase

Du kannst die App ohne Cloud weiterverwenden. Vor dem Update auf dem iPhone in **Einstellungen → Datensicherung → Lokales Backup exportieren** eine JSON-Datei sichern. Die installierte App und ihre Website-Daten behalten.

## Bereits erledigt

Das Projekt IronLog, die Tabelle ironlog_backups und die Zugriffsregeln sind eingerichtet. Die öffentliche Projektadresse und der Publishable Key stehen in cloud-config.js. Das SQL-Skript ist nur als Referenz enthalten. Kein weiteres Projekt erstellen.

## Google-Anmeldung einmalig einrichten

### 1. Google Auth Platform

Öffne [Google Cloud](https://console.cloud.google.com/auth/clients). Wähle ein eigenes Projekt für IronLog oder erstelle eines. Falls „Get started“ erscheint, richte Branding mit App-Name IronLog, Support-E-Mail und deiner Kontaktadresse ein. Für dein privates Google-Konto wähle External. Bei Testbetrieb füge unter Audience dein Google-Konto als Testnutzer hinzu. Für die Anmeldung genügen openid, E-Mail und Profil. Keine Drive- oder Gmail-Berechtigungen hinzufügen.

Erstelle unter Clients mit „Create client“ einen OAuth-Client vom Typ Web application. Name etwa IronLog Web.

**Authorized JavaScript origins** (ohne Pfad)

`https://alznex.github.io`

**Authorized redirect URIs** (Rückkehr von Google zu Supabase)

`https://tvzgaayvanegidoarabg.supabase.co/auth/v1/callback`

Erstelle den Client und bewahre die Client ID und das Client Secret sicher auf. Das Secret gehört nur in das Supabase-Dashboard. Niemals ins Repository oder in den Chat kopieren.

### 2. Supabase

Öffne [Sign In / Providers](https://supabase.com/dashboard/project/tvzgaayvanegidoarabg/auth/providers) und aktiviere Google. Trage Client ID und Client Secret ein, prüfe die angezeigte Callback URL gegen die obige Adresse und speichere. Die Registrierung neuer Benutzer muss für den ersten Login erlaubt sein. Keine E-Mail-Vorlage erforderlich.

Öffne [URL Configuration](https://supabase.com/dashboard/project/tvzgaayvanegidoarabg/auth/url-configuration). Setze die Site URL für dieses IronLog-Projekt und füge bei Redirect URLs dieselbe Adresse ein. Beachte den Schrägstrich am Ende.

`https://alznex.github.io/Gym-App-ChatGPT/`

Speichere die Änderungen. Nutze beim Test exakt diese URL. Der Google-Login verwendet PKCE. Die Anmeldung muss im selben Browserkontext abgeschlossen werden. Falls die installierte iPhone-App in Safari wechselt und die Anmeldung dort scheitert, behalte die installierte App und alle lokalen Daten. Exportiere zuerst dort ein Backup. Ein leerer Browserstand darf keine bestehende Cloud-Sicherung ersetzen.

## GitHub Pages aktualisieren

Ersetze am bisherigen Speicherort die Dateien durch den Inhalt von `ironlog-gym-app`. Die index.html bleibt auf derselben Ebene wie bisher. Nimm die neuen Dateien cloud.js und cloud-config.js mit. Die Ordner tests sowie SQL und Anleitung brauchst du auf dem Server nicht. Behalte deine ausgefüllte cloud-config.js bei späteren Updates.

Öffne IronLog online, schließe die App vollständig und öffne sie erneut. Unter **Einstellungen → Über IronLog** sollte 0.3.3 stehen. Wenn die alte Version erscheint, prüfe die GitHub-Pages-Veröffentlichung und lade erneut. Website-Daten nicht löschen. Nutze auf dem iPhone dieselbe installierte App, in der deine Trainings zu sehen sind.

## Erste Sicherung und Funktionstest

1. Prüfe auf dem bisherigen Gerät die Trainingshistorie. Öffne **Einstellungen → Cloud-Sicherung**, tippe auf **Mit Google anmelden** und wähle dein Konto.
2. Ist die Cloud leer, tippe auf **Erste Sicherung erstellen** und bestätige. Kontrolliere „Gesichert · Automatik aktiv“ und die Anzahl der Trainings. Im Table Editor sollte eine Zeile für dein Konto stehen.
3. Ändere offline z. B. die Pausenzeit. Gehe wieder online und lass die App geöffnet. Prüfe den neuen Zeitpunkt des Abgleichs. Bei Bedarf **Jetzt abgleichen** wählen.
4. Zum Gegencheck öffne die gleiche Adresse in einem zweiten Browser und melde dich mit demselben Google-Konto an. Wähle auf dem leeren Gerät **Cloud → Gerät wiederherstellen**. Prüfe Historie und Pausenzeit.

## Was wird synchronisiert?

Die App speichert lokal in IndexedDB mit localStorage als zweiter Kopie. Nach einer kurzen Ruhezeit, bei App-Start, Rückkehr zur App oder wiederhergestellter Verbindung prüft sie die Cloud. Bei geschlossener App läuft kein garantierter Hintergrunddienst. Vor einem Gerätewechsel den erfolgreichen Abgleich prüfen.

Gesichert wird der komplette Stand inklusive laufendem Workout, Trainingshistorie, Plänen, Übungen, Einstellungen und Körperdaten. Anmeldedaten werden getrennt im Browser gespeichert. Die Cloud-Daten sind für Projektadministratoren lesbar. Es gibt keine Ende-zu-Ende-Verschlüsselung. Verwende nur vertrauenswürdige Geräte und betreibe keine fremden Skripte unter derselben Web-Domain. Abmelden lässt die lokalen Daten auf dem Gerät.

- Bei einem abweichenden Cloud-Stand pausiert der Upload. Es gibt keine automatische Zusammenführung. Exportiere bei Änderungen auf zwei Geräten beide lokalen Stände vor deiner Entscheidung.
- **Cloud → Gerät** ersetzt den lokalen Stand und sichert vorher die bisherige Kopie auf dem Gerät. Diese lässt sich in der Cloud-Karte exportieren. Die App behält nur die letzte solche Kopie. Erst ein laufendes Training beenden.
- **Gerät → Cloud** ersetzt den Cloud-Stand. In der Tabelle bleibt bis zum nächsten Schreibvorgang die vorherige Fassung in previous_payload. Das ist kein dauerhaftes Archiv.
- Nach Import oder lokalem Zurücksetzen erneut anmelden. Die Cloud bleibt dabei erhalten. Vor einem Kontowechsel beachten, dass alle Konten im selben Browser dieselben lokalen Trainings sehen. Bei mehreren offenen Tabs nur in einem bearbeiten.
- Die SQL-Tabelle erlaubt bis zu 8 MiB je Datenstand. Bei Speicherfehlern zuerst lokal exportieren. Bei einer abgelaufenen Sitzung erneut anmelden.

## Tests und Dokumentation

Mit Node.js 20 oder neuer im Projektordner `node tests/cloud.cjs` ausführen. Die Tests verwenden simulierte Antworten und keine persönlichen Daten. Ob Google-Login, Datenbankrechte und Gerätezugriff funktionieren, lässt sich erst im eingerichteten Projekt prüfen.

[Google-Login mit Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
