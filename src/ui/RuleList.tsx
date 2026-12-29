import { tr } from '../i18n';
import { newId, type Rule } from '../core/model';
import { RULE_TYPES } from '../core/rules';

const toNumber = (text: string) => (text.trim() === '' || !Number.isFinite(Number(text)) ? undefined : Number(text));

function Settings({ rule, set }: { rule: Rule; set: (patch: Partial<Rule>) => void }) {
  const field = (label: string, value: string, apply: (text: string) => Partial<Rule>, type = 'text') => (
    <label className="field">
      {label}
      <input id={`${rule.id}-${label}`} type={type} value={value} onChange={(e) => set(apply(e.target.value))} />
    </label>
  );
  const check = (label: string, checked: boolean, apply: (on: boolean) => Partial<Rule>) => (
    <label className="check">
      <input id={`${rule.id}-${label}`} type="checkbox" checked={checked} onChange={(e) => set(apply(e.target.checked))} />
      {label}
    </label>
  );
  const allow = rule.allow ?? [];
  const toggle = (kind: 'digits' | 'letters') => (on: boolean) => ({
    allow: on ? [...allow, kind] : allow.filter((k) => k !== kind),
  });
  switch (rule.type) {
    case 'characters':
      return (
        <>
          <div className="checks">
            {check(tr('Ziffern'), allow.includes('digits'), toggle('digits'))}
            {check(tr('Buchstaben'), allow.includes('letters'), toggle('letters'))}
            {allow.includes('letters') && check(tr('nur A–Z'), !!rule.asciiOnly, (asciiOnly) => ({ asciiOnly }))}
          </div>
          {field(tr('Weitere erlaubte Zeichen'), rule.extra ?? '', (extra) => ({ extra }))}
        </>
      );
    case 'forbidden':
      return (
        <>
          {field(tr('Diese Zeichen sind verboten'), rule.chars ?? '', (chars) => ({ chars }))}
          {check(tr('Auch Umlaute und ß'), !!rule.umlauts, (umlauts) => ({ umlauts }))}
        </>
      );
    case 'length':
    case 'range':
      return (
        <div className="pair">
          {field(tr('Minimum'), rule.min?.toString() ?? '', (t) => ({ min: toNumber(t) }), 'number')}
          {field(tr('Maximum'), rule.max?.toString() ?? '', (t) => ({ max: toNumber(t) }), 'number')}
        </div>
      );
    case 'values':
      return (
        <label className="field">
          {tr('Ein Wert pro Zeile')}
          <textarea
            id={`${rule.id}-values`} rows={3} defaultValue={(rule.values ?? []).join('\n')}
            onChange={(e) => set({ values: e.target.value.split('\n').map((v) => v.trim()).filter(Boolean) })}
          />
        </label>
      );
    case 'format':
      return (
        <div className="pair">
          <label className="field">
            {tr('Format')}
            <select id={`${rule.id}-format`} value={rule.format} onChange={(e) => set({ format: e.target.value as Rule['format'] })}>
              <option value="e164">{tr('E.164-Rufnummer')}</option>
              <option value="ipv4">{tr('IPv4-Adresse')}</option>
              <option value="hostname">{tr('Hostname')}</option>
              <option value="mac">{tr('MAC-Adresse')}</option>
            </select>
          </label>
          {rule.format === 'e164' && (
            <label className="field">
              {tr('Führendes +')}
              <select id={`${rule.id}-plus`} value={rule.plus} onChange={(e) => set({ plus: e.target.value as Rule['plus'] })}>
                <option value="forbidden">{tr('verboten')}</option>
                <option value="optional">{tr('erlaubt')}</option>
                <option value="required">{tr('Pflicht')}</option>
              </select>
            </label>
          )}
        </div>
      );
    case 'pattern':
      return field(tr('Regulärer Ausdruck, z. B. Port\\d{2}'), rule.pattern ?? '', (pattern) => ({ pattern }));
    default:
      return null;
  }
}

interface Props {
  id: string;
  rules: Rule[];
  ruleErrors: Map<string, string>;
  /** Number of cells that violate the rule. */
  count: (ruleId: string) => number;
  onChange: (rules: Rule[], tag?: string) => void;
}

/** The editable rules of one rule set. */
export function RuleList({ id, rules, ruleErrors, count, onChange }: Props) {
  const update = (rule: Rule, patch: Partial<Rule>) =>
    onChange(rules.map((r) => (r.id === rule.id ? { ...r, ...patch } : r)), `rule-${rule.id}`);
  return (
    <>
      {rules.map((rule) => {
        const affected = count(rule.id);
        const error = ruleErrors.get(rule.id);
        return (
          <section key={rule.id} className="rule">
            <div className="rule-head">
              <strong>{tr(RULE_TYPES[rule.type]?.label ?? rule.type)}</strong>
              <span className="rule-count">{error ? '' : affected ? tr('{n} betroffen', { n: affected }) : tr('alles in Ordnung')}</span>
              <button type="button" className="icon" aria-label={tr('Regel löschen')} onClick={() => onChange(rules.filter((r) => r.id !== rule.id))}>×</button>
            </div>
            <Settings rule={rule} set={(patch) => update(rule, patch)} />
            {error && <p className="rule-error">{error}</p>}
            <div className="severity" role="group" aria-label={tr('Schweregrad')}>
              <button type="button" aria-pressed={rule.severity === 'warning'} onClick={() => update(rule, { severity: 'warning' })}>{tr('Warnung')}</button>
              <button type="button" title={tr('Sperrt die Ausgabe')} aria-pressed={rule.severity === 'error'} onClick={() => update(rule, { severity: 'error' })}>{tr('Fehler')}</button>
            </div>
            <details>
              <summary>{tr('Hinweistext und Bedingung')}</summary>
              <label className="field">
                {tr('Eigener Hinweistext')}
                <input id={`${rule.id}-message`} value={rule.message ?? ''} placeholder={RULE_TYPES[rule.type]?.describe(rule)} onChange={(e) => update(rule, { message: e.target.value })} />
              </label>
              <label className="field">
                {tr('Nur prüfen, wenn')}
                <input id={`${rule.id}-when`} value={rule.when ?? ''} placeholder={'%DeviceType% == "SIP"'} onChange={(e) => update(rule, { when: e.target.value })} />
              </label>
            </details>
          </section>
        );
      })}
      <select
        className="rule-add" id={`add-rule-${id}`} aria-label={tr('Regel hinzufügen')} value=""
        onChange={(e) => {
          const type = e.target.value;
          if (type) onChange([...rules, { id: newId('r'), type, severity: 'warning', ...RULE_TYPES[type].defaults }]);
        }}
      >
        <option value="">{tr('+ Regel hinzufügen …')}</option>
        {Object.entries(RULE_TYPES).map(([type, { label }]) => <option key={type} value={type}>{tr(label)}</option>)}
      </select>
    </>
  );
}
