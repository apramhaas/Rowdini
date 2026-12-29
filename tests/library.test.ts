import { expect, test } from 'vitest';
import {
  mergeByName, parseRuleSets, parseSnippets, serializeRuleSets, serializeSnippets, type Snippet,
} from '../src/core/library';
import type { RuleSet } from '../src/core/model';
import { ProjectFileError } from '../src/core/projectFile';

const snippets: Snippet[] = [{ id: 's', name: 'Header', type: 'simple', text: 'A\n%B%' }];
const ruleSets: RuleSet[] = [{ id: 'x', name: 'e164', rules: [{ id: 'r1', type: 'length', severity: 'error', max: 15 }] }];

test('snippets and rule sets survive saving and loading in separate files', () => {
  expect(serializeSnippets(snippets)).not.toContain('ruleSets');
  expect(serializeRuleSets(ruleSets)).not.toContain('snippets');
  expect(parseSnippets(serializeSnippets(snippets))).toMatchObject([{ name: 'Header', type: 'simple', text: 'A\n%B%' }]);
  expect(parseRuleSets(serializeRuleSets(ruleSets))).toMatchObject([
    { name: 'e164', rules: [{ type: 'length', severity: 'error', max: 15 }] },
  ]);
});

test('a file of the other kind is refused and names the right window', () => {
  expect(() => parseSnippets(serializeRuleSets(ruleSets))).toThrowError('Fenster „Regelsätze“');
  expect(() => parseRuleSets(serializeSnippets(snippets))).toThrowError('Fenster „Bausteine“');
});

test('damaged and foreign files are refused with a message', () => {
  for (const parse of [parseSnippets, parseRuleSets])
    for (const source of ['{', 'null', '[]', '{"format":"rowdini-project"}',
      '{"format":"rowdini-snippets","version":99}', '{"format":"rowdini-rule-sets","version":99}'])
      expect(() => parse(source)).toThrowError(ProjectFileError);
  expect(() => parseSnippets('{"format":"rowdini-snippets","version":1,"snippets":[{"name":1}]}')).toThrowError(ProjectFileError);
  expect(() => parseRuleSets('{"format":"rowdini-rule-sets","version":1,"ruleSets":[{"name":"x"}]}')).toThrowError(ProjectFileError);
});

test('importing replaces entries of the same name and keeps the others', () => {
  const merged = mergeByName(
    [{ name: 'A', n: 1 }, { name: 'B', n: 1 }], [{ name: 'A', n: 2 }, { name: 'C', n: 2 }]);
  expect(merged).toEqual([{ name: 'B', n: 1 }, { name: 'A', n: 2 }, { name: 'C', n: 2 }]);
});
