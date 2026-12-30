import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { decode, detectEncoding } from '../src/core/encoding';
import { generate } from '../src/core/generate';
import { parseRuleSets, parseSnippets } from '../src/core/library';
import { parseProject } from '../src/core/projectFile';
import { validate } from '../src/core/rules';
import { detectSeparator, importTable } from '../src/core/table';

const SETS = [
  { folder: 'de', table: 'Tabelle', rules: 'Regeln', snippets: 'Bausteine', done: 'Fertig',
    files: ['Teilnehmer.txt', 'Telefone-Nord.txt', 'Telefone-Sued.txt', 'Telefone-West.txt'] },
  { folder: 'en', table: 'Table', rules: 'Rules', snippets: 'Snippets', done: 'Finished',
    files: ['Subscribers.txt', 'Phones-North.txt', 'Phones-South.txt', 'Phones-West.txt'] },
];

test.each(SETS)('the tutorial files in examples/$folder match the tutorial', (set) => {
  const bytes = new Uint8Array(readFileSync(`examples/${set.folder}/${set.table}.csv`));
  const read = (name: string) => readFileSync(`examples/${set.folder}/${name}`, 'utf8');

  const text = decode(bytes, detectEncoding(bytes));
  const table = importTable(text, { separator: detectSeparator(text), header: true, skipComments: false });
  expect(table.rows).toHaveLength(12);
  const ruleSets = parseRuleSets(read(`${set.rules}.rowdini-rules.json`));
  // The bindings are the table in the tutorial.
  const bindings = [...read('Tutorial.md').split('## 2.')[1].split('## 3.')[0].matchAll(/^\| ([^|]+) \| ([^|]+) \|$/gm)]
    .slice(2).map((m) => ({ set: m[1], columns: m[2].split(', ') }));
  expect(bindings.map((b) => b.set).sort()).toEqual(ruleSets.map((s) => s.name).sort());
  expect(bindings.flatMap((b) => b.columns).filter((name) => !table.headings.includes(name))).toEqual([]);
  const boundTo = (column: string) => bindings.filter((b) => b.columns.includes(column)).map((b) => b.set).sort();
  const columns = table.headings.map((name) => ({
    id: name, name, ruleSets: boundTo(name).map((bound) => ruleSets.find((s) => s.name === bound)!.id),
  }));
  const rows = table.rows.map((cells, i) => ({ id: String(i), cells: Object.fromEntries(columns.map((c, x) => [c.id, cells[x]])) }));
  // The tutorial counts these problems.
  const { errors, warnings } = validate(columns, ruleSets, rows, '%');
  expect([errors, warnings]).toEqual([4, 3]);

  const project = parseProject(read(`${set.done}.rowdini.json`));
  expect(project.columns.map((c) => c.ruleSets.map((id) => project.ruleSets.find((s) => s.id === id)!.name).sort()))
    .toEqual(table.headings.map(boundTo));
  const blocks = project.outputs.flatMap((output) => output.blocks.map(({ name, type, text: t }) => ({ name, type, text: t })));
  expect(parseSnippets(read(`${set.snippets}.rowdini-snippets.json`))).toMatchObject(blocks);
  const checked = validate(project.columns, project.ruleSets, project.rows, project.marker);
  expect(checked.issues).toEqual([]);
  const result = generate(project);
  expect([result.errors, result.warnings]).toEqual([[], []]);
  expect(result.files.map((file) => file.fileName)).toEqual(set.files);
  expect(result.files[0].text).toMatchSnapshot();
  expect(result.files[1].text).toMatchSnapshot();
});
