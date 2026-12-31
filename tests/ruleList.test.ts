import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { RuleList } from '../src/ui/RuleList';
import { RULE_TYPES } from '../src/core/rules';

test('the format rule offers the E.164 number last', () => {
  const html = renderToStaticMarkup(createElement(RuleList, {
    id: 's', rules: [{ id: 'r', type: 'format', severity: 'warning', format: 'ipv4' }],
    ruleErrors: new Map<string, string>(), count: () => 0, onChange: () => {},
  }));
  const select = html.match(/<select id="r-format">(.*?)<\/select>/)?.[1] ?? '';
  expect([...select.matchAll(/value="(\w+)"/g)].map((m) => m[1])).toEqual(['ipv4', 'mac', 'hostname', 'e164']);
});

test('a new format rule starts with IPv4, the first entry', () => {
  expect(RULE_TYPES.format.defaults.format).toBe('ipv4');
});
