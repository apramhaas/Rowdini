import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { generate } from '../src/core/generate';
import type { Project } from '../src/core/model';
import { validate } from '../src/core/rules';

let OutputDialog: typeof import('../src/ui/OutputDialog').OutputDialog;
beforeAll(async () => {
  // The module looks for the folder picker of the browser when it is loaded.
  vi.stubGlobal('window', {});
  ({ OutputDialog } = await import('../src/ui/OutputDialog'));
});
afterAll(() => vi.unstubAllGlobals());

/** The text of the output dialog for a series split by the values of one column. */
function dialogText(values: string[], maxLength?: number): string {
  const project: Project = {
    name: 'Test',
    marker: '%',
    ruleSets: maxLength ? [{ id: 's', name: 'Kurz', rules: [{ id: 'r', type: 'length', severity: 'error', min: 1, max: maxLength }] }] : [],
    columns: [{ id: 'c', name: 'mac', ruleSets: maxLength ? ['s'] : [] }],
    rows: values.map((value, i) => ({ id: `z${i}`, cells: { c: value } })),
    outputs: [{
      id: 'f', fileName: 'Unit-%mac%.txt', groupBy: 'c', encoding: 'utf-8', lineEnding: 'lf',
      blocks: [{ id: 'b', type: 'repeated', name: 'B', text: '%mac%' }],
    }],
  };
  return renderToStaticMarkup(createElement(OutputDialog, {
    projectName: project.name,
    validation: validate(project.columns, project.ruleSets, project.rows, project.marker),
    templates: [],
    result: generate(project),
    save: null,
    onShowProblems: () => {},
    onClose: () => {},
  }));
}

test('values with invalid characters do not block the output', () => {
  const text = dialogText(['00:1A:2B:00:00:01', '00:1A:2B:00:00:02']);
  expect(text).not.toContain('Ausgabe gesperrt');
  expect(text).toContain('Unit-00_1A_2B_00_00_01.txt');
});

test('duplicate file names block the output without blaming a rule', () => {
  const text = dialogText(['a:b', 'a/b']);
  expect(text).toContain('Ausgabe gesperrt');
  expect(text).toContain('„Unit-a_b.txt“ kommt mehrfach vor');
  expect(text).not.toContain('Prüfregel');
});

test('the hint about strict rules appears when a rule blocks the output', () => {
  const text = dialogText(['00:1A:2B:00:00:01'], 3);
  expect(text).toContain('Ausgabe gesperrt');
  expect(text).toContain('Wenn eine Prüfregel zu streng ist');
});
