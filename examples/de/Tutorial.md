# Einstieg in Rowdini

In etwa zehn Minuten prüfst du eine Tabelle mit zwölf Teilnehmern, behebst ihre Fehler und erzeugst daraus vier Textdateien. Namen, Rufnummern und Befehle sind erfunden.

| Datei | Inhalt |
| --- | --- |
| `Tabelle.csv` | Tabelle mit absichtlichen Fehlern |
| `Regeln.rowdini-rules.json` | Fünf Regelsätze |
| `Bausteine.rowdini-snippets.json` | Vier Vorlagen |
| `Fertig.rowdini.json` | Das fertige Projekt zum Vergleichen |

Wenn du nur schauen willst, öffne `Fertig.rowdini.json` über **Datei ▾ → Projekt öffnen …**.

## 1. Tabelle importieren

1. Wähle **Datei ▾ → Tabelle importieren …** und dann `Tabelle.csv`. Trennzeichen und Kodierung werden erkannt.
2. Klicke auf **Importieren**.

## 2. Regeln binden

Regeln stehen in benannten Regelsätzen, die keine Spaltennamen enthalten. Deshalb passen sie zu jeder Tabelle.

1. Klicke oben auf das Symbol **Regelsätze** (zwei Zeilen mit Haken und Kreuz), dann auf **Importieren …** und wähle `Regeln.rowdini-rules.json`.
2. Klicke bei einem Regelsatz auf **Bearbeiten** und hake unter **Gebunden an** seine Spalten an. Mit **← Alle Regelsätze** kommst du zurück zur Liste:

| Regelsatz | Spalten |
| --- | --- |
| Geräteart | Geraet |
| Kurzer Name | Nachname |
| Nur Ziffern | Gruppe |
| Pflichtfeld | Nachname, Standort |
| Rufnummer | Rufnummer |

„Pflichtfeld“ gehört jetzt zu zwei Spalten. Änderst du den Regelsatz, gilt das für beide.

Unten stehen jetzt 4 Fehler und 3 Warnungen. Fehler sperren die Ausgabe, Warnungen nicht.

## 3. Daten korrigieren

Mit **F8** springst du von Problem zu Problem. Die Liste **Probleme** nennt den Grund. Zum Ändern wählst du die Zelle aus und tippst.

| Zeile | Spalte | Bisher | Richtig |
| --- | --- | --- | --- |
| 3 | Rufnummer | `+49 221 4710102` | `492214710102` |
| 6 | Rufnummer | `492214710104` (doppelt) | `492214710105` |
| 8 | Nachname | `Weber; Vertrieb` | `Weber` |
| 10 | Gruppe | `zwei` | `1` |
| 12 | Geraet | `Tisch` | `Tischtelefon` |

Übrig bleibt ein Leerzeichen hinter „Ines“. Klicke dafür in der Liste **Probleme** auf **Leerzeichen am Rand entfernen**.

## 4. Erste Ausgabedatei

1. Klicke links auf `Ausgabe.txt`, ändere den Dateinamen in `Teilnehmer.txt` und klicke auf **Übernehmen**.
2. Wähle **Datei ▾ → Bausteine …**, klicke auf **Importieren …** und wähle `Bausteine.rowdini-snippets.json`.
3. Füge „Kopf“ und danach „Teilnehmer“ ein.
4. Lösche den leeren Block „Wiederholt“ über sein Menü **⋯**.

Klicke links auf „Teilnehmer“. Die Vorschau zeigt das Ergebnis für die gewählte Tabellenzeile.

| Schreibweise | Bedeutung |
| --- | --- |
| `%Vorname%` | Wert aus der Spalte „Vorname“ |
| `%Rufnummer[$-2,$]%` | die letzten drei Zeichen der Rufnummer |
| `/IF … /ELSE … /FI` | Text nur unter einer Bedingung |
| `//` | Kommentar, erscheint nicht in der Ausgabe |

## 5. Eine Datei je Standort

1. Klicke auf **+ Ausgabedatei** und danach auf den Namen der neuen Datei.
2. Trage als Dateinamen `Telefone-%Standort%.txt` ein und wähle unter **Aufteilen** „Eine Datei je Wert in ‚Standort‘“. Klicke auf **Übernehmen**.
3. Klicke auf den leeren Block „Wiederholt“ der neuen Datei. Das Fenster **Bausteine** fügt jetzt dort ein.
4. Füge „Standort-Kopf“ und „Telefon“ ein und lösche den leeren Block „Wiederholt“.

## 6. Ausgabe erzeugen

Klicke auf **Ausgabe erzeugen**. Es entstehen `Teilnehmer.txt`, `Telefone-Nord.txt`, `Telefone-Sued.txt` und `Telefone-West.txt`. **Alle als ZIP speichern** legt sie in einer Datei ab.

Mit **Strg+S** speicherst du das Projekt. Beim nächsten Mal importierst du nur eine neue Tabelle mit denselben Spaltennamen, Regeln und Vorlagen bleiben erhalten.
