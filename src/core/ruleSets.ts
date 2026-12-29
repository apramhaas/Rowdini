import type { Column, Project, Rule, RuleSet } from './model';
import { newId } from './model';

/** Appends a number until the name is not in `taken`. */
export function setName(raw: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const base = raw.trim();
  let name = base;
  for (let n = 2; used.has(name); n++) name = `${base} ${n}`;
  return name;
}

const content = (rules: Rule[]) =>
  JSON.stringify(rules.map(({ id: _id, ...rule }) =>
    Object.entries(rule).filter(([, value]) => value !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))));

/** Compares the settings, whatever the ids. */
export const sameRules = (a: RuleSet, b: RuleSet): boolean => a.rules === b.rules || content(a.rules) === content(b.rules);

/** Makes the names unique. Sets with the same name and the same rules are merged. */
export function distinctSets(sets: RuleSet[]): RuleSet[] {
  const result: RuleSet[] = [];
  for (const set of sets) {
    if (result.some((other) => other.name === set.name && sameRules(other, set))) continue;
    result.push({ ...set, name: setName(set.name, result.map((s) => s.name)) });
  }
  return result;
}

/** Turns rules that belong to columns into one bound set per column, named after the column. */
export function setsOfColumns(columns: (Omit<Column, 'ruleSets'> & { rules: Rule[] })[]): Pick<Project, 'ruleSets' | 'columns'> {
  const ruleSets: RuleSet[] = [];
  return {
    ruleSets,
    columns: columns.map(({ id, name, rules }) => {
      if (!rules.length) return { id, name, ruleSets: [] };
      const set = { id: newId('s'), name, rules };
      ruleSets.push(set);
      return { id, name, ruleSets: [set.id] };
    }),
  };
}

/** Binds a set to a column. A set from the collection is copied into the project first. */
export function bindSet(project: Project, columnId: string, set: RuleSet): Project {
  const own = project.ruleSets.find((s) => s.name === set.name);
  const { id } = own ?? set;
  return {
    ...project,
    ruleSets: own ? project.ruleSets : [...project.ruleSets, set],
    columns: project.columns.map((c) =>
      c.id === columnId && !c.ruleSets.includes(id) ? { ...c, ruleSets: [...c.ruleSets, id] } : c),
  };
}

export const unbindSet = (project: Project, columnId: string, setId: string): Project => ({
  ...project,
  columns: project.columns.map((c) => (c.id === columnId ? { ...c, ruleSets: c.ruleSets.filter((id) => id !== setId) } : c)),
});

export const removeSet = (project: Project, setId: string): Project => ({
  ...project,
  ruleSets: project.ruleSets.filter((s) => s.id !== setId),
  columns: project.columns.map((c) => (c.ruleSets.includes(setId) ? { ...c, ruleSets: c.ruleSets.filter((id) => id !== setId) } : c)),
});

/** Gives the project's sets the rules of the sets of the same name. Bindings stay. */
export function updateSets(project: Project, sets: RuleSet[]): Project {
  let changed = false;
  const ruleSets = project.ruleSets.map((own) => {
    const update = sets.find((s) => s.name === own.name);
    if (!update || sameRules(own, update)) return own;
    changed = true;
    return { ...own, rules: update.rules };
  });
  return changed ? { ...project, ruleSets } : project;
}

/**
 * Carries edits of the project's sets over to the collection. A set of the collection only follows
 * while it equals the one in the project, so that a different version there is never overwritten.
 */
export function followEdits(collection: RuleSet[], before: RuleSet[], after: RuleSet[]): RuleSet[] {
  let next = collection;
  for (const set of after) {
    const old = before.find((s) => s.id === set.id);
    if (!old || old === set) continue;
    const at = next.findIndex((s) => s.name === old.name && sameRules(s, old));
    if (at < 0 || next.some((s, i) => i !== at && s.name === set.name)) continue;
    next = next.with(at, set);
  }
  return next;
}

/** All sets to choose from: those of the project, then those that only the collection has. */
export const availableSets = (project: Project, collection: RuleSet[]): RuleSet[] =>
  [...project.ruleSets, ...collection.filter((s) => !project.ruleSets.some((own) => own.name === s.name))]
    .sort((a, b) => a.name.localeCompare(b.name));
