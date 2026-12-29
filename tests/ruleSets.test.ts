import { expect, test } from 'vitest';
import { parseRuleSets } from '../src/core/library';
import type { Project, RuleSet } from '../src/core/model';
import { parseProject } from '../src/core/projectFile';
import { validate } from '../src/core/rules';
import { availableSets, bindSet, distinctSets, followEdits, removeSet, setName, unbindSet, updateSets } from '../src/core/ruleSets';

const set = (id: string, name: string, max: number): RuleSet =>
  ({ id, name, rules: [{ id: `r-${id}`, type: 'length', severity: 'error', max }] });
const project = (...ruleSets: RuleSet[]): Project => ({
  name: 'p', marker: '%', ruleSets, rows: [{ id: '1', cells: { a: 'xxxx', b: 'xx' } }], outputs: [],
  columns: [{ id: 'a', name: 'A', ruleSets: [] }, { id: 'b', name: 'B', ruleSets: [] }],
});
const problems = (p: Project) => validate(p.columns, p.ruleSets, p.rows).issues.map((i) => i.columnId);

test('one set checks several columns and a column can have several sets', () => {
  let p = bindSet(bindSet(project(), 'a', set('s', 'Kurz', 1)), 'b', set('s', 'Kurz', 1));
  expect(p.ruleSets).toHaveLength(1);
  expect(problems(p)).toEqual(['a', 'b']);
  p = bindSet(p, 'a', set('t', 'Mittel', 3));
  expect(problems(p)).toEqual(['a', 'a', 'b']);
  expect(bindSet(p, 'a', set('t', 'Mittel', 3)).columns).toEqual(p.columns);
  p = unbindSet(p, 'a', 's');
  expect(problems(p)).toEqual(['a', 'b']);
  expect(problems(removeSet(p, 's'))).toEqual(['a']);
});

test('the project keeps its own version when a set of the same name is bound', () => {
  const p = bindSet(project(set('own', 'Kurz', 9)), 'a', set('other', 'Kurz', 1));
  expect(p.columns[0].ruleSets).toEqual(['own']);
  expect(problems(p)).toEqual([]);
  expect(availableSets(p, [set('other', 'Kurz', 1), set('n', 'Neu', 1)]).map((s) => s.id)).toEqual(['own', 'n']);
});

test('importing a set updates it for all bound columns', () => {
  const p = bindSet(project(), 'a', set('s', 'Kurz', 9));
  expect(problems(updateSets(p, [set('new', 'Kurz', 1)]))).toEqual(['a']);
  expect(updateSets(p, [set('new', 'Kurz', 9)])).toBe(p);
});

test('the collection follows edits unless it has a different version', () => {
  const old = set('s', 'Kurz', 1);
  const edited = { ...set('s', 'Kürzer', 2) };
  expect(followEdits([set('c', 'Kurz', 1)], [old], [edited])).toEqual([edited]);
  const different = [set('c', 'Kurz', 5)];
  expect(followEdits(different, [old], [edited])).toBe(different);
  const occupied = [set('c', 'Kurz', 1), set('d', 'Kürzer', 7)];
  expect(followEdits(occupied, [old], [edited])).toBe(occupied);
  // Another project was opened.
  expect(followEdits(different, [old], [set('z', 'Kurz', 3)])).toBe(different);
});

test('names stay unique', () => {
  expect(setName(' A ', ['A', 'A 2'])).toBe('A 3');
  expect(distinctSets([set('1', 'A', 1), set('2', 'A', 1), set('3', 'A', 2)]).map((s) => s.name)).toEqual(['A', 'A 2']);
});

test('rule set files of version 1 are split into one set per column', () => {
  const rules = [{ type: 'length', severity: 'error', max: 3 }];
  const source = JSON.stringify({ format: 'rowdini-rule-sets', version: 1, ruleSets: [
    { name: 'X', columns: [{ name: 'A', rules }, { name: 'B', rules }] },
    { name: 'Y', columns: [{ name: 'A', rules }, { name: 'B', rules: [] }] },
  ] });
  expect(parseRuleSets(source).map((s) => [s.name, s.rules.length])).toEqual([['A', 1], ['B', 1], ['B 2', 0]]);
});

test('project files of version 1 keep checking the same', () => {
  const opened = parseProject(JSON.stringify({ format: 'rowdini-project', version: 1, outputs: [], table: {
    columns: [{ name: 'A', rules: [{ type: 'length', severity: 'error', max: 3 }] }, { name: 'B', rules: [] }], rows: [['xxxx', 'xxxx']],
  } }));
  expect(opened.ruleSets.map((s) => s.name)).toEqual(['A']);
  expect(problems(opened)).toEqual([opened.columns[0].id]);
});
