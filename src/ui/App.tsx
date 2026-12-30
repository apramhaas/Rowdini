import { APP_ID, APP_NAME, EXTENSIONS, HELP_URL } from '../app';
import { formatNumber, language, tr } from '../i18n';
import { APP_COMMIT, APP_VERSION } from '../version';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { mergeByName, type Snippet } from '../core/library';
import { generate, templateProblems, type Generated } from '../core/generate';
import { columnName, emptyProject, isTableUntouched, newId, rowValues, type Block, type Column, type OutputFile, type Project, type Row, type Rule, type RuleSet } from '../core/model';
import { parseProject, ProjectFileError, serializeProject } from '../core/projectFile';
import { validate } from '../core/rules';
import { createSearch, findCells, stepTo } from '../core/search';
import { availableSets, bindSet, followEdits, removeSet, sameRules, setName, setsOfColumns, unbindSet, updateSets } from '../core/ruleSets';
import { sortRows, toCsv, type ImportedTable, type SortKey } from '../core/table';
import { render, renameVariable } from '../core/template';
import { ConditionError } from '../core/condition';
import { AboutDialog } from './AboutDialog';
import { Menu, NameDialog, type MenuItem } from './Dialogs';
import { FileDialog } from './FileDialog';
import { Grid, type CellChange, type GridHandle, type Selection } from './Grid';
import { loadRuleSets, loadSnippets, RuleSetsWindow, SnippetsWindow, storeRuleSets, storeSnippets } from './LibraryWindows';
import { ImportDialog } from './ImportDialog';
import { OutputDialog } from './OutputDialog';
import { applyLanguage, applyTheme, useDarkMode, useSaveFile } from './platform';
import { EMPTY_SEARCH, SearchBar, type SearchSettings } from './SearchBar';
import { TemplateEditor } from './TemplateEditor';
import { useFileDrop } from './useFileDrop';
import { useHistory } from './useHistory';
import { Icon } from './icons';

const STORAGE_KEY = `${APP_ID}-project`;
const UNSAVED_KEY = `${APP_ID}-unsaved`;
const ISSUES_SHOWN = 300;

/** States of the project that need no warning before closing: empty, opened or saved as a file. */
const saved = new WeakSet<Project>();

function loadProject(): Project {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Stored by version 0.1, when the rules belonged to the columns.
      const project: Project = parsed.ruleSets ? parsed : { ...parsed, ...setsOfColumns(parsed.columns) };
      if (sessionStorage.getItem(UNSAVED_KEY) === 'false') saved.add(project);
      return project;
    }
  } catch {
    // Without storage the program starts empty.
  }
  return savedProject(emptyProject());
}

function savedProject(project: Project): Project {
  saved.add(project);
  return project;
}

const mapOutputs = (project: Project, map: (file: OutputFile) => OutputFile): Project => ({
  ...project,
  outputs: project.outputs.map(map),
});

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function App() {
  const { value: project, change, undo, redo, canUndo, canRedo } = useHistory(loadProject);
  const { columns, ruleSets, rows, outputs, marker } = project;
  const dark = useDarkMode();
  const themeLabel = dark ? tr('Helle Ansicht einschalten') : tr('Dunkle Ansicht einschalten');
  const save = useSaveFile();
  const [lang, setLang] = useState(language);
  const switchLanguage = () => {
    const next = lang === 'de' ? 'en' : 'de';
    applyLanguage(next);
    setLang(next);
    setNotice('');
  };

  const grid = useRef<GridHandle>(null);
  const [focus, setFocus] = useState({ row: 0, column: 0 });
  const [sort, setSort] = useState<SortKey[]>([]);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [blockId, setBlockId] = useState(() => outputs[0]?.blocks.at(-1)?.id);
  const [pane, setPane] = useState<'preview' | 'problems'>('preview');
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const [naming, setNaming] = useState<{ title: string; value: string; save: (name: string) => void } | null>(null);
  const [output, setOutput] = useState<Generated | null>(null);
  /** A new object for every dropped file, so that the dialog starts again. */
  const [importing, setImporting] = useState<{ id: string; file?: File } | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [fileId, setFileId] = useState<string | null>(null);
  const [snippets, setSnippetsState] = useState(loadSnippets);
  /** The rule sets of this browser, for all projects. */
  const [collection, setCollectionState] = useState(loadRuleSets);
  const [snippetsOpen, setSnippetsOpen] = useState(false);
  const [ruleSetsOpen, setRuleSetsOpen] = useState(false);
  /** The rule set shown in the window. Without one it lists all of them. */
  const [ruleSetId, setRuleSetId] = useState<string | null>(null);
  const openRuleSets = (id: string | null = null) => {
    setRuleSetId(id);
    setRuleSetsOpen(true);
  };
  /** Output file chosen for the next snippet. Otherwise it is the one of the selected block. */
  const [snippetFileId, setSnippetFileId] = useState<string | null>(null);
  useEffect(() => setSnippetFileId(null), [blockId]);
  const [notice, setNotice] = useState('');
  /** Changes with every save, so that the stored state follows. */
  const [savedAt, setSavedAt] = useState(0);
  const opener = useRef<HTMLInputElement>(null);
  const [searchFocus, setSearchFocus] = useState<{ field: 'query' | 'replacement' } | null>(null);
  const [searchSettings, setSearchSettings] = useState(EMPTY_SEARCH);
  const [jump, setJump] = useState<{ position: number }>();
  const [topHeight, setTopHeight] = useState(54);
  const [paneWidth, setPaneWidth] = useState(38);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(project));
        sessionStorage.setItem(UNSAVED_KEY, String(!saved.has(project)));
      } catch {
        // Full or blocked storage only costs the restored state.
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [project, savedAt]);

  const current = useRef(project);
  current.current = project;
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!saved.has(current.current) || grid.current?.isEditing()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const validation = useMemo(() => validate(columns, ruleSets, rows, marker), [columns, ruleSets, rows, marker, lang]);
  const templates = useMemo(() => templateProblems({ columns, marker, outputs }), [columns, marker, outputs, lang]);
  const names = useMemo(() => columns.map((c) => c.name), [columns]);
  const ruleCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { ruleId } of validation.issues) if (ruleId) counts.set(ruleId, (counts.get(ruleId) ?? 0) + 1);
    return counts;
  }, [validation]);
  const ruleCount = (ruleId: string) => ruleCounts.get(ruleId) ?? 0;
  const problemCount = validation.issues.length + templates.length;

  /** Fixed when the filter is switched on, so that rows do not vanish while they are repaired. */
  const [filteredIds, setFilteredIds] = useState<Set<string>>(new Set());
  const shown = useMemo(() => {
    if (!onlyProblems) return { rows, numbers: undefined };
    const picked: Row[] = [];
    const numbers: number[] = [];
    rows.forEach((row, i) => {
      if (filteredIds.has(row.id)) picked.push(row), numbers.push(i + 1);
    });
    return { rows: picked, numbers };
  }, [rows, onlyProblems, filteredIds]);

  const file = outputs.find((f) => f.blocks.some((b) => b.id === blockId));
  const block = file?.blocks.find((b) => b.id === blockId);
  const currentRow = shown.rows[Math.min(focus.row, shown.rows.length - 1)];

  const preview = useMemo(() => {
    if (!block) return { text: '' };
    if (block.type === 'simple') return { text: block.text };
    if (!currentRow) return { text: '' };
    const group = file?.groupBy;
    const row = block.type === 'serial' && group
      ? (rows.find((r) => r.cells[group] === currentRow.cells[group]) ?? currentRow)
      : currentRow;
    try {
      return { text: render(block.text, rowValues(columns, row), marker) };
    } catch (error) {
      if (error instanceof ConditionError) return { text: '', error: error.message };
      throw error;
    }
  }, [block, file, rows, currentRow, columns, marker, lang]);

  // Table ---------------------------------------------------------------

  const setCells = (changes: CellChange[], update?: (project: Project) => Project) =>
    change((p) => {
      const base = update ? update(p) : p;
      const byRow = new Map<string, CellChange[]>();
      for (const c of changes) byRow.set(c.rowId, [...(byRow.get(c.rowId) ?? []), c]);
      let changed = base !== p;
      const nextRows = base.rows.map((row) => {
        const own = byRow.get(row.id)?.filter((c) => (row.cells[c.columnId] ?? '') !== c.value);
        if (!own?.length) return row;
        changed = true;
        return { ...row, cells: { ...row.cells, ...Object.fromEntries(own.map((c) => [c.columnId, c.value])) } };
      });
      return changed ? { ...base, rows: nextRows } : p;
    });

  const fill = (changes: CellChange[], copied: boolean) => {
    setCells(changes);
    if (!copied) setNotice(tr('Ausgefüllt. Mit gedrückter Strg-Taste wird nur kopiert.'));
  };

  const paste = (data: string[][], at: Selection) => {
    const width = Math.max(...data.map((line) => line.length));
    const single = data.length === 1 && width === 1;
    const height = single ? at.bottom - at.top + 1 : data.length;
    const span = single ? at.right - at.left + 1 : width;

    const allColumns = [...columns];
    while (allColumns.length < at.left + span)
      allColumns.push({ id: newId('c'), name: columnName(tr('Spalte'), allColumns.map((c) => c.name)), ruleSets: [] });
    const newRows: Row[] = [];
    const targets = [...shown.rows];
    while (targets.length < at.top + height) {
      const row = { id: newId('z'), cells: {} };
      newRows.push(row);
      targets.push(row);
    }
    const changes: CellChange[] = [];
    for (let y = 0; y < height; y++)
      for (let x = 0; x < span; x++)
        changes.push({
          rowId: targets[at.top + y].id,
          columnId: allColumns[at.left + x].id,
          value: single ? data[0][0] : (data[y][x] ?? ''),
        });
    if (onlyProblems && newRows.length) setFilteredIds((ids) => new Set([...ids, ...newRows.map((r) => r.id)]));
    setCells(changes, (p) =>
      newRows.length || allColumns.length > columns.length ? { ...p, columns: allColumns, rows: [...p.rows, ...newRows] } : p);
  };

  const applySort = (keys: SortKey[]) => {
    setSort(keys);
    if (keys.length) change((p) => ({ ...p, rows: sortRows(p.rows, keys) }));
  };
  const toggleSort = (columnId: string, add: boolean) => {
    const current = sort.find((k) => k.columnId === columnId);
    const key: SortKey = { columnId, direction: current?.direction === 'asc' ? 'desc' : 'asc' };
    if (!add) applySort([key]);
    else applySort(current ? sort.map((k) => (k === current ? key : k)) : [...sort, key]);
  };

  const insertRows = (count: number, anchor: Row | undefined, after: boolean) => {
    const added = Array.from({ length: count }, (): Row => ({ id: newId('z'), cells: {} }));
    if (onlyProblems) setFilteredIds((ids) => new Set([...ids, ...added.map((r) => r.id)]));
    change((p) => {
      const at = anchor ? p.rows.findIndex((r) => r.id === anchor.id) + (after ? 1 : 0) : p.rows.length;
      return { ...p, rows: [...p.rows.slice(0, at), ...added, ...p.rows.slice(at)] };
    });
  };
  const appendRow = () => {
    insertRows(1, undefined, true);
    const at = shown.rows.length;
    setTimeout(() => grid.current?.focusCell(at, 0), 120);
  };
  const deleteRows = (selected: Row[]) => {
    const ids = new Set(selected.map((r) => r.id));
    change((p) => ({ ...p, rows: p.rows.filter((r) => !ids.has(r.id)) }));
  };
  /** Columns stay with their rule sets, ready for the next import. */
  const deleteAllRows = () => {
    setSort([]);
    setOnlyProblems(false);
    setFocus({ row: 0, column: 0 });
    change((p) => ({ ...p, rows: [] }));
    setNotice(tr('Alle Zeilen gelöscht, Spalten und Regeln bleiben'));
  };

  const insertColumn = (at: number) => {
    const column: Column = { id: newId('c'), name: columnName(tr('Spalte'), names), ruleSets: [] };
    change((p) => ({ ...p, columns: [...p.columns.slice(0, at), column, ...p.columns.slice(at)] }));
    renameColumn(column);
  };
  const renameColumn = (column: Column) =>
    setNaming({
      title: tr('Spalte benennen'),
      value: column.name,
      save: (raw) =>
        change((p) => {
          const old = p.columns.find((c) => c.id === column.id);
          const name = columnName(raw, p.columns.filter((c) => c.id !== column.id).map((c) => c.name));
          if (!old || old.name === name) return p;
          const rename = (text: string) => renameVariable(text, old.name, name, p.marker);
          const renamed = mapOutputs(p, (f) => ({
            ...f,
            blocks: f.blocks.map((b) => (b.type !== 'simple' ? { ...b, text: rename(b.text) } : b)),
            fileName: f.groupBy ? rename(f.fileName) : f.fileName,
          }));
          // Under a new id, so that the collection keeps the conditions as they are for other projects.
          const replaced = new Map(p.ruleSets
            .map((s): [string, RuleSet] => [s.id, { ...s, id: newId('s'), rules: s.rules.map((r) => (r.when ? { ...r, when: rename(r.when) } : r)) }])
            .filter(([id, s]) => !sameRules(s, p.ruleSets.find((o) => o.id === id)!)));
          return {
            ...renamed,
            columns: p.columns.map((c) => ({
              ...c,
              name: c.id === column.id ? name : c.name,
              ruleSets: c.ruleSets.map((id) => replaced.get(id)?.id ?? id),
            })),
            ruleSets: p.ruleSets.map((s) => replaced.get(s.id) ?? s),
          };
        }),
    });
  const deleteColumn = (column: Column) => {
    setSort((keys) => keys.filter((k) => k.columnId !== column.id));
    change((p) => ({ ...p, columns: p.columns.filter((c) => c.id !== column.id) }));
  };

  const openGridMenu = async ({ x, y, row, column }: { x: number; y: number; row?: number; column?: number }) => {
    const items: MenuItem[] = [];
    if (row !== undefined) {
      const selected = await grid.current?.selection();
      const picked = selected ? shown.rows.slice(selected.top, selected.bottom + 1) : [shown.rows[row]];
      const n = picked.length;
      items.push(
        { label: n === 1 ? tr('Zeile darüber einfügen') : tr('{n} Zeilen darüber einfügen', { n }), run: () => insertRows(picked.length, picked[0], false) },
        { label: n === 1 ? tr('Zeile darunter einfügen') : tr('{n} Zeilen darunter einfügen', { n }), run: () => insertRows(picked.length, picked[picked.length - 1], true) },
        { label: n === 1 ? tr('Zeile löschen') : tr('{n} Zeilen löschen', { n }), run: () => deleteRows(picked) },
      );
    }
    const target = column === undefined ? undefined : columns[column];
    if (target && column !== undefined) {
      if (items.length) items.push('-');
      items.push(
        ...ruleSets.filter((s) => target.ruleSets.includes(s.id)).map((s): MenuItem => (
          { label: tr('Regelsatz „{name}“ …', { name: s.name }), run: () => openRuleSets(s.id) })),
        { label: tr('Regelsätze …'), run: () => openRuleSets() },
        { label: tr('Spalte umbenennen …'), run: () => renameColumn(target) },
        '-',
        { label: tr('Aufsteigend sortieren'), run: () => applySort([{ columnId: target.id, direction: 'asc' }]) },
        { label: tr('Absteigend sortieren'), run: () => applySort([{ columnId: target.id, direction: 'desc' }]) },
        '-',
        { label: tr('Spalte links einfügen …'), run: () => insertColumn(column) },
        { label: tr('Spalte rechts einfügen …'), run: () => insertColumn(column + 1) },
        { label: tr('Nach links verschieben'), disabled: column === 0, run: () => change((p) => ({ ...p, columns: move(p.columns, column, column - 1) })) },
        { label: tr('Nach rechts verschieben'), disabled: column === columns.length - 1, run: () => change((p) => ({ ...p, columns: move(p.columns, column, column + 1) })) },
        { label: tr('Spalte löschen'), disabled: columns.length === 1, run: () => deleteColumn(target) },
      );
    }
    setMenu({ x, y, items });
  };

  // Rule sets -------------------------------------------------------------

  const setCollection = (next: RuleSet[]) => {
    setCollectionState(next);
    warnIfNotStored(storeRuleSets(next));
  };
  const before = useRef(ruleSets);
  useEffect(() => {
    const next = followEdits(collection, before.current, ruleSets);
    before.current = ruleSets;
    if (next !== collection) setCollection(next);
  }, [ruleSets]);

  const sets = useMemo(() => availableSets(project, collection), [ruleSets, collection]);
  const setNames = sets.map((s) => s.name);
  /** Sets that no column has used yet are only in the collection. */
  const updateSet = (set: RuleSet, patch: Partial<RuleSet>, tag?: string) => {
    const update = (list: RuleSet[]) => list.map((s) => (s.id === set.id ? { ...s, ...patch } : s));
    if (ruleSets.some((s) => s.id === set.id)) change((p) => ({ ...p, ruleSets: update(p.ruleSets) }), tag);
    else setCollection(update(collection));
  };
  const setRules = (set: RuleSet, rules: Rule[], tag?: string) => updateSet(set, { rules }, tag);
  const renameSet = (set: RuleSet) =>
    setNaming({
      title: tr('Regelsatz benennen'), value: set.name,
      save: (name) => updateSet(set, { name: setName(name, setNames.filter((n) => n !== set.name)) }),
    });
  const bind = (columnId: string, set: RuleSet) => change((p) => bindSet(p, columnId, set));
  const unbind = (columnId: string, set: RuleSet) => change((p) => unbindSet(p, columnId, set.id));
  const createSet = (name: string): RuleSet => {
    const set = { id: newId('s'), name: setName(name, setNames), rules: [] };
    setCollection([...collection, set]);
    return set;
  };
  const createUnbound = (created: (id: string) => void) =>
    setNaming({ title: tr('Regelsatz benennen'), value: setName(tr('Regelsatz'), setNames), save: (name) => created(createSet(name).id) });
  const collected = (set: RuleSet) => collection.find((s) => s.name === set.name);
  const setState = (set: RuleSet) => {
    const other = collected(set);
    return !other ? 'missing' : sameRules(set, other) ? 'same' : 'different';
  };
  const deleteSet = (set: RuleSet) => {
    // A different version in the collection stays.
    setCollection(collection.filter((s) => s.name !== set.name || !sameRules(s, set)));
    if (ruleSets.some((s) => s.id === set.id)) change((p) => removeSet(p, set.id));
  };
  const importSets = (added: RuleSet[]) => {
    setCollection(mergeByName(collection, added));
    change((p) => updateSets(p, added));
  };

  // Search ----------------------------------------------------------------

  const searchedColumn = columns.find((c) => c.id === searchSettings.columnId);
  const search = useMemo(
    () => (searchFocus ? createSearch(searchSettings.query, searchSettings) : null),
    [!searchFocus, searchSettings.query, searchSettings.matchCase, searchSettings.wholeCell],
  );
  const find = (within: SearchSettings) => {
    const wanted = createSearch(within.query, within);
    // A deleted column no longer limits the search.
    const only = columns.find((c) => c.id === within.columnId)?.id;
    return wanted ? findCells(shown.rows, columns.map((c) => c.id), wanted, only) : [];
  };
  const found = useMemo(() => (searchFocus ? find(searchSettings) : []), [!searchFocus, searchSettings, shown.rows, columns]);
  const foundIndex = found.findIndex((f) => f.row === focus.row && f.column === focus.column);
  const openSearch = (field: 'query' | 'replacement') => {
    // Otherwise the table would also take what is typed into the search field.
    grid.current?.clearFocus();
    setSearchFocus({ field });
  };
  const closeSearch = () => {
    setSearchFocus(null);
    if (currentRow) grid.current?.focusCell(shown.rows.indexOf(currentRow), Math.min(focus.column, columns.length - 1));
  };
  const showFound = (list: typeof found, index: number) => {
    if (index < 0) return;
    const { row, column } = list[index];
    grid.current?.clearFocus();
    grid.current?.reveal(row, column);
    setFocus({ row, column });
  };
  const changeSearch = (next: SearchSettings) => {
    setSearchSettings(next);
    const list = find(next);
    // Stay where the text already matches, otherwise go to the next place.
    if (!list.some((f) => f.row === focus.row && f.column === focus.column)) showFound(list, stepTo(list, focus));
  };
  const stepSearch = (backwards: boolean) => showFound(found, stepTo(found, focus, backwards));
  const replaceIn = (cells: typeof found) =>
    setCells(cells.map((f) => {
      const { id, cells: values } = shown.rows[f.row];
      const columnId = columns[f.column].id;
      return { rowId: id, columnId, value: search!.replace(values[columnId] ?? '', searchSettings.replacement) };
    }));
  const replaceFound = () => {
    if (foundIndex >= 0) replaceIn([found[foundIndex]]);
    // The first press only shows the place, so that nothing changes unseen.
    stepSearch(false);
  };
  const replaceAllFound = () => {
    replaceIn(found);
    setNotice(tr('{n} Zellen geändert', { n: formatNumber(found.length) }));
  };

  // Problems --------------------------------------------------------------

  const toggleFilter = () => {
    if (!onlyProblems) setFilteredIds(new Set(validation.byCell.keys()));
    setOnlyProblems(!onlyProblems);
    setFocus({ row: 0, column: 0 });
  };
  const goTo = (rowId: string, columnId: string) => {
    let index = shown.rows.findIndex((r) => r.id === rowId);
    const column = columns.findIndex((c) => c.id === columnId);
    if (index < 0) {
      setOnlyProblems(false);
      index = rows.findIndex((r) => r.id === rowId);
      setTimeout(() => grid.current?.focusCell(index, column), 150);
    } else grid.current?.focusCell(index, column);
    setFocus({ row: index, column });
  };
  const nextProblem = () => {
    const cells = validation.issues;
    if (!cells.length) return;
    const current = currentRow ? rows.indexOf(currentRow) : -1;
    const order = new Map(columns.map((c, i) => [c.id, i]));
    const next = cells.find((i) => i.rowIndex > current || (i.rowIndex === current && order.get(i.columnId)! > focus.column)) ?? cells[0];
    goTo(next.rowId, next.columnId);
  };
  const trimAll = () =>
    setCells(validation.issues.filter((i) => i.fix === 'trim').map((i) => ({
      rowId: i.rowId, columnId: i.columnId, value: rows[i.rowIndex].cells[i.columnId].trim(),
    })));
  const blanks = validation.issues.filter((i) => i.fix === 'trim').length;

  // Blocks ----------------------------------------------------------------

  const updateBlock = (id: string, patch: Partial<Block>, tag?: string) =>
    change((p) => mapOutputs(p, (f) => ({ ...f, blocks: f.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) })), tag);
  const addBlock = (fileId: string, type: Block['type']) => {
    const added: Block = { id: newId('b'), type, name: { simple: tr('Einfach'), repeated: tr('Wiederholt'), serial: tr('Serienfeld') }[type], text: '' };
    change((p) => mapOutputs(p, (f) => (f.id === fileId ? { ...f, blocks: [...f.blocks, added] } : f)));
    setBlockId(added.id);
  };
  const warnIfNotStored = (stored: boolean) => {
    if (!stored) setNotice(tr('Die Liste lässt sich hier nicht dauerhaft speichern. Exportiere sie als Datei.'));
  };
  const setSnippets = (next: Snippet[]) => {
    setSnippetsState(next);
    warnIfNotStored(storeSnippets(next));
  };
  const saveSnippet = (name: string, { type, text }: Block) => {
    setNotice(tr('„{name}“ gespeichert', { name }));
    setSnippets(mergeByName(snippets, [{ id: newId('s'), name, type, text }]));
  };
  const snippetTarget = outputs.find((f) => f.id === snippetFileId) ?? file ?? outputs[0];
  const insertSnippet = ({ type, name, text }: Snippet) => {
    const target = snippetTarget;
    if (!target) {
      setNotice(tr('Lege zuerst eine Ausgabedatei an.'));
      return;
    }
    const added: Block = { id: newId('b'), type: type === 'serial' && !target.groupBy ? 'repeated' : type, name, text };
    change((p) => mapOutputs(p, (f) => (f.id === target.id ? { ...f, blocks: [...f.blocks, added] } : f)));
    setBlockId(added.id);
  };
  const addFile = () => {
    const added: Block = { id: newId('b'), type: 'repeated', name: tr('Wiederholt'), text: '' };
    change((p) => ({ ...p, outputs: [...p.outputs, { id: newId('f'), fileName: `${tr('Ausgabe')}${p.outputs.length + 1}.txt`, encoding: 'utf-8', lineEnding: 'lf', blocks: [added] }] }));
    setBlockId(added.id);
  };
  const fileMenu = (f: OutputFile): MenuItem[] => [
    { label: tr('Einfachen Block hinzufügen'), run: () => addBlock(f.id, 'simple') },
    { label: tr('Wiederholten Block hinzufügen'), run: () => addBlock(f.id, 'repeated') },
    { label: tr('Serienfeld hinzufügen'), disabled: !f.groupBy, run: () => addBlock(f.id, 'serial') },
    { label: tr('Baustein einfügen …'), run: () => { setSnippetFileId(f.id); setSnippetsOpen(true); } },
    '-',
    { label: tr('Eigenschaften …'), run: () => setFileId(f.id) },
    { label: tr('Datei löschen'), run: () => change((p) => ({ ...p, outputs: p.outputs.filter((o) => o.id !== f.id) })) },
  ];
  const blockMenu = (f: OutputFile, b: Block): MenuItem[] => {
    const at = f.blocks.indexOf(b);
    const reorder = (to: number) => change((p) => mapOutputs(p, (o) => (o.id === f.id ? { ...o, blocks: move(o.blocks, at, to) } : o)));
    return [
      { label: tr('Umbenennen …'), run: () => setNaming({ title: tr('Block benennen'), value: b.name, save: (name) => updateBlock(b.id, { name }) }) },
      '-',
      { label: tr('Einmal schreiben'), disabled: b.type === 'simple', run: () => updateBlock(b.id, { type: 'simple' }) },
      { label: tr('Je Zeile schreiben'), disabled: b.type === 'repeated', run: () => updateBlock(b.id, { type: 'repeated' }) },
      { label: tr('Als Serienfeld schreiben'), disabled: b.type === 'serial' || !f.groupBy, run: () => updateBlock(b.id, { type: 'serial' }) },
      '-',
      { label: tr('Als Baustein speichern …'), run: () => setNaming({ title: tr('Baustein benennen'), value: b.name, save: (name) => saveSnippet(name, b) }) },
      { label: tr('Nach oben'), disabled: at === 0, run: () => reorder(at - 1) },
      { label: tr('Nach unten'), disabled: at === f.blocks.length - 1, run: () => reorder(at + 1) },
      { label: tr('Löschen'), run: () => change((p) => mapOutputs(p, (o) => (o.id === f.id ? { ...o, blocks: o.blocks.filter((x) => x.id !== b.id) } : o))) },
    ];
  };
  const menuBelow = (element: Element, items: MenuItem[]) => {
    const box = element.getBoundingClientRect();
    setMenu({ x: box.left, y: box.bottom + 4, items });
  };

  // Application -----------------------------------------------------------

  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  keys.current = (event) => {
    if (event.key === 'F8') {
      event.preventDefault();
      nextProblem();
      return;
    }
    if (!(event.ctrlKey || event.metaKey)) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      showOutput();
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 's' || key === 'o') {
      event.preventDefault();
      if (key === 's') saveProject();
      else opener.current?.click();
      return;
    }
    // In the template editor and in dialogs the search of the browser is the right one.
    if ((key === 'f' || key === 'h') && !event.shiftKey && !event.altKey) {
      if ((event.target as Element).closest?.('.cm-editor, dialog')) return;
      event.preventDefault();
      openSearch(key === 'f' ? 'query' : 'replacement');
      return;
    }
    // Text fields and the template editor have their own undo.
    if ((event.target as Element).closest?.('input, textarea, .cm-editor')) return;
    if (key === 'z') (event.shiftKey ? redo : undo)();
    else if (key === 'y') redo();
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      // A shortcut works with the table as it is shown, including the cell that is being edited.
      const target = event.target as HTMLElement;
      const shortcut = event.key === 'F8' || ((event.ctrlKey || event.metaKey) && ['enter', 's', 'o', 'f', 'h'].includes(event.key.toLowerCase()));
      if (shortcut && target.closest?.('revogr-edit')) flushSync(() => target.blur());
      keys.current(event);
    };
    window.addEventListener('keydown', listener, true);
    return () => window.removeEventListener('keydown', listener, true);
  }, []);

  const drag = (event: ReactPointerEvent, vertical: boolean) => {
    const box = event.currentTarget.parentElement!.getBoundingClientRect();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const onMove = (e: Event) => {
      const { clientX, clientY } = e as PointerEvent;
      if (vertical) setTopHeight(Math.max(20, Math.min(80, ((clientY - box.top) / box.height) * 100)));
      else setPaneWidth(Math.max(20, Math.min(65, ((box.right - clientX) / box.width) * 100)));
    };
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', onMove), { once: true });
  };

  const closeMenu = useCallback(() => setMenu(null), []);
  const showOutput = () => setOutput(generate(project));

  // Files -----------------------------------------------------------------

  const saveAs = async (fileName: string, text: string): Promise<boolean> => {
    if (!save) {
      setNotice(tr('Speichern ist in dieser Ansicht nicht möglich.'));
      return false;
    }
    try {
      await save(fileName, new Blob([text], { type: 'text/plain' }));
      setNotice(tr('„{name}“ gespeichert', { name: fileName }));
      return true;
    } catch {
      setNotice(tr('Die Datei wurde nicht gespeichert.'));
      return false;
    }
  };
  const baseName = project.name.replace(/[\\/:*?"<>|]+/g, '_');
  const saveProject = async (withRows = true) => {
    const done = await saveAs(`${baseName}${EXTENSIONS.project}`, serializeProject(project, withRows));
    if (!done || (!withRows && rows.length)) return;
    saved.add(project);
    setSavedAt(Date.now());
  };
  const exportTable = () =>
    saveAs(`${baseName}.csv`, `\uFEFF${toCsv([names, ...rows.map((r) => columns.map((c) => r.cells[c.id] ?? ''))])}`);
  const show = (next: Project) => {
    setSort([]);
    setOnlyProblems(false);
    setFocus({ row: 0, column: 0 });
    change(() => savedProject(next));
    setBlockId(next.outputs[0]?.blocks[0]?.id);
  };
  const openProject = async (chosen: File | undefined) => {
    if (!chosen) return;
    try {
      const next = parseProject(await chosen.text());
      const unsaved = !saved.has(current.current);
      show(next);
      setNotice(tr(unsaved ? '„{name}“ geöffnet. Rückgängig holt das ungespeicherte Projekt zurück.' : '„{name}“ geöffnet', { name: chosen.name }));
    } catch (error) {
      setNotice(error instanceof ProjectFileError ? error.message : tr('Die Datei lässt sich nicht lesen.'));
    }
  };
  const dropFiles = ([dropped, ...others]: File[]) => {
    // An open dialog comes first. Only the import can use another file.
    if (!dropped || (!importing && document.querySelector('dialog[open]'))) return;
    if (others.length) setNotice(tr('Lege bitte nur eine Datei ab.'));
    else if (/\.json$/i.test(dropped.name)) {
      setImporting(null);
      openProject(dropped);
    } else if (/\.(xls[xmb]?|ods)$/i.test(dropped.name))
      setNotice(tr('Speichere die Tabelle zuerst als CSV oder kopiere den Bereich direkt in die Tabelle.'));
    else setImporting({ id: newId(), file: dropped });
  };
  const dragging = useFileDrop(dropFiles);
  const newProject = () => show(emptyProject());
  /** Columns are matched by name, so that rules and templates stay in place. */
  const importRows = (table: ImportedTable, replaceRows: boolean) => {
    const replace = replaceRows || isTableUntouched(project);
    setSort([]);
    setOnlyProblems(false);
    const taken: string[] = [];
    const named = table.headings.some((h) => h !== '');
    const imported = table.headings.map((heading, i): Column => {
      const byPosition = !named && !replace ? columns[i] : undefined;
      const name = columnName(heading || byPosition?.name || `${tr('Spalte')}${i + 1}`, taken);
      taken.push(name);
      return columns.find((c) => c.name === name) ?? { id: newId('c'), name, ruleSets: [] };
    });
    const added = table.rows.map((cells): Row => ({ id: newId('z'), cells: Object.fromEntries(imported.map((c, i) => [c.id, cells[i]])) }));
    // A split by a column that is gone is reported as a template problem.
    change((p) => ({
      ...p,
      columns: replace ? imported : [...p.columns, ...imported.filter((c) => !p.columns.some((o) => o.id === c.id))],
      rows: replace ? added : [...p.rows.filter((r) => Object.values(r.cells).some(Boolean)), ...added],
    }));
    setNotice(tr('{n} Zeilen importiert', { n: formatNumber(added.length) }));
  };
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const edited = outputs.find((f) => f.id === fileId);
  const issues = validation.issues.slice(0, ISSUES_SHOWN);
  const columnNames = new Map(columns.map((c) => [c.id, c.name]));

  return (
    <div className="app">
      <div className="toolbar" role="toolbar" aria-label={tr('Werkzeuge')}>
        <h1>{APP_NAME} <small>{project.name}</small></h1>
        <input ref={opener} id="open-project" type="file" accept=".json" hidden onChange={(e) => { openProject(e.target.files?.[0]); e.target.value = ''; }} />
        <button type="button" onClick={(e) => menuBelow(e.currentTarget, [
          { label: tr('Neues Projekt'), run: newProject },
          { label: tr('Projekt öffnen … (Strg+O)'), run: () => opener.current?.click() },
          { label: tr('Projekt speichern (Strg+S)'), run: () => saveProject() },
          { label: tr('Ohne Tabellendaten speichern'), run: () => saveProject(false) },
          { label: tr('Projekt umbenennen …'), run: () => setNaming({ title: tr('Projekt benennen'), value: project.name, save: (name) => change((p) => ({ ...p, name })) }) },
          '-',
          { label: tr('Tabelle importieren …'), run: () => setImporting({ id: newId() }) },
          { label: tr('Tabelle als CSV exportieren'), run: exportTable },
          { label: tr('Alle Tabellenzeilen löschen'), disabled: !rows.length, run: deleteAllRows },
          '-',
          { label: tr('Bausteine …'), run: () => setSnippetsOpen(true) },
          { label: tr('Regelsätze …'), run: () => openRuleSets() },
          '-',
          { label: lang === 'de' ? 'Switch to English' : 'Auf Deutsch umstellen', run: switchLanguage },
          { label: tr('Über {name} …', { name: APP_NAME }), run: () => setAboutOpen(true) },
        ])}>{tr('Datei ▾')}</button>
        <button type="button" className="tool" onClick={undo} disabled={!canUndo} aria-label={tr('Rückgängig')} title={tr('Rückgängig (Strg+Z)')}><Icon name="undo" /></button>
        <button type="button" className="tool" onClick={redo} disabled={!canRedo} aria-label={tr('Wiederholen')} title={tr('Wiederholen (Strg+Y)')}><Icon name="redo" /></button>
        <i />
        <button type="button" className="tool" onClick={appendRow} aria-label={tr('Zeile am Ende anfügen')} title={tr('Zeile am Ende anfügen')}><Icon name="addRow" /></button>
        <button type="button" className="tool" onClick={() => insertColumn(columns.length)} aria-label={tr('Spalte am Ende anfügen')} title={tr('Spalte am Ende anfügen')}><Icon name="addColumn" /></button>
        <button type="button" className="tool" aria-pressed={!!searchFocus} onClick={() => (searchFocus ? closeSearch() : openSearch('query'))} aria-label={tr('Suchen und ersetzen')} title={tr('Suchen und ersetzen (Strg+F)')}><Icon name="search" /></button>
        <button type="button" className="tool" aria-pressed={ruleSetsOpen} onClick={() => (ruleSetsOpen ? setRuleSetsOpen(false) : openRuleSets())} aria-label={tr('Regelsätze')} title={tr('Regelsätze')}><Icon name="ruleSets" /></button>
        <span className="spacer" />
        <a className="button tool" href={HELP_URL[lang]} target="_blank" rel="noopener" aria-label={tr('Hilfe')} title={tr('Öffnet die Hilfe auf GitHub')}><Icon name="help" /></a>
        <button type="button" className="tool" onClick={() => applyTheme(!dark)} aria-label={themeLabel} title={themeLabel}><Icon name={dark ? 'sun' : 'moon'} /></button>
        <button type="button" className="primary" title={tr('Strg+Enter')} onClick={showOutput}>{tr('Ausgabe erzeugen')}</button>
      </div>

      <main>
        <section className="top" style={{ flexBasis: `${topHeight}%` }} aria-label={tr('Tabelle')}>
          {searchFocus && (
            <SearchBar
              settings={searchSettings} columns={columns} count={found.length} index={foundIndex} focus={searchFocus}
              onChange={changeSearch} onStep={stepSearch} onReplace={replaceFound} onReplaceAll={replaceAllFound} onClose={closeSearch}
            />
          )}
          <Grid
            ref={grid} columns={columns} rows={shown.rows} numbers={shown.numbers} validation={validation} sort={sort} dark={dark}
            search={search} searchColumnId={searchedColumn?.id} marked={foundIndex < 0 ? undefined : found[foundIndex]}
            onEdit={setCells} onFill={fill} onPaste={paste} onSort={toggleSort} onMenu={openGridMenu}
            onFocus={(row, column) => setFocus({ row, column })}
          />
        </section>
        <div className="splitter horizontal" onPointerDown={(e) => drag(e, true)} />
        <section className="bottom" aria-label={tr('Vorlage')}>
          <nav className="tree" aria-label={tr('Ausgabedateien')}>
            {outputs.map((f) => (
              <div key={f.id}>
                <div className="tree-file" onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, items: fileMenu(f) }); }}>
                  <button type="button" className="tree-title" title={tr('Eigenschaften')} onClick={() => setFileId(f.id)}>
                    {f.fileName}{f.groupBy && <small>{tr('Serie')}</small>}
                    {templates.some((t) => t.fileId === f.id && !t.blockId) && <em title={tr('Fehler im Dateinamen oder in der Serienspalte')}>!</em>}
                  </button>
                  <button type="button" className="icon" aria-label={tr('Menü für {name}', { name: f.fileName })} onClick={(e) => menuBelow(e.currentTarget, fileMenu(f))}>⋯</button>
                </div>
                {f.blocks.map((b) => (
                  <div key={b.id} className="tree-block" data-active={b.id === blockId} onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, items: blockMenu(f, b) }); }}>
                    <button type="button" className="tree-name" aria-current={b.id === blockId} onClick={() => setBlockId(b.id)}>
                      {b.name}
                      <small>{{ simple: tr('einmal'), repeated: tr('je Zeile'), serial: tr('je Datei') }[b.type]}</small>
                      {templates.some((t) => t.blockId === b.id) && <em title={tr('Fehler in der Vorlage')}>!</em>}
                    </button>
                    <button type="button" className="icon" aria-label={tr('Menü für {name}', { name: b.name })} onClick={(e) => menuBelow(e.currentTarget, blockMenu(f, b))}>⋯</button>
                  </div>
                ))}
              </div>
            ))}
            <button type="button" className="tree-add" onClick={addFile}>{tr('+ Ausgabedatei')}</button>
          </nav>
          <div className="editor">
            {block ? (
              <TemplateEditor key={block.id} text={block.text} names={names} marker={marker} active={block.type !== 'simple'} jump={jump} onChange={(text) => updateBlock(block.id, { text }, `text-${block.id}`)} />
            ) : <p className="hint">{tr('Wähle links einen Block aus oder lege eine Ausgabedatei an.')}</p>}
          </div>
          <div className="splitter vertical" onPointerDown={(e) => drag(e, false)} />
          <div className="pane" style={{ flexBasis: `${paneWidth}%` }}>
            <div className="tabs" role="tablist">
              <button type="button" role="tab" aria-selected={pane === 'preview'} onClick={() => setPane('preview')}>{tr('Vorschau')}</button>
              <button type="button" role="tab" aria-selected={pane === 'problems'} onClick={() => setPane('problems')}>{tr('Probleme')} ({problemCount})</button>
              <span>{pane === 'preview' && block && block.type !== 'simple' && currentRow ? tr('Zeile {n}', { n: rows.indexOf(currentRow) + 1 }) : ''}</span>
            </div>
            {pane === 'preview' ? (
              preview.error ? <p className="rule-error">{preview.error}</p> : <pre className="preview" tabIndex={0}>{preview.text || tr('Keine Ausgabe für diese Zeile.')}</pre>
            ) : (
              <div className="problems">
                {problemCount === 0 && <p className="hint">{tr('Alles in Ordnung.')}</p>}
                {blanks > 0 && <button type="button" className="fix" onClick={trimAll}>{tr('Leerzeichen am Rand entfernen')} ({blanks})</button>}
                {templates.map((t, i) => (
                  <button key={`t${i}`} type="button" className="problem is-error" onClick={() => { if (t.blockId) { setBlockId(t.blockId); setJump({ position: t.from }); } else setFileId(t.fileId); }}>
                    <b>{t.blockId ? tr('{block}, Zeile {n}', { block: t.blockName, n: t.line }) : t.blockName}</b> {t.message}
                  </button>
                ))}
                {issues.map((issue, i) => (
                  <button key={i} type="button" className={`problem is-${issue.severity}`} onClick={() => goTo(issue.rowId, issue.columnId)}>
                    <b>{tr('Zeile {n}, {column}', { n: issue.rowIndex + 1, column: columnNames.get(issue.columnId) ?? '' })}</b> {issue.message}
                  </button>
                ))}
                {validation.issues.length > ISSUES_SHOWN && <p className="hint">{tr('Es werden die ersten {shown} von {n} angezeigt.', { shown: ISSUES_SHOWN, n: formatNumber(validation.issues.length) })}</p>}
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="status">
        <span>{tr(onlyProblems ? '{n} Zeilen, {shown} gezeigt' : '{n} Zeilen', { n: formatNumber(rows.length), shown: shown.rows.length })}</span>
        <span className="is-error">{tr('{n} Fehler', { n: validation.errors + templates.length })}</span>
        <span className="is-warning">{tr('{n} Warnungen', { n: validation.warnings })}</span>
        <button type="button" onClick={nextProblem} disabled={!validation.issues.length}>{tr('Nächstes Problem (F8)')}</button>
        <button type="button" aria-pressed={onlyProblems} onClick={toggleFilter} disabled={!onlyProblems && !validation.issues.length}>{tr('Nur Zeilen mit Problemen')}</button>
        <span className="spacer" />
        <span role="status" className="notice">{notice}</span>
        <span className="version" title={APP_COMMIT && tr('Softwarestand {commit}', { commit: APP_COMMIT })}>{tr('Version {version}', { version: APP_VERSION })}</span>
      </footer>

      {dragging && <div className="drop"><p>{tr('CSV-Datei importieren oder Projekt öffnen: hier ablegen')}</p></div>}
      {menu && <Menu {...menu} onClose={closeMenu} />}
      {naming && <NameDialog key={naming.title + naming.value} title={naming.title} value={naming.value} onSave={naming.save} onClose={() => setNaming(null)} />}
      {snippetsOpen && (
        <SnippetsWindow
          snippets={snippets} target={snippetTarget?.fileName} onChange={setSnippets} saveFile={saveAs}
          onInsert={insertSnippet} onSave={block ? (name) => saveSnippet(name, block) : undefined}
          onClose={() => setSnippetsOpen(false)}
        />
      )}
      {ruleSetsOpen && (
        <RuleSetsWindow
          sets={sets} openId={ruleSetId} onOpen={setRuleSetId} columns={columns} ruleErrors={validation.ruleErrors} count={ruleCount} state={setState}
          onChange={setRules} onRename={renameSet} onBind={bind} onUnbind={unbind}
          onKeep={(set) => setCollection(mergeByName(collection, [set]))}
          onFetch={(set) => change((p) => updateSets(p, collection.filter((s) => s.name === set.name)))}
          onDelete={deleteSet} onImport={importSets} onCreate={createUnbound} saveFile={saveAs}
          onClose={() => setRuleSetsOpen(false)}
        />
      )}
      {aboutOpen && <AboutDialog onClose={() => setAboutOpen(false)} />}
      {importing && <ImportDialog key={importing.id} file={importing.file} hasRows={rows.length > 0} onImport={importRows} onClose={() => setImporting(null)} />}
      {edited && (
        <FileDialog
          key={edited.id} file={edited} columns={columns} marker={marker} onClose={() => setFileId(null)}
          onSave={(patch) => change((p) => mapOutputs(p, (f) => (f.id === edited.id ? { ...f, ...patch } : f)))}
        />
      )}
      {output && (
        <OutputDialog
          projectName={project.name} validation={validation} templates={templates} result={output} save={save}
          onShowProblems={() => { setOutput(null); setPane('problems'); }}
          onClose={() => setOutput(null)}
        />
      )}
    </div>
  );
}
