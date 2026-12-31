import { tr } from '../i18n';
import { ConditionError, conditionProblem } from './condition';
import { rowValues, type Column, type Row, type Rule, type RuleSet, type Severity } from './model';
import { evaluate } from './template';

type Check = (value: string) => boolean;

/** A rule type. `compile` runs once per column, the returned check once per filled cell. */
export interface RuleType {
  label: string;
  /** New rules of this type start with these settings. */
  defaults: Partial<Rule>;
  describe: (rule: Rule) => string;
  /** Returns a check, or a text that says why the settings are invalid. */
  compile: (rule: Rule, columnValues: string[]) => Check | string;
}

const ipv4Part = '(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const FORMATS: Record<string, { label: string; pattern: RegExp }> = {
  e164: { label: 'eine E.164-Rufnummer', pattern: /^[1-9]\d{0,14}$/ },
  ipv4: { label: 'eine IPv4-Adresse', pattern: new RegExp(`^(${ipv4Part}\\.){3}${ipv4Part}$`) },
  hostname: {
    label: 'ein Hostname',
    pattern: /^(?=.{1,253}$)[a-z\d]([a-z\d-]{0,61}[a-z\d])?(\.[a-z\d]([a-z\d-]{0,61}[a-z\d])?)*$/i,
  },
  mac: { label: 'eine MAC-Adresse', pattern: /^([\da-f]{2}([:-]))([\da-f]{2}\2){4}[\da-f]{2}$|^[\da-f]{12}$/i },
};

const range = (rule: Rule, unit: string): string => {
  const { min, max } = rule;
  if (min !== undefined && min === max) return tr('genau {n}', { n: min }) + unit;
  if (min !== undefined && max !== undefined) return tr('{min} bis {max}', { min, max }) + unit;
  if (min !== undefined) return tr('mindestens {n}', { n: min }) + unit;
  return tr('höchstens {n}', { n: max ?? '' }) + unit;
};
const hasRange = (rule: Rule) => rule.min !== undefined || rule.max !== undefined;
const inRange = (n: number, rule: Rule) =>
  n >= (rule.min ?? -Infinity) && n <= (rule.max ?? Infinity);

const listChars = (chars: string) =>
  [...new Set(chars)].map((c) => (c === ' ' ? tr('Leerzeichen') : c === '\t' ? tr('Tabulator') : c)).join('  ');

export const RULE_TYPES: Record<string, RuleType> = {
  required: {
    label: 'Pflichtfeld',
    defaults: {},
    describe: () => tr('Darf nicht leer sein'),
    compile: () => () => true,
  },
  characters: {
    label: 'Zeichenart',
    defaults: { allow: ['digits'] },
    describe: (rule) => {
      const parts: string[] = [];
      if (rule.allow?.includes('digits')) parts.push(tr('Ziffern'));
      if (rule.allow?.includes('letters')) parts.push(rule.asciiOnly ? tr('Buchstaben A–Z') : tr('Buchstaben'));
      if (rule.extra) parts.push(listChars(rule.extra));
      return tr('Nur {parts}', { parts: parts.join(tr(' und ')) });
    },
    compile: (rule) => {
      const digits = rule.allow?.includes('digits');
      const letters = rule.allow?.includes('letters');
      if (!digits && !letters && !rule.extra) return tr('Wähle mindestens eine Zeichenart.');
      const extra = new Set(rule.extra ?? '');
      const letter = rule.asciiOnly ? /[A-Za-z]/ : /\p{L}/u;
      return (value) =>
        [...value].every(
          (c) => (digits && c >= '0' && c <= '9') || (letters && letter.test(c)) || extra.has(c),
        );
    },
  },
  forbidden: {
    label: 'Verbotene Zeichen',
    defaults: { chars: '";' },
    describe: (rule) =>
      [rule.chars && tr('Ohne die Zeichen  {chars}', { chars: listChars(rule.chars) }), rule.umlauts && tr('Ohne Umlaute und ß')]
        .filter(Boolean)
        .join('. '),
    compile: (rule) => {
      if (!rule.chars && !rule.umlauts) return tr('Gib mindestens ein Zeichen an.');
      const chars = new Set((rule.chars ?? '') + (rule.umlauts ? 'äöüÄÖÜßẞ' : ''));
      // Umlauts may also be stored as a letter plus a combining mark.
      return (value) => ![...value.normalize('NFC')].some((c) => chars.has(c));
    },
  },
  length: {
    label: 'Länge',
    defaults: { min: 1, max: 15 },
    describe: (rule) => tr('Länge {range}', { range: range(rule, tr(' Zeichen')) }),
    compile: (rule) =>
      hasRange(rule) ? (value) => inRange([...value].length, rule) : tr('Gib Minimum oder Maximum an.'),
  },
  range: {
    label: 'Wertebereich',
    defaults: { min: 0, max: 100 },
    describe: (rule) => `Zahl: ${range(rule, '')}`,
    compile: (rule) =>
      hasRange(rule)
        ? (value) => /^[+-]?\d+(\.\d+)?$/.test(value) && inRange(Number(value), rule)
        : tr('Gib Minimum oder Maximum an.'),
  },
  values: {
    label: 'Erlaubte Werte',
    defaults: { values: [] },
    describe: (rule) => tr('Erlaubt: {values}', { values: (rule.values ?? []).join(', ') }),
    compile: (rule) => {
      const values = new Set(rule.values ?? []);
      return values.size ? (value) => values.has(value) : tr('Gib mindestens einen Wert an.');
    },
  },
  unique: {
    label: 'Eindeutig',
    defaults: {},
    describe: () => tr('Wert darf nur einmal vorkommen'),
    compile: (_rule, columnValues) => {
      const count = new Map<string, number>();
      for (const value of columnValues) count.set(value, (count.get(value) ?? 0) + 1);
      return (value) => (count.get(value) ?? 0) < 2;
    },
  },
  format: {
    label: 'Format',
    defaults: { format: 'ipv4', plus: 'forbidden' },
    describe: (rule) => {
      const format = tr(FORMATS[rule.format ?? 'e164'].label);
      if (rule.format !== 'e164' || rule.plus === 'optional') return tr('Muss {format} sein', { format });
      return tr(rule.plus === 'required' ? 'Muss {format} mit + sein' : 'Muss {format} ohne + sein', { format });
    },
    compile: (rule) => {
      const { pattern } = FORMATS[rule.format ?? 'e164'];
      if (rule.format !== 'e164') return (value) => pattern.test(value);
      return (value) => {
        const plus = value.startsWith('+');
        if (plus ? rule.plus === 'forbidden' : rule.plus === 'required') return false;
        return pattern.test(plus ? value.slice(1) : value);
      };
    },
  },
  pattern: {
    label: 'Muster',
    defaults: { pattern: '' },
    describe: (rule) => tr('Muss zum Muster {pattern} passen', { pattern: rule.pattern ?? '' }),
    compile: (rule) => {
      if (!rule.pattern) return tr('Gib einen regulären Ausdruck an.');
      try {
        const pattern = new RegExp(`^(?:${rule.pattern})$`, 'u');
        return (value) => pattern.test(value);
      } catch {
        return tr('Der reguläre Ausdruck ist ungültig.');
      }
    },
  },
};

export interface Issue {
  rowId: string;
  rowIndex: number;
  columnId: string;
  severity: Severity;
  message: string;
  ruleId?: string;
  /** Set if the program can repair the cell. */
  fix?: 'trim';
}

export interface Validation {
  issues: Issue[];
  /** Issues by row id, then column id. */
  byCell: Map<string, Map<string, Issue[]>>;
  /** Rules whose settings are invalid, by rule id. They are skipped. */
  ruleErrors: Map<string, string>;
  errors: number;
  warnings: number;
}

export const ruleMessage = (rule: Rule): string =>
  rule.message?.trim() || RULE_TYPES[rule.type]?.describe(rule) || tr('Unbekannte Regel');

export function validate(columns: Column[], ruleSets: RuleSet[], rows: Row[], marker = '%'): Validation {
  const issues: Issue[] = [];
  const ruleErrors = new Map<string, string>();

  const rulesById = new Map(ruleSets.map((set) => [set.id, set.rules]));

  const compiled = columns.map((column) => {
    const rules = column.ruleSets.flatMap((id) => rulesById.get(id) ?? []);
    const columnValues = rules.some((rule) => rule.type === 'unique')
      ? rows.map((row) => row.cells[column.id] ?? '')
      : [];
    return rules.flatMap((rule) => {
      const type = RULE_TYPES[rule.type];
      const wrongCondition = rule.when?.trim() ? conditionProblem(rule.when) : null;
      const check = wrongCondition ?? (type ? type.compile(rule, columnValues) : tr('Diesen Regeltyp gibt es nicht.'));
      if (typeof check === 'string') {
        ruleErrors.set(rule.id, check);
        return [];
      }
      return [{ rule, check, message: ruleMessage(rule) }];
    });
  });

  rows.forEach((row, rowIndex) => {
    let values: Record<string, string> | undefined;
    columns.forEach((column, index) => {
      const value = row.cells[column.id] ?? '';
      const at = { rowId: row.id, rowIndex, columnId: column.id };
      for (const { rule, check, message } of compiled[index]) {
        const passes = value === '' ? rule.type !== 'required' : check(value);
        if (passes) continue;
        if (rule.when?.trim()) {
          try {
            if (!evaluate(rule.when, (values ??= rowValues(columns, row)), marker)) continue;
          } catch (error) {
            if (!(error instanceof ConditionError)) throw error;
            ruleErrors.set(rule.id, tr('Bedingung in Zeile {n}: {message}', { n: rowIndex + 1, message: error.message }));
            continue;
          }
        }
        issues.push({ ...at, severity: rule.severity, message, ruleId: rule.id });
      }
      if (value !== value.trim())
        issues.push({ ...at, severity: 'warning', message: tr('Leerzeichen am Anfang oder Ende'), fix: 'trim' });
    });
  });

  const byCell: Validation['byCell'] = new Map();
  let errors = 0;
  for (const issue of issues) {
    if (issue.severity === 'error') errors++;
    let cells = byCell.get(issue.rowId);
    if (!cells) byCell.set(issue.rowId, (cells = new Map()));
    const list = cells.get(issue.columnId);
    if (list) list.push(issue);
    else cells.set(issue.columnId, [issue]);
  }
  return { issues, byCell, ruleErrors, errors, warnings: issues.length - errors };
}
