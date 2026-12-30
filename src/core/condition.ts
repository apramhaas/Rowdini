import { tr } from '../i18n';

export class ConditionError extends Error {}

export type Operator = '==' | '!=' | '>=' | '<=' | '>' | '<';

export type Condition =
  | { type: 'comparison'; left: string; operator: Operator; right: string }
  | { type: 'AND' | 'OR'; parts: Condition[] };

const COMPARATOR = /^(==|!=|>=|<=|>|<)/;
const KEYWORD = /^(AND|OR)(?=[\s(]|$)/;
/** What people may write instead of AND and OR. */
const ALMOST_KEYWORD = /^(and|or|und|oder|&&|\|\|)(?=[\s(]|$)/i;
const AFTER_QUOTE = /^\s*($|\)|==|!=|[<>]|(and|or|und|oder|&&|\|\|)(?=[\s(]|$))/i;

const unquote = (text: string) => text.trim().replace(/^"(.*)"$/, '$1');

/**
 * Reads comparisons joined by AND or OR. Both together need parentheses.
 *
 * Values do not have to be in quotes. A parenthesis therefore only groups if it stands where a comparison starts
 * and contains one. AND and OR only count as words of their own outside of quotes.
 */
class Parser {
  private at = 0;
  private compound = false;
  private incomplete = false;
  private surplus = false;

  constructor(private readonly text: string) {}

  parse(): Condition {
    const condition = this.group(0);
    if (this.at < this.text.length) this.fail(this.text[this.at] === ')' ? 'surplus' : ALMOST_KEYWORD.test(this.rest()) ? 'keyword' : 'comparison');
    if (this.compound && this.incomplete) this.fail('comparison');
    if (this.compound && this.surplus) this.fail('surplus');
    return condition;
  }

  private fail(problem: 'comparison' | 'keyword' | 'mixed' | 'open' | 'surplus'): never {
    throw new ConditionError({
      comparison: this.compound
        ? tr('Bei AND und OR muss auf beiden Seiten ein vollständiger Vergleich stehen.')
        : tr('Die Bedingung braucht zwei Werte und einen Vergleich.'),
      keyword: tr('Verbinde Vergleiche mit AND oder OR, in Großbuchstaben.'),
      mixed: tr('Setze Klammern, wenn du AND und OR zusammen verwendest.'),
      open: tr('Eine Klammer wird nicht geschlossen.'),
      surplus: tr('Eine schließende Klammer ist zu viel.'),
    }[problem]);
  }

  private rest = () => this.text.slice(this.at);
  private skipBlanks() {
    while (/\s/.test(this.text[this.at] ?? '')) this.at++;
  }

  /** Position after the text in quotes that starts at `from`, or `from` if the quote is an ordinary character. */
  private quoted(from: number): number {
    for (let i = this.text.indexOf('"', from + 1); i >= 0; i = this.text.indexOf('"', i + 1))
      if (AFTER_QUOTE.test(this.text.slice(i + 1))) return i + 1;
    return from;
  }

  /** Whether the parenthesis at the current position encloses a comparison, not only a part of a value. */
  private opensGroup(): boolean {
    let depth = 0;
    for (let i = this.at; i < this.text.length; i++) {
      if (this.text[i] === '"') {
        i = Math.max(i, this.quoted(i) - 1);
        continue;
      }
      if (COMPARATOR.test(this.text.slice(i, i + 2))) return true;
      if (this.text[i] === '(') depth++;
      if (this.text[i] === ')' && --depth === 0) return false;
    }
    return false;
  }

  private group(depth: number): Condition {
    const parts = [this.part(depth)];
    let type: 'AND' | 'OR' | undefined;
    for (;;) {
      this.skipBlanks();
      const keyword = KEYWORD.exec(this.rest())?.[1] as 'AND' | 'OR' | undefined;
      if (!keyword) break;
      this.compound = true;
      if (type && type !== keyword) this.fail('mixed');
      type = keyword;
      this.at += keyword.length;
      parts.push(this.part(depth));
    }
    return type ? { type, parts } : parts[0];
  }

  private part(depth: number): Condition {
    this.skipBlanks();
    if (this.text[this.at] !== '(' || !this.opensGroup()) return this.comparison(depth);
    this.compound = true;
    this.at++;
    const inner = this.group(depth + 1);
    if (this.at >= this.text.length) this.fail('open');
    if (this.text[this.at] !== ')') this.fail(ALMOST_KEYWORD.test(this.rest()) ? 'keyword' : 'comparison');
    this.at++;
    return inner;
  }

  private comparison(depth: number): Condition {
    const { text } = this;
    const start = this.at;
    let left = '';
    let operator: Operator | undefined;
    let rightStart = start;
    let nested = 0;
    /** At the start of a value, where a quote opens and AND is a value of its own. */
    let valueStart = true;
    for (; this.at < text.length; this.at++) {
      const c = text[this.at];
      if (/\s/.test(c)) continue;
      const atValueStart = valueStart;
      valueStart = false;
      if (atValueStart && c === '"') {
        this.at = Math.max(this.at, this.quoted(this.at) - 1);
        continue;
      }
      const rest = this.rest();
      const found = operator ? undefined : COMPARATOR.exec(rest)?.[1];
      if (found) {
        operator = found as Operator;
        left = text.slice(start, this.at);
        this.at += found.length - 1;
        rightStart = this.at + 1;
        valueStart = true;
        continue;
      }
      if (/[\s)"]/.test(text[this.at - 1] ?? ' ') || this.at === start) {
        const keyword = KEYWORD.test(rest);
        if (keyword && !(operator && atValueStart)) break;
        if (operator && ALMOST_KEYWORD.test(rest) && /==|!=|[<>]/.test(rest)) {
          this.compound = true;
          this.fail(keyword ? 'comparison' : 'keyword');
        }
      }
      if (c === '(') nested++;
      if (c === ')') {
        if (nested) nested--;
        else if (depth) break;
        else this.surplus = true;
      }
    }
    if (!operator) {
      if (KEYWORD.test(this.rest())) this.compound = true;
      this.fail('comparison');
    }
    const right = text.slice(rightStart, this.at);
    if (!left.trim() || !right.trim()) this.incomplete = true;
    return { type: 'comparison', left: unquote(left), operator, right: unquote(right) };
  }
}

const parsed = new Map<string, Condition>();

/** Throws ConditionError if the condition is not well-formed. */
export function parseCondition(text: string): Condition {
  let condition = parsed.get(text);
  if (!condition) {
    condition = new Parser(text.trim()).parse();
    // Typing a condition leaves many versions behind.
    if (parsed.size >= 500) parsed.clear();
    parsed.set(text, condition);
  }
  return condition;
}

/** The message for a condition that is not well-formed, otherwise null. */
export function conditionProblem(text: string): string | null {
  try {
    parseCondition(text);
    return null;
  } catch (error) {
    if (error instanceof ConditionError) return error.message;
    throw error;
  }
}
