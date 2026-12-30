# IronLog 0.5.0 auf GitHub Pages mit Supabase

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

Öffne IronLog online, schließe die App vollständig und öffne sie erneut. Unter **Einstellungen → Über IronLog** sollte 0.5.0 stehen. Wenn die alte Version erscheint, prüfe die GitHub-Pages-Veröffentlichung und lade erneut. Website-Daten nicht löschen. Nutze auf dem iPhone dieselbe installierte App, in der deine Trainings zu sehen sind.

## Erste Sicherung und Funktionstest

1. Prüfe auf dem bisherigen Gerät die Trainingshistorie. Öffne **Einstellungen → Cloud-Sicherung**, tippe auf **Mit Google anmelden** und wähle dein Konto.
2. Ist die Cloud leer, tippe auf **Erste Sicherung erstellen** und bestätige. Kontrolliere „Gesichert · Automatik aktiv“ und die Anzahl der Trainings. Im Table Editor sollte eine Zeile für dein Konto stehen.
3. Ändere offline z. B. die Pausenzeit. Gehe wieder online und lass die App geöffnet. Prüfe den neuen Zeitpunkt des Abgleichs. Bei Bedarf **Jetzt abgleichen** wählen.
4. Zum Gegencheck öffne die gleiche Adresse in einem zweiten Browser und melde dich mit demselben Google-Konto an. Wähle auf dem leeren Gerät **Cloud → Gerät wiederherstellen**. Prüfe Historie und Pausenzeit.

## Abgleich in 0.5.0

Der Hinweis auf der Startseite öffnet die Cloud-Einstellungen. Vor der Abmeldung prüft die App, ob der aktuelle Datenstand der zuletzt bestätigten Sicherung entspricht. Unfertige Planentwürfe liegen separat im lokalen Speicher. Speichere sie als Plan, bevor du das Gerät wechselst. Die drei letzten Sicherungsplätze werden auch bei Planänderungen, Trainingskorrekturen und Löschungen genutzt.

Lokale Profile bleiben je Google-Benutzer und für Gäste getrennt. Wer sich abmeldet, sieht das Gastprofil. Ab 0.4.1 fordert IronLog bei jeder neuen Google-Anmeldung die Kontoauswahl an. Das ist keine Verschlüsselung des Geräts. Lokale Daten bleiben im Browser erhalten. Das gilt auch für alte 0.3.3-Kopien. Am besten nur auf eigenen Geräten verwenden. Eine Sitzung wird lokal gespeichert und ist nicht im Trainingsexport enthalten.

Die App speichert zuerst lokal und prüft beim Öffnen, bei Rückkehr zur App, nach Änderungen und bei wiederhergestellter Internetverbindung den Serverstand. Ein Abgleich im Hintergrund bei geschlossener App ist nicht garantiert. Bei bekannter Revision genügen zunächst Metadaten. Unveränderte Stände werden nicht erneut hochgeladen. Bei Änderungen wird ein kompakter Gesamtstand ohne den eingebauten Übungskatalog übertragen. Das bestehende Limit von 8 MiB je Cloud-Stand gilt weiterhin. Projektadministratoren können die Daten lesen.

Automatisch zusammengeführt werden unabhängige abgeschlossene Trainings und Körpermessungen mit eigenen IDs aus einem zuvor synchronisierten Profil. Dazu müssen Pläne, eigene Übungen, Einstellungen und Ursprung übereinstimmen und es darf kein Workout laufen. Unvereinbare Änderungen derselben ID werden nicht zusammengeführt. Bei einer Erstverbindung oder widersprüchlichen Daten entscheidest du selbst. Unter „Wiederherstellung & Konflikte“ wird die Zielseite vollständig ersetzt. Vorher beide Stände sichern.

Zusätzlich zum Original vor 0.4.0 bleiben die letzten drei lokalen Sicherungen vor Import, Zurücksetzen, Wiederherstellung oder automatischer Zusammenführung unter Datensicherung erhalten. In der Cloud bleibt jeweils die vorherige Fassung im Feld previous_payload und lässt sich über die App exportieren. Lokales Zurücksetzen oder Importieren löscht die Cloud nicht. Die bisherige Freigabe zur automatischen Sicherung wird zurückgesetzt. Bei identischen Daten kann die App die Synchronisierung wieder aufnehmen.

[Google-Anmeldung bei Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
