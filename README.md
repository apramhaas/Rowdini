# Rowdini

Rowdini turns a table into text files. You write a template with variables, paste or import a table, and get one
script, configuration file or list per table, or one file per value of a column. Before anything is written,
Rowdini checks the data against rules you set for each column.

It runs entirely in the browser. Tables and templates never leave your computer. The user interface is available in
English and German. ([Deutsche Kurzfassung](README.de.md))

## Features

- Spreadsheet-like table: ranges, copy and paste with Excel, multi-column sorting, undo
- Rules per column (required, characters, length, range, allowed values, unique, format, pattern), as a warning or as an
  error that blocks the output
- Named rule sets that do not depend on a table: bind one or more to a column, reuse them in other projects, import and
  export them one by one or together
- Template editor with syntax highlighting, completion and live preview
- Variables, substrings and conditions: `%Name%`, `%Number[$-2,$]%`, `/IF … /ELSE … /FI`
- Several output files per project, optionally split by a column, with selectable encoding and line ending
- CSV import and export, reusable snippets
- Delete all rows at once and import corrected data: columns and their rules stay

## Try it

Open **<https://apramhaas.github.io/Rowdini/>**. Your data stays in your browser there, too.

To run it yourself with [Node.js](https://nodejs.org) 22.12 or newer:

    npm install
    npm run dev

`npm run build` writes the whole program to a single file, `dist/index.html`, that also works without a server and
without internet access. **File ▾ → About Rowdini …** shows the version, author, license and repository address.

New here? Follow the [tutorial](examples/en/Tutorial.md). It comes with a small table, rules and templates. The
[help page](docs/en/Help.md) explains the concept, the rules and the template language. **Help** in the program opens it.

## Browsers

Tested in Chrome and in WebKitGTK, which shares its engine with Safari. Not yet tested in Firefox and in Safari itself.
Writing directly to a folder needs Chrome or Edge. Other browsers download the files.

## Development

    npm test           # tests
    npm run build      # type check and build

Every push to `main` that passes the tests is deployed to GitHub Pages.

The version in `package.json` is shown in the status bar; pointing at it shows the commit of the build. Raise it in the
pull request that brings the change, with `npm version <patch|minor|major> --no-git-tag-version`: `patch` for fixes,
`minor` for new features, `major` when existing files or templates no longer work as before.

| Path | Content |
| --- | --- |
| `src/core` | Template language, rules, import, file formats, output. Independent of the user interface |
| `src/ui` | User interface with React, RevoGrid and CodeMirror 6 |
| `src/app.ts` | Name, file extensions |
| `src/en.ts` | English texts. The German texts are in the code as `tr('…')`; a test reports missing translations |
| `docs` | Help page in English and German, linked in the program. Tests check its examples and labels |
| `examples` | Tutorial files in English and German, checked by tests |

A new rule type is one entry in `RULE_TYPES` (`src/core/rules.ts`). If it has settings of its own, add their fields in
`src/ui/RuleList.tsx`.

## Origin

Rowdini is inspired by the Windows program Script Builder by Max Zöller. It is a new implementation based on the
manual and the example files of that program and contains none of its code.

## License

[MIT](LICENSE). The build lists the licenses of the bundled libraries in `dist/THIRD-PARTY-LICENSES.md`
and in the About window.
