import { APP_ID } from '../app';
import { useState } from 'react';
import { tr } from '../i18n';
import type { Column, Rule, RuleSet } from '../core/model';
import { FloatingWindow } from './FloatingWindow';
import { RuleList } from './RuleList';

interface Props {
  columns: Column[];
  columnId: string;
  /** Rule sets of the project and of the collection. */
  sets: RuleSet[];
  ruleErrors: Map<string, string>;
  count: (ruleId: string, columnId?: string) => number;
  onSelect: (columnId: string) => void;
  onChange: (set: RuleSet, rules: Rule[], tag?: string) => void;
  onBind: (columnId: string, set: RuleSet) => void;
  onUnbind: (columnId: string, set: RuleSet) => void;
  /** Asks for a name, then creates and binds a set. */
  onCreate: (column: Column) => void;
  onOpenSets: () => void;
  onClose: () => void;
}

const NEW = 'new';

/** The rule sets bound to one column. */
export function RulesPanel({ columns, columnId, sets, ruleErrors, count, onSelect, onChange, onBind, onUnbind, onCreate, onOpenSets, onClose }: Props) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const column = columns.find((c) => c.id === columnId) ?? columns[0];
  if (!column) return null;
  const bound = column.ruleSets.flatMap((id) => sets.find((s) => s.id === id) ?? []);
  const toggle = (id: string) => setClosed((ids) => {
    const next = new Set(ids);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  return (
    <FloatingWindow
      label={tr('Prüfregeln')} storageKey={`${APP_ID}-rules-window`} onClose={onClose}
      title={
        <label>
          {tr('Regeln für')}{' '}
          <select id="rules-column" value={column.id} onChange={(e) => onSelect(e.target.value)}>
            {columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      }
    >
      <div className="rules-list">
        {bound.length === 0 && <p className="hint">{tr('An diese Spalte ist noch kein Regelsatz gebunden. Wähle unten einen aus oder lege einen neuen an.')}</p>}
        {bound.map((set) => {
          const open = !closed.has(set.id);
          const others = columns.filter((c) => c !== column && c.ruleSets.includes(set.id)).map((c) => c.name);
          const affected = set.rules.reduce((sum, rule) => sum + count(rule.id, column.id), 0);
          return (
            <section key={set.id} className="rule-set" aria-label={set.name}>
              <div className="rule-set-head">
                <button type="button" className="rule-set-name" aria-expanded={open} onClick={() => toggle(set.id)}>{open ? '▾' : '▸'} {set.name}</button>
                <span className="rule-count">{affected ? tr('{n} betroffen', { n: affected }) : ''}</span>
                <button type="button" onClick={() => onUnbind(column.id, set)} title={tr('Der Regelsatz bleibt erhalten')}>{tr('Lösen')}</button>
              </div>
              {open && (
                <>
                  {others.length > 0 && <p className="hint">{tr('Änderungen gelten auch für: {names}', { names: others.join(', ') })}</p>}
                  <RuleList id={set.id} rules={set.rules} ruleErrors={ruleErrors} count={(id) => count(id, column.id)} onChange={(rules, tag) => onChange(set, rules, tag)} />
                </>
              )}
            </section>
          );
        })}
      </div>
      <footer>
        <select
          id="bind-set" aria-label={tr('Regelsatz binden')} value=""
          onChange={(e) => {
            const set = sets.find((s) => s.id === e.target.value);
            if (set) onBind(column.id, set);
            else if (e.target.value === NEW) onCreate(column);
          }}
        >
          <option value="">{tr('+ Regelsatz binden …')}</option>
          {sets.filter((s) => !bound.includes(s)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          <option value={NEW}>{tr('Neuer Regelsatz …')}</option>
        </select>
        <button type="button" onClick={onOpenSets}>{tr('Regelsätze …')}</button>
      </footer>
    </FloatingWindow>
  );
}
