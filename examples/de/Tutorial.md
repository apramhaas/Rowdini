# Einstieg in Rowdini

In etwa zehn Minuten bereitest du die Switches für einen neuen Standort vor. Du prüfst eine Tabelle mit zwölf Ports, behebst ihre Fehler und erzeugst daraus eine Anschlussliste und für jeden der drei Switches eine Konfigurationsdatei.

Namen und Adressen sind erfunden. Die Befehle folgen der Schreibweise von Cisco IOS und sind auf das Nötigste gekürzt. Spiele sie nicht ungeprüft auf ein echtes Gerät.

| Datei | Inhalt |
| --- | --- |
| [`Tabelle.csv`](https://apramhaas.github.io/Rowdini/examples/download.html?de/Tabelle.csv) | Tabelle mit absichtlichen Fehlern |
| [`Regeln.rowdini-rules.json`](https://apramhaas.github.io/Rowdini/examples/download.html?de/Regeln.rowdini-rules.json) | Sechs Regelsätze |
| [`Bausteine.rowdini-snippets.json`](https://apramhaas.github.io/Rowdini/examples/download.html?de/Bausteine.rowdini-snippets.json) | Vier Vorlagen |
| [`Fertig.rowdini.json`](https://apramhaas.github.io/Rowdini/examples/download.html?de/Fertig.rowdini.json) | Das fertige Projekt zum Vergleichen |

Ein Klick auf eine Datei lädt sie herunter.

Wenn du nur schauen willst, öffne `Fertig.rowdini.json` über **Datei ▾ → Projekt öffnen …**.

## 1. Tabelle importieren

1. Wähle **Datei ▾ → Tabelle importieren …** und dann `Tabelle.csv`. Trennzeichen und Kodierung werden erkannt.
2. Klicke auf **Importieren**.

## 2. Regeln binden

Regeln stehen in benannten Regelsätzen, die zu keiner bestimmten Tabelle gehören. Erst durch das Binden legst du fest, welche Spalten sie prüfen.

1. Klicke oben auf das Symbol **Regelsätze** (zwei Zeilen mit Haken und Kreuz), dann auf **Importieren …** und wähle `Regeln.rowdini-rules.json`.
2. Klicke bei einem Regelsatz auf **Bearbeiten** und hake unter **Gebunden an** seine Spalten an. Mit **← Alle Regelsätze** kommst du zurück zur Liste:

| Regelsatz | Spalten |
| --- | --- |
| Beschreibung | Beschreibung |
| Hostname | Switch |
| IPv4-Adresse | MgmtIP |
| Pflichtfeld | Switch, MgmtIP, Port, Modus, Beschreibung |
| Portmodus | Modus |
| VLAN | VLAN |

„Pflichtfeld“ gehört jetzt zu fünf Spalten. Änderst du den Regelsatz, gilt das für alle.

Beim VLAN ist es anders: Nur Access-Ports brauchen eines, Trunk-Ports nicht. Im Regelsatz „VLAN“ hat die Regel **Pflichtfeld** deshalb unter **Hinweistext und Bedingung** die Bedingung `%Modus% == "Access"`.

Unten stehen jetzt 7 Fehler und 2 Warnungen. Fehler sperren die Ausgabe, Warnungen nicht.

## 3. Daten korrigieren

Mit **F8** springst du von Problem zu Problem. Die Liste **Probleme** nennt den Grund. Zum Ändern wählst du die Zelle aus und tippst.

| Zeile | Spalte | Bisher | Richtig |
| --- | --- | --- | --- |
| 3 | Switch | `sw_eg` | `sw-eg` |
| 6 | MgmtIP | `192.0.2` | `192.0.2.12` |
| 7 | VLAN | leer | `20` |
| 8 | Modus | `Trnk` | `Trunk` |
| 10 | Beschreibung | `Raum 202?` | `Raum 202` |

In den Zeilen 10 bis 12 fehlt der Port. Das geht ohne Tippen: Wähle in Zeile 9 die Zelle `Gi1/0/1` aus und ziehe das kleine Quadrat an ihrer Ecke bis Zeile 12 nach unten. Rowdini zählt weiter bis `Gi1/0/4`.

Übrig bleibt ein Leerzeichen hinter „Raum 201“. Klicke dafür in der Liste **Probleme** auf **Leerzeichen am Rand entfernen**.

## 4. Erste Ausgabedatei

Die erste Datei ist eine Liste für alle, die vor Ort die Kabel stecken.

1. Klicke links auf `Ausgabe.txt`, ändere den Dateinamen in `Anschlussliste.txt` und klicke auf **Übernehmen**.
2. Wähle **Datei ▾ → Bausteine …**, klicke auf **Importieren …** und wähle `Bausteine.rowdini-snippets.json`.
3. Füge „Kopf“ und danach „Anschluss“ ein.
4. Lösche den leeren Block „Wiederholt“ über sein Menü **⋯**.

Klicke links auf „Anschluss“. Die Vorschau zeigt das Ergebnis für die gewählte Tabellenzeile.

| Schreibweise | Bedeutung |
| --- | --- |
| `%Switch%` | Wert aus der Spalte „Switch“ |
| `%Port[6,$]%` | der Port ab dem siebten Zeichen, aus `Gi1/0/3` wird `3` |
| `/IF … /ELSE … /FI` | Text nur unter einer Bedingung |
| `//` | Kommentar, erscheint nicht in der Ausgabe |

## 5. Eine Datei je Switch

Jetzt kommen die Konfigurationen. Jeder Switch bekommt eine eigene Datei, die nur seine Ports enthält.

1. Klicke auf **+ Ausgabedatei** und danach auf den Namen der neuen Datei.
2. Trage als Dateinamen `%Switch%.cfg` ein und wähle unter **Aufteilen** „Eine Datei je Wert in ‚Switch‘“. Klicke auf **Übernehmen**.
3. Klicke auf den leeren Block „Wiederholt“ der neuen Datei. Das Fenster **Bausteine** fügt jetzt dort ein.
4. Füge „Switch-Kopf“ und „Port“ ein und lösche den leeren Block „Wiederholt“.

„Switch-Kopf“ ist ein Serienfeld. Es steht einmal in jeder Datei und trägt Hostname und Management-IP ein. „Port“ wiederholt sich für jede Zeile des Switches und schreibt für Access- und Trunk-Ports unterschiedliche Befehle.

## 6. Ausgabe erzeugen

Klicke auf **Ausgabe erzeugen**. Es entstehen `Anschlussliste.txt`, `sw-eg.cfg`, `sw-og1.cfg` und `sw-og2.cfg`. **Alle als ZIP speichern** legt sie in einer Datei ab.

Mit **Strg+S** speicherst du das Projekt. Beim nächsten Standort importierst du nur eine neue Tabelle mit denselben Spaltennamen, Regeln und Vorlagen bleiben erhalten.
