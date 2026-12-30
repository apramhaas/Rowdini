import { describe, expect, it } from 'vitest';
import { generate, templateProblems } from '../src/core/generate';
import { columnName, type Column, type OutputFile, type Project, type Row, type Rule } from '../src/core/model';
import { decode, detectEncoding, encode } from '../src/core/encoding';
import { parseProject, ProjectFileError, serializeProject } from '../src/core/projectFile';
import { validate } from '../src/core/rules';
import { detectSeparator, importTable, parseClipboard, parseDelimited, sortRows, toCsv } from '../src/core/table';
import { analyse, evaluate, render, renameVariable, substitute } from '../src/core/template';

describe('variables', () => {
  const e164 = (value: string, text: string) => substitute(text, { e164: value });
  it('follows the documented examples', () => {
    expect(e164('492214710949', '%e164[8,11]%')).toBe('0949');
    expect(e164('4922147101949', '%e164[8,$]%')).toBe('01949');
    expect(e164('4922147101949', '%e164[8,11]%')).toBe('0194');
    expect(e164('12025550108', '%e164[$-3,$]%')).toBe('0108');
  });
  it('keeps what is there when the range is too long', () => {
    expect(e164('123', '[%e164[1,9]%][%e164[8,$]%][%e164[$-5,$]%]')).toBe('[23][][123]');
    expect(e164('', '[%e164[0,$]%]')).toBe('[]');
  });
  it('handles neighbours, escapes and single markers', () => {
    expect(substitute('%A%%B% 100%% 5% von 9%', { A: 'x', B: 'y' })).toBe('xy 100% 5% von 9%');
    expect(substitute('$A$ 5%', { A: 'x' }, '$')).toBe('x 5%');
  });
  it('renames', () => {
    expect(renameVariable('%a% %a[0,1]% %ab% a', 'a', 'neu')).toBe('%neu% %neu[0,1]% %ab% a');
  });
});

describe('conditions', () => {
  const template = '/IF %AUN% > 0\nin %AUN%\n/ELSE\nkeine\n/FI';
  it('chooses the branch', () => {
    expect(render(template, { AUN: '0' })).toBe('keine');
    expect(render(template, { AUN: '10' })).toBe('in 10');
    expect(render(template, { AUN: '' })).toBe('keine');
    expect(() => render(template, { AUN: 'x' })).toThrow('keine Zahl');
  });
  it('nests', () => {
    const nested = '/IF %a% == 1\n/IF %b% == 1\nbeide\n/ELSE\nnur a\n/FI\n/ELSE\n/IF %b% == 1\nnur b\n/FI\n/FI';
    expect(render(nested, { a: '1', b: '1' })).toBe('beide');
    expect(render(nested, { a: '1', b: '0' })).toBe('nur a');
    expect(render(nested, { a: '0', b: '1' })).toBe('nur b');
    expect(render(nested, { a: '0', b: '0' })).toBe('');
  });
  it('compares text exactly and long numbers precisely', () => {
    expect(evaluate('%a% == 0', { a: '00' })).toBe(false);
    expect(evaluate('%a% == ""', { a: '' })).toBe(true);
    expect(evaluate('%a% > 12345678901234567890', { a: '12345678901234567891' })).toBe(true);
  });
});

it('removes comments but keeps addresses', () => {
  expect(render('// weg\nText // weg\nhttp://a.b\nC:\\\\//x', {})).toBe('Text\nhttp://a.b\nC:\\//x');
});

it('reports template problems', () => {
  const messages = (text: string) => analyse(text, ['a']).problems.map((p) => p.message);
  expect(messages('/IF %a% > 1\n%a[0,$]%\n/FI')).toEqual([]);
  expect(messages('%b%')).toHaveLength(1);
  expect(messages('%a[x,2]%')).toHaveLength(1);
  expect(messages('/IF %a%\n/FI')).toHaveLength(1);
  expect(messages('/IF 1 > 0')).toHaveLength(1);
  expect(messages('/ELSE\n/FI')).toHaveLength(2);
  expect(messages('// %b%')).toEqual([]);
});

describe('rules', () => {
  const run = (rule: Partial<Rule>, ...values: string[]) => {
    const column: Column = { id: 'c', name: 'c', ruleSets: ['s'] };
    const set = { id: 's', name: 's', rules: [{ id: 'r', severity: 'warning' as const, type: 'required', ...rule }] };
    const rows: Row[] = values.map((value, i) => ({ id: `${i}`, cells: { c: value } }));
    const result = validate([column], [set], rows);
    return result.ruleErrors.size ? 'invalid' : result.issues.map((issue) => values[issue.rowIndex]);
  };
  it.each<[string, Partial<Rule>, string[], string[]]>([
    ['required', { type: 'required' }, ['a'], ['']],
    ['digits', { type: 'characters', allow: ['digits'] }, ['', '0123'], ['12a', '1 2', '١']],
    ['letters', { type: 'characters', allow: ['letters'] }, ['', 'Müller'], ['a1']],
    ['ascii', { type: 'characters', allow: ['letters'], asciiOnly: true, extra: '-' }, ['', 'A-b'], ['Müller']],
    ['forbidden', { type: 'forbidden', chars: '";' }, ['', 'ok'], ['a;b', '"']],
    ['umlauts', { type: 'forbidden', chars: '', umlauts: true }, ['', 'Mueller; x'], ['Müller', 'Mu\u0308ller', 'Groß']],
    ['length', { type: 'length', min: 2, max: 3 }, ['', 'ab', 'äöü'], ['a', 'abcd']],
    ['range', { type: 'range', min: 1, max: 24 }, ['', '1', '24'], ['0', '25', 'x']],
    ['values', { type: 'values', values: ['SIP', 'TDM'] }, ['', 'SIP'], ['sip']],
    ['unique', { type: 'unique' }, ['', '', 'a'], ['b', 'b']],
    ['e164', { type: 'format', format: 'e164', plus: 'forbidden' }, ['', '492214710949'], ['+49221', '0221', '1234567890123456']],
    ['e164 plus', { type: 'format', format: 'e164', plus: 'required' }, ['+49221'], ['49221']],
    ['ipv4', { type: 'format', format: 'ipv4' }, ['', '192.168.0.10'], ['192.168.0.256', '1.2.3', '01.2.3.4']],
    ['hostname', { type: 'format', format: 'hostname' }, ['', 'gw-01.example.com'], ['-gw', 'a_b']],
    ['mac', { type: 'format', format: 'mac' }, ['', '00:1a:2B:3c:4d:5e', '001a2b3c4d5e'], ['00:1a', '00:1a-2b:3c:4d:5e']],
    ['pattern', { type: 'pattern', pattern: 'Port\\d{2}' }, ['', 'Port01'], ['Port1', 'xPort01']],
  ])('%s', (_name, rule, valid, invalid) => {
    expect(run(rule, ...valid, ...invalid)).toEqual(invalid);
  });
  it('skips rules with invalid settings', () => {
    expect(run({ type: 'pattern', pattern: '(' }, 'a')).toBe('invalid');
    expect(run({ type: 'characters', allow: [] }, 'a')).toBe('invalid');
    expect(run({ type: 'neu' }, 'a')).toBe('invalid');
  });
  it('applies a condition and always reports outer blanks', () => {
    expect(run({ type: 'required', when: '1 == 2' }, '')).toEqual([]);
    expect(run({ type: 'required' }, ' a')).toEqual([' a']);
  });
});

describe('table', () => {
  it('reads quoted cells', () => {
    expect(parseDelimited('Wert1,Wert2,"3a, 3b, 3c",Wert4\n', ',')).toEqual([['Wert1', 'Wert2', '3a, 3b, 3c', 'Wert4']]);
    expect(parseClipboard('a\t"b ""x""\nc"\r\n\td\r\n')).toEqual([['a', 'b "x"\nc'], ['', 'd']]);
  });
  it('sorts by several columns, blanks last', () => {
    const rows = [['b', '10'], ['', '1'], ['a', '9'], ['b', '9']].map(([x, y], i) => ({ id: `${i}`, cells: { x, y } }));
    const order = (...keys: Parameters<typeof sortRows>[1]) => sortRows(rows, keys).map((r) => r.id).join('');
    expect(order({ columnId: 'x', direction: 'asc' }, { columnId: 'y', direction: 'asc' })).toBe('2301');
    expect(order({ columnId: 'x', direction: 'desc' }, { columnId: 'y', direction: 'desc' })).toBe('0321');
  });
  it('makes unique column names', () => {
    expect(columnName('Display Name', [])).toBe('Display_Name');
    expect(columnName('a', ['a', 'a_2'])).toBe('a_3');
    expect(columnName(' ', [])).toBe('Spalte');
  });
});

describe('import and export', () => {
  const options = { separator: ';', header: true, skipComments: true };
  it('finds the separator', () => {
    expect(detectSeparator('a;b,c;d\n1;2;3')).toBe(';');
    expect(detectSeparator('a\tb\n1,5\t2,5')).toBe('\t');
    expect(detectSeparator('nur eine Spalte')).toBe(';');
  });
  it('fills short lines, keeps long ones and reports both', () => {
    expect(importTable('a;b\n# weg\n\n1\n1;2;3\n', options)).toEqual({
      headings: ['a', 'b', ''], rows: [['1', '', ''], ['1', '2', '3']], short: [4], long: [5],
    });
    expect(importTable('', options)).toEqual({ headings: [], rows: [], short: [], long: [] });
  });
  it('reads back what it writes', () => {
    const rows = [['a;b', 'x "y"', ' z'], ['#1', 'zwei\nZeilen', '0049']];
    expect(parseDelimited(toCsv(rows), ';')).toEqual(rows);
  });
});

describe('encoding', () => {
  it('writes all encodings', () => {
    expect([...encode('ä€', 'windows-1252').bytes]).toEqual([0xe4, 0x80]);
    expect([...encode('ä', 'utf-8-bom').bytes]).toEqual([0xef, 0xbb, 0xbf, 0xc3, 0xa4]);
    expect([...encode('a', 'utf-16le').bytes]).toEqual([0xff, 0xfe, 0x61, 0]);
    const lost = encode('a漢', 'windows-1252');
    expect([[...lost.bytes], lost.missing]).toEqual([[0x61, 0x3f], ['漢']]);
  });
  it('recognises input', () => {
    expect(detectEncoding(encode('Müller', 'utf-8').bytes)).toBe('utf-8');
    expect(detectEncoding(encode('Müller', 'windows-1252').bytes)).toBe('windows-1252');
    expect(decode(encode('Müller', 'utf-16le').bytes, 'utf-16le')).toBe('Müller');
  });
});

const file = (patch: Partial<OutputFile>): OutputFile => ({
  id: 'f', fileName: 'o.txt', encoding: 'utf-8', lineEnding: 'lf', blocks: [], ...patch,
});
const project = (names: string[], rows: string[][], ...outputs: OutputFile[]): Project => ({
  name: 'p', marker: '%', outputs,
  columns: names.map((name) => ({ id: name, name, ruleSets: [] })),
  ruleSets: [],
  rows: rows.map((cells, i) => ({ id: `${i}`, cells: Object.fromEntries(names.map((n, x) => [n, cells[x]])) })),
});

describe('output', () => {
  it('writes one block after the other', () => {
    const result = generate(project(['e164'], [['1'], ['2']], file({ lineEnding: 'crlf', blocks: [
      { id: 'a', type: 'simple', name: 'Header', text: 'V %e164% // bleibt' },
      { id: 'b', type: 'repeated', name: 'DN', text: 'DN=%e164%\n;;' },
    ] })));
    expect(result.files.map((f) => new TextDecoder().decode(f.bytes))).toEqual(['V %e164% // bleibt\r\nDN=1\r\n;;\r\nDN=2\r\n;;\r\n']);
    expect([result.errors, result.warnings]).toEqual([[], []]);
  });

  const rows = [['gw1', '10.0.0.1', '1'], ['gw2', '10.0.0.2', '1'], ['gw1', '10.0.0.1', '2'], ['', '', '9']];
  const serial = (patch: Partial<OutputFile> = {}) => file({ fileName: '%gw%.txt', groupBy: 'gw', blocks: [
    { id: 'a', type: 'serial', name: 'Kopf', text: 'IP=%ip%' },
    { id: 'b', type: 'repeated', name: 'Port', text: 'P=%port%' },
  ], ...patch });
  it('splits the table into a series', () => {
    const result = generate(project(['gw', 'ip', 'port'], rows, serial()));
    expect(result.files.map((f) => [f.fileName, f.text])).toEqual([
      ['gw1.txt', 'IP=10.0.0.1\nP=1\nP=2\n'], ['gw2.txt', 'IP=10.0.0.2\nP=1\n'],
    ]);
    expect(result.warnings).toHaveLength(1);
    expect(result.errors).toEqual([]);
  });
  it('numbers files without a variable and rejects duplicate names', () => {
    const names = (fileName: string) => {
      const result = generate(project(['gw', 'ip', 'port'], rows.slice(0, 3), serial({ fileName })));
      return [result.files.map((f) => f.fileName), result.errors.length];
    };
    expect(names('Output.txt')).toEqual([['Output1.txt', 'Output2.txt'], 0]);
    expect(names('%port%.txt')).toEqual([['1.txt', '1.txt'], 1]);
  });
  it('replaces characters that are not allowed in file names', () => {
    const run = (fileName: string, ...values: string[]) =>
      generate(project(['mac'], values.map((value) => [value]), file({ fileName, groupBy: 'mac', blocks: [
        { id: 'b', type: 'repeated', name: 'B', text: '%mac%' },
      ] })));
    const result = run('Unit-%mac%.txt', '00:1A:2B:00:00:01', '00:1A:2B:00:00:02');
    expect(result.files.map((f) => [f.fileName, f.text])).toEqual([
      ['Unit-00_1A_2B_00_00_01.txt', '00:1A:2B:00:00:01\n'], ['Unit-00_1A_2B_00_00_02.txt', '00:1A:2B:00:00:02\n'],
    ]);
    expect([result.errors, result.warnings]).toEqual([[], []]);
    expect(run('%mac%', 'a\\/:*?"<>|\tb', 'c.', '..').files.map((f) => f.fileName)).toEqual(['a__________b', 'c_', '._']);
    // Different values must not silently end up in the same file.
    expect(run('%mac%.txt', 'a:b', 'a/b').errors).toEqual([
      'Der Dateiname „a_b.txt“ kommt mehrfach vor, nachdem ungültige Zeichen durch „_“ ersetzt wurden.',
    ]);
  });
  it('warns when a value differs within a file', () => {
    const changed = [rows[0], ['gw1', '10.0.0.9', '2']];
    expect(generate(project(['gw', 'ip', 'port'], changed, serial())).warnings[0]).toContain('nicht einheitlich');
  });
  it('reports conditions that cannot be evaluated', () => {
    const bad = file({ blocks: [{ id: 'b', type: 'repeated', name: 'B', text: '/IF %a% > 1\nx\n/FI' }] });
    expect(generate(project(['a'], [['x'], ['2']], bad)).errors).toEqual(['Block „B“, Tabellenzeile 1: „x“ ist keine Zahl.']);
  });

  it('can save and open an unfinished project', () => {
    const lost = project(['ip'], [], serial(), { ...serial(), groupBy: undefined });
    const opened = parseProject(serializeProject(lost));
    expect(opened.outputs.map((o) => o.blocks.length)).toEqual([2, 2]);
    const messages = templateProblems(opened).map((p) => p.message);
    expect(messages).toContain('Die Serienspalte gibt es nicht mehr.');
    expect(messages).toContain('Ein Serienfeld braucht eine aufgeteilte Ausgabedatei.');
  });
  it('survives saving and opening', () => {
    const original = project(['gw', 'ip', 'port'], rows, serial({ encoding: 'windows-1252' }), file({}));
    original.ruleSets = [{ id: 's', name: 'Kurz', rules: [{ id: 'r', type: 'length', severity: 'error', min: 1, max: 3 }] }];
    original.columns[0].ruleSets = ['s'];
    original.columns[2].ruleSets = ['s'];
    const saved = serializeProject(original);
    const opened = parseProject(saved);
    expect(serializeProject(opened)).toBe(saved);
    expect(generate(opened).files).toEqual(generate(original).files);
    expect(parseProject(serializeProject(original, false)).rows).toEqual([]);
  });
  it.each(['', '[]', '{}', 'null', '{"format":"rowdini-project","version":2}',
    '{"format":"rowdini-project","version":3,"table":{"columns":[]},"outputs":[]}',
    '{"format":"rowdini-project","version":2,"ruleSets":[],"table":{"columns":[{"name":"a","ruleSets":["x"]}]},"outputs":[]}',
    '{"format":"rowdini-project","version":1}',
    '{"format":"rowdini-project","version":1,"table":{"columns":[{"name":"a","rules":[{"type":"values","values":5}]}]},"outputs":[]}',
  ])('rejects a damaged project file: %s', (source) => {
    expect(() => parseProject(source)).toThrow(ProjectFileError);
  });
});
