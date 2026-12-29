import { afterEach, expect, test } from 'vitest';
import { emptyProject, isTableUntouched, type Project } from '../src/core/model';
import { setLanguage } from '../src/i18n';

afterEach(() => setLanguage('de'));

test('a new project has one column and no rows', () => {
  const project = emptyProject();
  expect(project.columns.map((c) => c.name)).toEqual(['Spalte']);
  expect(project.rows).toEqual([]);
});

test('an import may replace the column of a new project, also after switching the language', () => {
  expect(isTableUntouched(emptyProject())).toBe(true);
  setLanguage('en');
  const project = emptyProject();
  setLanguage('de');
  expect(isTableUntouched(project)).toBe(true);
});

test('a column in use is never replaced', () => {
  const project = emptyProject();
  const [column] = project.columns;
  const [file] = project.outputs;
  const [block] = file.blocks;
  const changed: Partial<Project>[] = [
    { rows: [{ id: 'z', cells: {} }] },
    { columns: [{ ...column, name: 'Name' }] },
    { columns: [column, { ...column, id: 'c2', name: 'Spalte_2' }] },
    { columns: [{ ...column, ruleSets: ['s'] }] },
    { outputs: [{ ...file, groupBy: column.id }] },
    { outputs: [{ ...file, blocks: [{ ...block, text: 'user %Spalte%' }] }] },
    { outputs: [{ ...file, blocks: [{ ...block, text: '/IF %Spalte% == "1"\nx\n/FI' }] }] },
  ];
  expect(changed.filter((change) => isTableUntouched({ ...project, ...change }))).toEqual([]);
});
