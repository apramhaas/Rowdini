import { tr } from '../i18n';
import { ConditionError } from './condition';
import { encode } from './encoding';
import { rowValues, type OutputFile, type Project } from './model';
import { analyse, render, substitute, type Problem, type Values } from './template';

export interface TemplateProblem extends Problem {
  fileId: string;
  /** Missing if the file name is the problem. */
  blockId?: string;
  blockName: string;
  line: number;
}

type Templates = Pick<Project, 'columns' | 'marker' | 'outputs'>;

export function templateProblems({ columns, marker, outputs }: Templates): TemplateProblem[] {
  const names = columns.map((column) => column.name);
  return outputs.flatMap((file) => {
    const at = { fileId: file.id, blockName: file.fileName, line: 1 };
    const problems: TemplateProblem[] = file.groupBy
      ? analyse(file.fileName, names, marker).problems.map((problem) => ({ ...problem, ...at }))
      : [];
    if (file.groupBy && !columns.some((column) => column.id === file.groupBy))
      problems.push({ ...at, from: 0, to: 0, severity: 'error', message: tr('Die Serienspalte gibt es nicht mehr.') });
    for (const block of file.blocks) {
      if (block.type === 'simple') continue;
      if (block.type === 'serial' && !file.groupBy)
        problems.push({
          ...at, blockId: block.id, blockName: block.name, from: 0, to: 0, severity: 'error',
          message: tr('Ein Serienfeld braucht eine aufgeteilte Ausgabedatei.'),
        });
      for (const problem of analyse(block.text, names, marker).problems)
        problems.push({
          ...problem,
          fileId: file.id,
          blockId: block.id,
          blockName: block.name,
          line: block.text.slice(0, problem.from).split('\n').length,
        });
    }
    return problems;
  });
}

export interface GeneratedFile {
  fileName: string;
  text: string;
  bytes: Uint8Array<ArrayBuffer>;
}

export interface Generated {
  files: GeneratedFile[];
  /** Must be repaired: the files cannot be written like this. */
  errors: string[];
  warnings: string[];
}

/** Windows also forbids a dot or space at the end. */
const INVALID_IN_FILE_NAME = /[\\/:*?"<>|\u0000-\u001f]|[. ]$/g;

/** Replaces every character that is not allowed in a file name. */
export const safeFileName = (name: string) => name.replace(INVALID_IN_FILE_NAME, '_');

/** Column names a template uses. */
function usedNames(text: string, names: string[], marker: string): string[] {
  const probe = Object.fromEntries(names.map((name) => [name, '']));
  const used = new Set<string>();
  const recording = new Proxy(probe, {
    get: (target, name: string) => (name in target && used.add(name), target[name]),
  });
  substitute(text, recording, marker);
  return [...used];
}

const numbered = (fileName: string, n: number) => {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? `${fileName.slice(0, dot)}${n}${fileName.slice(dot)}` : `${fileName}${n}`;
};

export function generate(project: Project): Generated {
  const { columns, rows, marker } = project;
  const result: Generated = { files: [], errors: [], warnings: [] };
  const names = columns.map((column) => column.name);
  const all = rows.map((row, index) => ({ values: rowValues(columns, row), number: index + 1 }));
  type Line = (typeof all)[number];

  /** Files whose name had to be changed. */
  const replaced = new Set<GeneratedFile>();
  const write = (file: OutputFile, wanted: string, lines: Line[]) => {
    const fileName = safeFileName(wanted);
    const parts: string[] = [];
    const add = (text: string, values: Values, name: string, number: number) => {
      try {
        parts.push(render(text, values, marker));
      } catch (error) {
        if (!(error instanceof ConditionError)) throw error;
        result.errors.push(tr('Block „{name}“, Tabellenzeile {n}: {message}', { name, n: number, message: error.message }));
      }
    };
    for (const block of file.blocks) {
      if (block.type === 'simple') parts.push(block.text);
      else if (block.type === 'repeated') for (const l of lines) add(block.text, l.values, block.name, l.number);
      else if (lines.length) add(block.text, lines[0].values, block.name, lines[0].number);
    }
    const text = parts.filter((part) => part !== '').map((part) => part.replace(/\n*$/, '\n')).join('');
    const { bytes, missing } = encode(file.lineEnding === 'crlf' ? text.replaceAll('\n', '\r\n') : text, file.encoding);
    if (missing.length)
      result.warnings.push(`${fileName}: ${tr('Diese Zeichen fehlen in der Kodierung und werden zu „?“: {chars}', { chars: missing.slice(0, 20).join(' ') })}`);
    const generated = { fileName, text, bytes };
    if (fileName !== wanted) replaced.add(generated);
    result.files.push(generated);
  };

  for (const file of project.outputs) {
    if (!file.groupBy) {
      write(file, file.fileName, all);
      continue;
    }
    const column = columns.find((c) => c.id === file.groupBy);
    if (!column) {
      result.errors.push(`${file.fileName}: ${tr('Die Serienspalte gibt es nicht mehr.')}`);
      continue;
    }
    const groups = new Map<string, Line[]>();
    let empty = 0;
    for (const line of all) {
      const key = line.values[column.name];
      if (key === '') {
        empty++;
        continue;
      }
      const group = groups.get(key);
      if (group) group.push(line);
      else groups.set(key, [line]);
    }
    if (empty)
      result.warnings.push(`${file.fileName}: ${tr('{n} Zeilen ohne Wert in „{column}“ kommen in keine Datei.', { n: empty, column: column.name })}`);

    const once = new Set(
      [file.fileName, ...file.blocks.filter((b) => b.type === 'serial').map((b) => b.text)].flatMap((text) =>
        usedNames(text, names, marker)),
    );
    const hasVariable = usedNames(file.fileName, names, marker).length > 0;
    let number = 0;
    for (const [key, lines] of groups) {
      number++;
      const first = lines[0].values;
      for (const name of once) {
        const other = lines.find((line) => line.values[name] !== first[name]);
        if (other)
          result.warnings.push(
            tr('{column} „{key}“: „{name}“ ist nicht einheitlich. Verwendet wird „{value}“ aus Zeile {n}, abweichend ist Zeile {other}.', {
              column: column.name, key, name, value: first[name], n: lines[0].number, other: other.number,
            }),
          );
      }
      const base = substitute(file.fileName, first, marker);
      write(file, hasVariable ? base : numbered(base, number), lines);
    }
  }

  const seen = new Map<string, GeneratedFile>();
  for (const generated of result.files) {
    const { fileName } = generated;
    if (!fileName) result.errors.push(tr('Der Dateiname „{name}“ ist nicht erlaubt.', { name: fileName }));
    // Windows and macOS treat names that differ only in case as the same file.
    const key = fileName.toLowerCase();
    const same = seen.get(key);
    if (same)
      result.errors.push(
        replaced.has(same) || replaced.has(generated)
          ? tr('Der Dateiname „{name}“ kommt mehrfach vor, nachdem ungültige Zeichen durch „_“ ersetzt wurden.', { name: fileName })
          : tr('Der Dateiname „{name}“ kommt mehrfach vor.', { name: fileName }),
      );
    else seen.set(key, generated);
  }
  return result;
}
