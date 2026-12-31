# Rowdini

Rowdini macht aus einer Tabelle Textdateien. Du schreibst eine Vorlage mit Variablen, importierst eine Tabelle und
erhältst daraus Skripte, Konfigurationsdateien oder Listen, auf Wunsch eine Datei je Wert einer Spalte. Vorher prüft
Rowdini die Daten mit Regelsätzen, die du an Spalten bindest und in anderen Projekten wiederverwendest.

Das Programm läuft vollständig im Browser. Tabellen und Vorlagen verlassen deinen Rechner nicht.

## Ausprobieren

Öffne **<https://apramhaas.github.io/Rowdini/>**. Auch dort bleiben deine Daten im Browser.

Selbst starten mit [Node.js](https://nodejs.org) ab Version 22.12:

    npm install
    npm run dev

`npm run build` schreibt das ganze Programm in eine einzelne Datei, `dist/index.html`, die auch ohne Server
und ohne Internet läuft. **Datei ▾ → Über Rowdini …** zeigt Version, Autor, Lizenz und die Adresse des Repositorys.

Zum Einstieg gibt es ein [Tutorial](examples/de/Tutorial.md) mit einer kleinen Tabelle, Regeln und Vorlagen,
das aus einer Portliste Switch-Konfigurationen macht.
Die [Hilfe](docs/de/Hilfe.md) erklärt das Konzept, die Regeln und die Vorlagensprache. Im Programm öffnest du sie mit
dem Fragezeichen oben rechts.

Alles Weitere, auch zur Entwicklung, steht in der [englischen README](README.md).

Lizenz: [MIT](LICENSE)
