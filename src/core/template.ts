import { tr } from '../i18n';
import { ConditionError, conditionProblem, parseCondition, type Condition } from './condition';

export type Values = Record<string, string>;

export interface Problem {
  from: number;
  to: number;
  severity: 'warning' | 'error';
  message: string;
}

export interface Span {
  from: number;
  to: number;
  kind: 'variable' | 'control' | 'comment';
}

interface VariableToken {
  from: number;
  to: number;
  name: string;
  start?: string;
  end?: string;
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&');

const variablePatterns = new Map<string, RegExp>();
function variablePattern(marker: string): RegExp {
  let pattern = variablePatterns.get(marker);
  if (!pattern) {
    const m = escapeRegex(marker);
    pattern = new RegExp(
      `${m}${m}|${m}([\\p{L}\\p{N}_-]+)(?:\\[([^,\\]\\n]*),([^\\]\\n]*)\\])?${m}`,
      'gu',
    );
    variablePatterns.set(marker, pattern);
  }
  return pattern;
}

function variables(text: string, marker: string): VariableToken[] {
  const found: VariableToken[] = [];
  for (const match of text.matchAll(variablePattern(marker))) {
    if (match[1] === undefined) continue;
    found.push({
      from: match.index,
      to: match.index + match[0].length,
      name: match[1],
      start: match[2],
      end: match[3],
    });
  }
  return found;
}

const POSITION = /^\s*(\d+|\$)\s*(?:-\s*(\d+))?\s*$/;

function position(expression: string, length: number): number | null {
  const match = POSITION.exec(expression);
  if (!match) return null;
  return (match[1] === '$' ? length - 1 : Number(match[1])) - Number(match[2] ?? 0);
}

/** Cuts `value` from `start` to `end`, both included. Null if a position is malformed. */
export function slice(value: string, start: string, end: string): string | null {
  const from = position(start, value.length);
  const to = position(end, value.length);
  if (from === null || to === null) return null;
  return value.slice(Math.max(0, from), Math.max(0, to + 1));
}

export function substitute(text: string, values: Values, marker = '%'): string {
  return text.replace(
    variablePattern(marker),
    (whole, name?: string, start?: string, end?: string) => {
      if (name === undefined) return marker;
      const value = values[name];
      if (value === undefined) return whole;
      if (start === undefined || end === undefined) return value;
      return slice(value, start, end) ?? whole;
    },
  );
}

const NUMBER = /^[+-]?\d+(\.\d+)?$/;

/** Compares integers of any length exactly, everything else as floating point. */
function compareNumbers(a: string, b: string): number {
  if (!a.includes('.') && !b.includes('.')) {
    const x = BigInt(a.replace(/^\+/, ''));
    const y = BigInt(b.replace(/^\+/, ''));
    return x < y ? -1 : x > y ? 1 : 0;
  }
  return Number(a) - Number(b);
}

export const evaluate = (condition: string, values: Values, marker = '%'): boolean => isMet(parseCondition(condition), values, marker);

/** From left to right, and only as far as needed, like nested /IF blocks. */
function isMet(condition: Condition, values: Values, marker: string): boolean {
  if (condition.type !== 'comparison') {
    const met = (part: Condition) => isMet(part, values, marker);
    return condition.type === 'AND' ? condition.parts.every(met) : condition.parts.some(met);
  }
  const { operator } = condition;
  const left = substitute(condition.left, values, marker);
  const right = substitute(condition.right, values, marker);
  if (operator === '==') return left === right;
  if (operator === '!=') return left !== right;
  if (left === '' || right === '') return false;
  for (const value of [left, right]) {
    if (!NUMBER.test(value)) throw new ConditionError(tr('„{value}“ ist keine Zahl.', { value }));
  }
  const order = compareNumbers(left, right);
  if (operator === '>') return order > 0;
  if (operator === '<') return order < 0;
  if (operator === '>=') return order >= 0;
  return order <= 0;
}

const IF_LINE = /^\s*\/IF(?:\s+(.*))?$/;
const ELSE_LINE = /^\s*\/ELSE\s*$/;
const FI_LINE = /^\s*\/FI\s*$/;

/** Start of a comment in the line, including the blank before it, or -1. */
function commentStart(line: string): number {
  if (line.startsWith('//')) return 0;
  return line.search(/[ \t]\/\//);
}

function* linesOf(text: string): Generator<{ line: string; from: number }> {
  let from = 0;
  for (const raw of text.split('\n')) {
    yield { line: raw.endsWith('\r') ? raw.slice(0, -1) : raw, from };
    from += raw.length + 1;
  }
}

/** Finds the coloured parts of a template and everything that is wrong with it. */
export function analyse(
  text: string,
  columnNames: Iterable<string>,
  marker = '%',
): { spans: Span[]; problems: Problem[] } {
  const known = new Set(columnNames);
  const spans: Span[] = [];
  const problems: Problem[] = [];
  const open: { from: number; to: number; hasElse: boolean }[] = [];
  const problem = (from: number, to: number, message: string) =>
    problems.push({ from, to, severity: 'error', message });

  for (const { line, from } of linesOf(text)) {
    const to = from + line.length;
    const comment = commentStart(line);
    const code = comment < 0 ? line : line.slice(0, comment);
    if (comment >= 0) spans.push({ from: from + comment, to, kind: 'comment' });

    const trimmedEnd = from + code.trimEnd().length;
    const condition = IF_LINE.exec(code);
    if (condition) {
      spans.push({ from, to: trimmedEnd, kind: 'control' });
      const wrong = conditionProblem(condition[1] ?? '');
      if (wrong) problem(from, trimmedEnd, wrong);
      open.push({ from, to: trimmedEnd, hasElse: false });
    } else if (ELSE_LINE.test(code)) {
      spans.push({ from, to: trimmedEnd, kind: 'control' });
      const block = open.at(-1);
      if (!block) problem(from, trimmedEnd, '/ELSE steht ohne /IF.');
      else if (block.hasElse) problem(from, trimmedEnd, tr('Zu diesem /IF gibt es schon ein /ELSE.'));
      else block.hasElse = true;
    } else if (FI_LINE.test(code)) {
      spans.push({ from, to: trimmedEnd, kind: 'control' });
      if (!open.pop()) problem(from, trimmedEnd, '/FI steht ohne /IF.');
    }

    for (const token of variables(code, marker)) {
      spans.push({ from: from + token.from, to: from + token.to, kind: 'variable' });
      if (!known.has(token.name))
        problem(from + token.from, from + token.to, tr('Die Spalte „{name}“ gibt es nicht.', { name: token.name }));
      else if (token.start !== undefined && slice('', token.start, token.end ?? '') === null)
        problem(from + token.from, from + token.to, tr('Der Teilbereich ist ungültig. Beispiel: [0,$-1]'));
    }
  }
  for (const block of open) problem(block.from, block.to, tr('Zu diesem /IF fehlt das /FI.'));
  spans.sort((a, b) => a.from - b.from || b.to - a.to);
  return { spans, problems };
}

/** Fills a template with one row. Throws ConditionError if a condition cannot be evaluated. */
export function render(text: string, values: Values, marker = '%'): string {
  const output: string[] = [];
  const stack: boolean[] = [];
  /** Whether the lines around the current innermost block are active. */
  const outer: boolean[] = [];
  let active = true;
  for (const { line } of linesOf(text)) {
    const comment = commentStart(line);
    const code = comment < 0 ? line : line.slice(0, comment);
    const condition = IF_LINE.exec(code);
    if (condition) {
      outer.push(active);
      const met: boolean = active && evaluate(condition[1] ?? '', values, marker);
      stack.push(met);
      active = met;
      continue;
    }
    if (ELSE_LINE.test(code)) {
      if (stack.length) active = outer[outer.length - 1] && !stack[stack.length - 1];
      continue;
    }
    if (FI_LINE.test(code)) {
      if (stack.length) {
        stack.pop();
        active = outer.pop() ?? true;
      }
      continue;
    }
    if (!active || comment === 0) continue;
    output.push(substitute(code.replaceAll('\\//', '//'), values, marker));
  }
  return output.join('\n');
}

/** Renames a variable in a template, for example after its column was renamed. */
export function renameVariable(text: string, from: string, to: string, marker = '%'): string {
  let result = '';
  let end = 0;
  for (const token of variables(text, marker)) {
    if (token.name !== from) continue;
    const nameStart = token.from + marker.length;
    result += text.slice(end, nameStart) + to;
    end = nameStart + from.length;
  }
  return result + text.slice(end);
}
