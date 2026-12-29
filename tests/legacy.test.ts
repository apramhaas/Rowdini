import { expect, test } from 'vitest';
import { parseRuleSets, parseSnippets } from '../src/core/library';
import { emptyProject } from '../src/core/model';
import { parseProject, serializeProject } from '../src/core/projectFile';
import { migrateStorage } from '../src/legacy';

function storage(entries: Record<string, string>) {
  const map = new Map(Object.entries(entries));
  return {
    map,
    get length() { return map.size; },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  };
}

test('project files with the old name still open', () => {
  const old = serializeProject(emptyProject()).replace('rowdini-project', 'script-builder-project');
  expect(parseProject(old).columns).toHaveLength(1);
});

test('stored data moves to the new keys', () => {
  const store = storage({
    'script-builder-prototype-3': 'P', 'script-builder-language': 'en', 'rowdini-language': 'de', 'other': 'x',
    'script-builder-library': '{"format":"script-builder-library","version":1,"snippets":[{"name":"A","type":"simple","text":"x"}],"ruleSets":[]}',
  });
  migrateStorage(store as unknown as Storage);
  expect(store.getItem('rowdini-project')).toBe('P');
  expect(store.getItem('rowdini-language')).toBe('de');
  expect(parseSnippets(store.getItem('rowdini-snippets')!)).toMatchObject([{ name: 'A' }]);
  expect(parseRuleSets(store.getItem('rowdini-rule-sets')!)).toEqual([]);
});
