# Rowdini-Hilfe

[English version](../en/Help.md) · [Programm öffnen](https://apramhaas.github.io/Rowdini/) · [Tutorial](../../examples/de/Tutorial.md)

Diese Seite erklärt, wie Rowdini aufgebaut ist und wie die Teile zusammenspielen. Wenn du lieber gleich etwas ausprobierst, beginne mit dem [Tutorial](../../examples/de/Tutorial.md).

- [Das Konzept](#das-konzept)
- [Projekte und Ausgabedateien anlegen](#projekte-und-ausgabedateien-anlegen)
- [Daten verwalten](#daten-verwalten)
- [Regeln](#regeln)
- [Makro-Editor](#makro-editor)
- [Entscheidungen mit /IF](#entscheidungen-mit-if)
- [Bausteine](#bausteine)
- [Ausgabe erzeugen](#ausgabe-erzeugen)
- [Import und Export](#import-und-export)
- [Ohne Internet verwenden](#ohne-internet-verwenden)
- [Tastenkürzel](#tastenkürzel)
- [Weitere Ideen](#weitere-ideen)

## Das Konzept

Rowdini füllt Textvorlagen mit den Daten einer Tabelle, ähnlich wie ein Serienbrief. Heraus kommen Skripte, Konfigurationsdateien oder Listen. Bevor etwas geschrieben wird, prüfen Regeln die Daten.

Ein Beispiel begleitet dich durch diese Hilfe: Ein neuer Standort bekommt mehrere Netzwerk-Switches. In der Tabelle steht je Port eine Zeile mit Switch, Management-IP, Port, Modus, VLAN und Beschreibung. Rowdini macht daraus für jeden Switch eine Konfigurationsdatei. Die Befehle folgen der Schreibweise von Cisco IOS. Du musst sie nicht kennen, denn Rowdini schreibt jeden beliebigen Text.

```mermaid
flowchart LR
  T[Tabelle] --> R{Regeln}
  R -- Fehler --> K[Daten korrigieren]
  K --> T
  R -- in Ordnung --> V[Vorlagen]
  B[Bausteine] -.-> V
  V --> A[Ausgabedateien]
```

![Oben die Tabelle, unten links die Ausgabedateien, in der Mitte der Makro-Editor, rechts die Vorschau](uebersicht.png)

| Begriff | Bedeutung |
| --- | --- |
| Projekt | Alles zusammen: Tabelle, gebundene Regelsätze und Ausgabedateien mit ihren Vorlagen. Es wird als eine Datei gespeichert. |
| Tabelle | Deine Daten. Jede Spalte ist in den Vorlagen als Variable verfügbar. |
| Ausgabedatei | Eine Textdatei, die Rowdini erzeugt. Sie besteht aus einem oder mehreren Blöcken. |
| Block | Ein Stück Vorlage, das Makro. Seine Art bestimmt, wie oft es geschrieben wird. |
| Baustein | Ein Block, den du für andere Projekte aufhebst. |
| Regelsatz | Benannte Prüfregeln, die du an beliebig viele Spalten bindest. |

Das Programm läuft vollständig im Browser. Tabellen und Vorlagen verlassen deinen Rechner nicht.

Oben rechts öffnet das eingekreiste Fragezeichen diese Hilfe. Mond und Sonne daneben schalten zwischen heller und dunkler Ansicht um, und der Browser merkt sich deine Wahl. Solange du nichts umschaltest, richtet sich Rowdini nach deinem System.

## Projekte und Ausgabedateien anlegen

### Projekt

Ein leeres Projekt ist beim Start schon da. Seine Tabelle hat eine Spalte und keine Zeilen. Ein weiteres legst du mit **Datei ▾ → Neues Projekt** an. Den Namen änderst du mit **Datei ▾ → Projekt umbenennen …**. Er wird auch zum Dateinamen beim Speichern.

> [!IMPORTANT]
> Speichere dein Projekt mit **Strg+S** als Datei. Der Browser merkt sich den Stand nur, solange der Tab offen ist. Schließt du den Tab mit ungespeicherten Änderungen, fragt der Browser vorher nach.

### Ausgabedatei

1. Klicke links unten auf **+ Ausgabedatei**.
2. Klicke auf den Namen der neuen Datei. Es öffnen sich die Eigenschaften.
3. Trage den Dateinamen mit Endung ein, zum Beispiel `Anschlussliste.txt`, und klicke auf **Übernehmen**.

| Eigenschaft | Bedeutung |
| --- | --- |
| **Dateiname** | Name der erzeugten Datei. Bei einer aufgeteilten Datei darf er Variablen enthalten. Zeichen, die in Dateinamen nicht erlaubt sind, ersetzt Rowdini durch `_`: Aus `Gi1/0/1` wird `Gi1_0_1`. |
| **Aufteilen** | Eine einzige Datei oder eine Datei je Wert einer Spalte |
| **Kodierung** | UTF-8, UTF-8 mit BOM, UTF-16 LE oder Windows-1252 (ANSI) |
| **Zeilenende** | LF für Linux, CRLF für Windows |

### Eine Datei je Wert

Mit **Aufteilen** entsteht aus einer Vorlage eine ganze Serie. Wählst du die Spalte „Switch“ und den Dateinamen `%Switch%.cfg`, erhältst du `sw-eg.cfg`, `sw-og1.cfg` und so weiter. Jede Datei enthält nur die Ports ihres Switches. Ohne Variable im Dateinamen werden die Dateien durchnummeriert. Zeilen ohne Wert in dieser Spalte kommen in keine Datei, Rowdini warnt dich davor.

### Blöcke

Über das Menü **⋯** einer Ausgabedatei fügst du Blöcke hinzu. Sie werden von oben nach unten geschrieben.

| Art | Wird geschrieben | Typischer Zweck |
| --- | --- | --- |
| Einfach | einmal je Datei, genau so wie eingegeben | Kopf- und Fußzeilen |
| Wiederholt | einmal für jede Tabellenzeile | die Befehle für jeden Port |
| Serienfeld | einmal je Datei einer Serie, mit den Werten der ersten Zeile dieser Datei | Hostname und Management-IP des Switches |

In einem einfachen Block werden Variablen, Bedingungen und Kommentare **nicht** ausgewertet. Ein Serienfeld gibt es nur in aufgeteilten Dateien.

Das Menü **⋯** eines Blocks ändert Name, Art und Reihenfolge oder löscht ihn.

## Daten verwalten

Die Tabelle lässt sich ähnlich wie Excel bedienen.

| Aufgabe | So geht es |
| --- | --- |
| Zelle ändern | Auswählen und tippen ersetzt den Inhalt. **F2** bearbeitet ihn, mit dem Cursor am Ende. **Enter**, **Tab** oder ein Klick daneben übernimmt den Wert, **Esc** verwirft ihn. |
| Aus Excel übernehmen | Bereich in Excel kopieren, Zielzelle auswählen, **Strg+V**. Fehlende Zeilen und Spalten entstehen von selbst. Hat die Tabelle noch keine Zeilen, genügt **Strg+V**. |
| Zeile oder Spalte anfügen | Symbole in der Werkzeugleiste |
| Zeilen einfügen oder löschen | Rechtsklick auf die Zeile, auch für mehrere ausgewählte Zeilen |
| Spalte umbenennen, einfügen, verschieben, löschen | Menü **⋯** im Spaltenkopf |
| Sortieren | Klick auf den Spaltenkopf, ein zweiter Klick dreht die Richtung um. Mit Umschalt+Klick kommen weitere Spalten dazu. |
| Suchen und ersetzen | **Strg+F** oder die Lupe in der Werkzeugleiste, siehe unten |
| Reihe ausfüllen | Das kleine Quadrat an der Ecke der Auswahl ziehen, siehe unten |
| Alle Zeilen löschen | **Datei ▾ → Alle Tabellenzeilen löschen**. Spalten und Regeln bleiben. |
| Rückgängig machen | **Strg+Z**, wiederholen mit **Strg+Y** |

Gut zu wissen:

- Spaltennamen bestehen aus Buchstaben, Ziffern, `_` und `-`. Andere Zeichen ersetzt Rowdini durch `_`.
- Benennst du eine Spalte um, passt Rowdini die Variablen in Vorlagen, Dateinamen und Regelbedingungen des Projekts an.
- Sortieren ändert die Reihenfolge der Zeilen wirklich, also auch die in der Ausgabe.

### Suchen und ersetzen

**Strg+F** öffnet die Suche über der Tabelle, **Strg+H** springt gleich zum Feld **Ersetzen durch**. Alle Treffer sind farbig hinterlegt. **Enter** geht zum nächsten, **Umschalt+Enter** zum vorigen, **Esc** schließt die Suche und wählt die gefundene Zelle aus.

- **Ersetzen** ändert den umrandeten Treffer und geht zum nächsten. **Alle ersetzen** ändert alle auf einmal, ein einziges **Strg+Z** macht das rückgängig.
- Mit der Auswahl **Alle Spalten** begrenzt du die Suche auf eine Spalte. **Ganze Zelle** findet nur Zellen, die genau aus dem Suchtext bestehen.
- Zeigt die Tabelle nur Zeilen mit Problemen, gilt die Suche nur für diese Zeilen.

Im Makro-Editor öffnet **Strg+F** die Suche des Browsers.

### Reihen ausfüllen

Ziehe das kleine Quadrat an der Ecke der ausgewählten Zelle nach unten. Die Zahl am Ende zählt dabei hoch:

| Ausgewählt | Ergibt |
| --- | --- |
| `Port01` | `Port02`, `Port03`, `Port04` |
| `Gi1/0/9` | `Gi1/0/10`, `Gi1/0/11` |
| `10.0.0.254` | `10.0.0.255`, `10.0.1.0` |
| `10` und `20` | `30`, `40`, `50` |
| `Access` | `Access`, `Access` |

Hältst du beim Ziehen **Strg** gedrückt, wird nur kopiert. Es geht auch nach oben und zur Seite.

## Regeln

Regeln finden Fehler in den Daten, bevor sie in einer Datei landen. Sie stehen in Regelsätzen. Ein Regelsatz gehört zu keiner bestimmten Tabelle, du kannst ihn überall wiederverwenden. Du kannst ihn an mehrere Spalten binden, und eine Spalte kann mehrere Regelsätze haben.

![Fenster Regelsätze mit einem geöffneten Regelsatz](regeln.png)

### Regelsatz anlegen und binden

1. Klicke in der Werkzeugleiste auf das Symbol **Regelsätze** (zwei Zeilen mit Haken und Kreuz) und dann auf **+ Neuer Regelsatz**.
2. Gib einen Namen ein und füge mit **+ Regel hinzufügen …** Regeln hinzu.
3. Hake unter **Gebunden an** die Spalten an, für die der Regelsatz gilt.

Entfernst du einen Haken, ist die Spalte nicht mehr gebunden. Der Regelsatz bleibt erhalten. Einen vorhandenen Regelsatz öffnest du mit **Bearbeiten** oder über das Menü **⋯** einer Spalte, an die er gebunden ist.

Eine Änderung an einem Regelsatz gilt für alle Spalten, an die er gebunden ist.

### Regelarten

| Regel | Prüft |
| --- | --- |
| **Pflichtfeld** | Die Zelle darf nicht leer sein. |
| **Zeichenart** | Nur Ziffern, nur Buchstaben oder beides, dazu einzelne weitere Zeichen |
| **Verbotene Zeichen** | Bestimmte Zeichen dürfen nicht vorkommen, auf Wunsch auch Umlaute und ß. |
| **Länge** | Kleinste und größte Anzahl Zeichen |
| **Wertebereich** | Zahl zwischen Minimum und Maximum |
| **Erlaubte Werte** | Nur Werte aus deiner Liste |
| **Eindeutig** | Jeder Wert darf in der Spalte nur einmal vorkommen. |
| **Format** | IPv4-Adresse, MAC-Adresse, Hostname oder E.164-Rufnummer |
| **Muster** | Der ganze Wert muss zu einem regulären Ausdruck passen, zum Beispiel `Gi1/0/\d{1,2}`. |

Leere Zellen beanstandet nur **Pflichtfeld**. Leerzeichen am Anfang oder Ende einer Zelle meldet Rowdini immer, auch ohne Regel.

### Warnung oder Fehler

Jede Regel ist zuerst eine **Warnung**. Sie weist dich hin, hindert dich aber nicht. Stellst du sie auf **Fehler**, sperrt sie die Ausgabe, bis die Daten stimmen.

### Hinweistext und Bedingung

Unter **Hinweistext und Bedingung** ersetzt du die Meldung durch einen eigenen Text. Mit **Nur prüfen, wenn** gilt die Regel nur für passende Zeilen. Die Schreibweise ist dieselbe wie bei [/IF](#entscheidungen-mit-if), nur ohne das `/IF`:

```text
%Modus% == "Access"
```

Mit dieser Bedingung ist das VLAN zum Beispiel nur bei Access-Ports ein Pflichtfeld. Eine Bedingung nennt eine Spalte. Der Regelsatz passt dann nur zu Tabellen, in denen es sie gibt.

### Probleme beheben

Betroffene Zellen sind farbig hinterlegt. **F8** springt zum nächsten Problem. Die Liste **Probleme** nennt den Grund, ein Klick darauf führt zur Zelle. **Nur Zeilen mit Problemen** in der Statusleiste blendet alles andere aus.

### Sammlung und Projekt

Deine Regelsätze liegen in einer Sammlung im Browser und stehen in allen Projekten zur Auswahl. Beim Binden kommt eine Kopie ins Projekt, damit die Projektdatei auch bei anderen vollständig ist. Unterscheiden sich beide Fassungen, überschreibt Rowdini nichts von selbst. Im geöffneten Regelsatz entscheidest du dann zwischen **In die Sammlung übernehmen** und **Fassung der Sammlung verwenden**.

## Makro-Editor

Klicke links auf einen Block, um seine Vorlage zu bearbeiten. Variablen, Bedingungen und Kommentare sind farbig, Fehler unterstrichen. Nach `%` schlägt der Editor die Spalten vor, nach `/` am Zeilenanfang die Befehle. Die **Vorschau** zeigt sofort das Ergebnis für die ausgewählte Tabellenzeile.

![Vorlage mit einer Bedingung, daneben die Vorschau](makro-editor.png)

| Schreibweise | Bedeutung |
| --- | --- |
| `%Port%` | Wert der Spalte „Port“. Groß- und Kleinschreibung zählt. |
| `%Port[0,1]%` | Teil des Werts, siehe unten |
| `%%` | Ein Prozentzeichen |
| `// Text` | Kommentar, erscheint nicht in der Ausgabe. Er beginnt am Zeilenanfang oder nach einem Leerzeichen, `http://` ist also kein Kommentar. |
| `\//` | Zwei Schrägstriche, die in der Ausgabe stehen sollen |
| `/IF`, `/ELSE`, `/FI` | [Entscheidungen](#entscheidungen-mit-if) |

### Teil eines Werts

In eckigen Klammern stehen die erste und die letzte Stelle. Beide gehören dazu. Gezählt wird ab 0, `$` ist die letzte Stelle. Beispiele für den Port `Gi1/0/24`:

| Schreibweise | Ergebnis | Bedeutung |
| --- | --- | --- |
| `%Port[0,1]%` | `Gi` | die ersten zwei Zeichen |
| `%Port[2,4]%` | `1/0` | das dritte bis fünfte Zeichen |
| `%Port[6,$]%` | `24` | alles ab dem siebten Zeichen, hier die Portnummer |
| `%Port[$-3,$]%` | `0/24` | die letzten vier Zeichen |

## Entscheidungen mit /IF

Mit `/IF` schreibst du Text nur dann, wenn eine Bedingung zutrifft. `/ELSE` leitet den anderen Fall ein und darf fehlen. `/FI` beendet die Entscheidung. Jeder der drei Befehle steht in einer eigenen Zeile, die selbst nicht in der Ausgabe erscheint.

<!-- example: Port=Gi1/0/1 Modus=Access VLAN=10 -->

```text
interface %Port%
/IF %Modus% == "Access"
 switchport mode access
 switchport access vlan %VLAN%
/ELSE
 switchport mode trunk
/FI
```

Für den Access-Port Gi1/0/1 im VLAN 10 ergibt das:

```text
interface Gi1/0/1
 switchport mode access
 switchport access vlan 10
```

### Vergleiche

| Zeichen | Trifft zu, wenn |
| --- | --- |
| `==` | beide Texte genau gleich sind |
| `!=` | sie sich unterscheiden |
| `>` `<` | die linke Zahl größer oder kleiner ist |
| `>=` `<=` | die linke Zahl größer oder gleich, kleiner oder gleich ist |

- Eine leere Zelle prüfst du mit `%VLAN% == ""`, eine gefüllte mit `%VLAN% != ""`.
- `==` und `!=` vergleichen Text. `010` und `10` sind also verschieden.
- Größer und kleiner brauchen Zahlen, zum Beispiel `%VLAN% >= 100`, Dezimalzahlen mit Punkt. Steht dort Text, sperrt das die Ausgabe und Rowdini nennt die Zeile. Ist eine Seite leer, trifft der Vergleich nicht zu.
- Auch Teilwerte sind erlaubt: `/IF %Port[0,1]% == "Te"`.

### Mehrere Fälle

Für mehr als zwei Fälle setzt du eine weitere Entscheidung in den `/ELSE`-Zweig. Jedes `/IF` braucht sein eigenes `/FI`.

```mermaid
flowchart TD
  A{Port ist frei?} -- ja --> B[Abschalten]
  A -- nein --> C{Port ist Trunk?}
  C -- ja --> D[Alle VLANs durchlassen]
  C -- nein --> E[Ein VLAN zuweisen]
```

<!-- example: Port=Gi1/0/4 Modus=Trunk VLAN= -->

```text
interface %Port%
/IF %Modus% == "Frei"
 shutdown
/ELSE
    /IF %Modus% == "Trunk"
 switchport mode trunk
    /ELSE
 switchport mode access
 switchport access vlan %VLAN%
    /FI
/FI
```

Für den Trunk-Port Gi1/0/4 ergibt das:

```text
interface Gi1/0/4
 switchport mode trunk
```

Die Befehle darfst du zur besseren Übersicht einrücken. Einrückungen im Text dagegen erscheinen in der Ausgabe.

### Und, oder

Mehrere Vergleiche verbindest du mit `AND` (und) oder `OR` (oder), in Großbuchstaben:

<!-- example: Port=Gi1/0/2 Modus=Access VLAN=20 -->

```text
interface %Port%
/IF (%VLAN% == "10" OR %VLAN% == "20") AND %Modus% == "Access"
 spanning-tree portfast
/FI
```

Für den Access-Port Gi1/0/2 im VLAN 20 ergibt das:

```text
interface Gi1/0/2
 spanning-tree portfast
```

- Verwendest du `AND` und `OR` zusammen, sind Klammern Pflicht. Fehlen sie, unterstreicht der Editor die Zeile.
- Jeder Vergleich steht vollständig da: `%VLAN% == "10" OR %VLAN% == "20"`, nicht `%VLAN% == "10" OR "20"`.
- Enthält ein Text selbst das Wort `AND` oder `OR`, setze ihn in Anführungszeichen.
- Rowdini prüft von links nach rechts und hört auf, sobald das Ergebnis feststeht.

## Bausteine

Ein Baustein ist eine Vorlage, die du in jedem Projekt wiederverwenden kannst. Rowdini speichert Bausteine im Browser, unabhängig vom Projekt.

- **Speichern:** Wähle im Menü **⋯** eines Blocks **Als Baustein speichern …** oder klicke im Fenster **Bausteine** auf **Aktuellen Block speichern**. Ein Baustein mit demselben Namen wird ersetzt.
- **Einfügen:** Öffne **Datei ▾ → Bausteine …** und klicke auf **Einfügen**. Der Titel des Fensters nennt die Ausgabedatei, in die der Block kommt. Mit **Baustein einfügen …** im Menü der Ausgabedatei wählst du das Ziel selbst.

Eingefügt wird eine Kopie. Änderst du sie, bleibt der Baustein, wie er ist, und umgekehrt. Ein Serienfeld wird in einer nicht aufgeteilten Datei zu einem wiederholten Block. Verwendet ein Baustein eine Spalte, die deine Tabelle nicht hat, zeigt der Editor das als Fehler.

## Ausgabe erzeugen

Klicke auf **Ausgabe erzeugen** oder drücke **Strg+Enter**.

- Bei Fehlern in Tabelle, Regeln oder Vorlagen ist die Ausgabe gesperrt. **Probleme ansehen** führt zur Liste.
- Bei Warnungen entscheidest du mit **Trotzdem erzeugen**.
- Sonst siehst du die fertigen Dateien und kannst sie kopieren oder speichern, mehrere zusammen mit **Alle als ZIP speichern**. In Chrome und Edge gibt es auch **In Ordner speichern …**.

## Import und Export

| Inhalt | Import | Export | Datei |
| --- | --- | --- | --- |
| Projekt | **Datei ▾ → Projekt öffnen …** | **Datei ▾ → Projekt speichern** | `.rowdini.json` |
| Projekt ohne Zeilen | wie Projekt | **Datei ▾ → Ohne Tabellendaten speichern** | `.rowdini.json` |
| Tabelle | **Datei ▾ → Tabelle importieren …** | **Datei ▾ → Tabelle als CSV exportieren** | `.csv`, `.txt`, `.tsv` |
| Bausteine | Fenster **Bausteine**, **Importieren …** | **Exportieren** im selben Fenster | `.rowdini-snippets.json` |
| Regelsätze | Fenster **Regelsätze**, **Importieren …** | **Exportieren** im selben Fenster, alle oder einzeln im geöffneten Regelsatz | `.rowdini-rules.json` |

Ohne Tabellendaten eignet sich ein Projekt als Vorlage für andere, denn es enthält keine persönlichen Daten aus der Tabelle.

Beim Import von Bausteinen und Regelsätzen ersetzt ein Eintrag den bisherigen mit demselben Namen. Bei Regelsätzen gilt das auch für die Kopie im geöffneten Projekt.

> [!TIP]
> Sammlungen gehören zu diesem Browser. Exportiere sie als Sicherung oder um sie im Team zu teilen. Wenn du die Browserdaten löschst, sind sie weg.

### Tabelle importieren

![Import mit Vorschau](import.png)

Wähle eine Datei oder füge Text ein. Du kannst eine CSV- oder Textdatei auch einfach in das Fenster ziehen, der Import öffnet sich dann von selbst. Eine Projektdatei öffnest du auf dieselbe Weise. Rowdini erkennt Trennzeichen und Kodierung, die Vorschau zeigt das Ergebnis. Excel-Dateien speicherst du vorher als CSV, oder du kopierst den Bereich direkt in die Tabelle.

Rowdini ordnet Spalten nach ihrem **Namen** zu. Kommt eine neue Tabelle mit denselben Überschriften, bleiben Regeln und Vorlagen bestehen.

| Ausgangslage | Ergebnis |
| --- | --- |
| **Bisherige Zeilen ersetzen** ist angehakt | Die Tabelle besteht danach nur aus den importierten Spalten und Zeilen. |
| **Bisherige Zeilen ersetzen** ist nicht angehakt | Neue Zeilen kommen unten dazu, neue Spalten rechts. |
| Die Tabelle hat keine Zeilen | Alle vorhandenen Spalten bleiben, auch solche, die im Import fehlen. Nur die unbenutzte Spalte eines neuen Projekts wird ersetzt. |

Um korrigierte Daten einzulesen, wähle zuerst **Datei ▾ → Alle Tabellenzeilen löschen** und importiere dann. So geht keine Spalte mit ihren Regeln verloren. Das ist auch der richtige Weg für Dateien ohne Überschriften: Ihre Spalten ordnet Rowdini dann der Reihe nach zu.

## Ohne Internet verwenden

Rowdini ist eine einzige HTML-Datei und braucht weder Server noch Installation. Klicke mit der rechten Maustaste auf [diesen Link](https://apramhaas.github.io/Rowdini/index.html) und speichere sein Ziel als Datei. Kopiere sie auf den anderen Rechner und öffne sie dort im Browser. Für eine neue Version tauschst du die Datei aus.

Nur diese Hilfe braucht eine Internetverbindung. **Datei ▾ → Über Rowdini …** zeigt auch ohne Netz die Version, den Autor, die Lizenz und die Adressen des GitHub-Repositorys und der Hilfe.

## Tastenkürzel

| Taste | Wirkung |
| --- | --- |
| Strg+S | Projekt speichern |
| Strg+O | Projekt öffnen |
| Strg+Enter | Ausgabe erzeugen |
| Strg+Z, Strg+Y | Rückgängig, wiederholen |
| Strg+F | In der Tabelle suchen |
| Strg+H | In der Tabelle ersetzen |
| F2 | Ausgewählte Zelle bearbeiten |
| F8 | Nächstes Problem |

Auf dem Mac nimmst du die Befehlstaste statt Strg.

Fehlt etwas, oder stimmt etwas nicht? Schreib ein [Issue auf GitHub](https://github.com/apramhaas/Rowdini/issues).

## Weitere Ideen

Die Switches sind nur ein Beispiel. Rowdini passt überall dort, wo aus einer Liste viele gleich aufgebaute Texte werden sollen. Drei Anregungen:

**DHCP und DNS aus einer Geräteliste.** Du führst eine Tabelle mit Hostname, MAC- und IP-Adresse. Daraus entstehen in einem Durchgang die Reservierungen für den DHCP-Server und die passenden DNS-Einträge. Tippfehler in Adressen und doppelt vergebene IPs fallen auf, bevor sie im Netz Ärger machen.

```text
host %Hostname% { hardware ethernet %MAC%; fixed-address %IP%; }
```

**Benutzerkonten per PowerShell.** Die Personalabteilung schickt eine Liste neuer Kolleginnen und Kollegen. Rowdini macht daraus ein Skript, das alle Konten anlegt und je nach Abteilung die richtigen Gruppen zuweist, auf Wunsch als eigene Datei je Standort.

```text
New-ADUser -Name "%Vorname% %Nachname%" -SamAccountName "%Kuerzel%" -Department "%Abteilung%"
```

**Teilnehmer einer Telefonanlage.** Eine Tabelle mit Rufnummer, Name, Telefon und Berechtigungsklasse (COS) genügt, um alle Teilnehmer in einem Durchgang anzulegen. Jeder bekommt sein Telefon und seine Berechtigungen zugewiesen. In eine Pickup-Gruppe kommt nur, wer in der Tabelle eine eingetragen hat. Die Befehle sind hier Pseudocode, du ersetzt sie durch die deiner Anlage.

```text
ADD USER number="%Rufnummer%" name="%Name%"
ASSIGN PHONE number="%Rufnummer%" mac="%MAC%"
ASSIGN COS number="%Rufnummer%" cos="%COS%"
/IF %PickupGruppe% != ""
ADD PICKUP number="%Rufnummer%" group="%PickupGruppe%"
/FI
```

Und welche Liste pflegst du, aus der du immer wieder von Hand Befehle, Konfigurationen oder Texte baust?
