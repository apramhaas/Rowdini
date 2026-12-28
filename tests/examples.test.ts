import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { decode, detectEncoding } from '../src/core/encoding';
import { generate } from '../src/core/generate';
import { applyRuleSet, parseRuleSets, parseSnippets } from '../src/core/library';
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
  const [ruleSet] = parseRuleSets(read(`${set.rules}.rowdini-rules.json`));
  const plain = table.headings.map((name) => ({ id: name, name, rules: [] }));
  const { columns, applied } = applyRuleSet(plain, ruleSet);
  expect(applied).toBe(ruleSet.columns.length);
  const rows = table.rows.map((cells, i) => ({ id: String(i), cells: Object.fromEntries(columns.map((c, x) => [c.id, cells[x]])) }));
  // The tutorial counts these problems.
  const { errors, warnings } = validate(columns, rows, '%');
  expect([errors, warnings]).toEqual([4, 3]);

  const project = parseProject(read(`${set.done}.rowdini.json`));
  const blocks = project.outputs.flatMap((output) => output.blocks.map(({ name, type, text: t }) => ({ name, type, text: t })));
  expect(parseSnippets(read(`${set.snippets}.rowdini-snippets.json`))).toMatchObject(blocks);
  const checked = validate(project.columns, project.rows, project.marker);
  expect(checked.issues).toEqual([]);
  const result = generate(project);
  expect([result.errors, result.warnings]).toEqual([[], []]);
  expect(result.files.map((file) => file.fileName)).toEqual(set.files);
  expect(result.files[0].text).toMatchSnapshot();
  expect(result.files[1].text).toMatchSnapshot();
});
