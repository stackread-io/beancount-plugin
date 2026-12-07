# Arbeitsregeln für dieses Repository

## Zusammenfassungen

Schreibe jede Zusammenfassung an den Benutzer im Stil von ASD-STE100 (Simplified Technical
English), übertragen auf Deutsch:

- Schreibe kurze Sätze: Anweisungen höchstens 20 Wörter, Beschreibungen höchstens 25 Wörter.
- Schreibe einen Gedanken pro Satz.
- Schreibe im Aktiv. Schreibe Anweisungen im Imperativ.
- Verwende für eine Sache immer dasselbe Wort. Ein Wort hat nur eine Bedeutung.
- Verwende keine Füllwörter, keine Umgangssprache und keine Bilder.
- Schreibe Schritte als nummerierte Liste. Schreibe Ergebnisse als Aufzählung.
- Nenne Zahlen, Namen, Dateien und Befehle genau.
- Schreibe kurze Absätze mit höchstens sechs Sätzen.

## Aus Sicht des Benutzers prüfen

- Denke aus der Sicht des Benutzers. Teste genau den Weg, den der Benutzer geht.
- Prüfe jede Anleitung vor dem Senden: frischer Klon von GitHub, dieselben Befehle in derselben Reihenfolge.
- Prüfe das Ergebnis im Browser. Lies die Konsole. Fehler und Warnungen müssen fehlen.
- Teste den Entwicklungsmodus (`npm run dev`) und den Build (`npm run build`).
- Prüfe vor jedem Commit mit `git status --short --ignored`, dass Git keine benötigte Datei ignoriert.
- Prüfe jede gebaute Funktion mit einem echten Klick oder einer echten Eingabe.

## Arbeitsweise

- Lege zuerst einen Plan vor. Baue erst nach Zustimmung.
- Committe nur als `b0r1sp <b0r1sp@users.noreply.github.com>`.
- Schreibe keine Claude-Zeilen (Co-Authored-By, Claude-Session) in Commits.
- Schreibe keine persönlichen Daten in Commits. Das Repository ist öffentlich.
- Echte Buchdaten bleiben lokal. Beispiel: `plugin/report-ui-prototype/src/data/local.json` ist in `.gitignore`.
