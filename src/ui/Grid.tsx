import { language, tr } from '../i18n';
import { defineCustomElements } from '@revolist/revogrid/loader';
import { useEffect, useImperativeHandle, useMemo, useRef, type Ref } from 'react';
import type { Column, Row } from '../core/model';
import type { Validation } from '../core/rules';
import type { Found, Search } from '../core/search';
import { fillArea, type Area } from '../core/series';
import { parseClipboard, type SortKey } from '../core/table';

defineCustomElements();

export interface CellChange {
  rowId: string;
  columnId: string;
  value: string;
}

/** Position among the shown rows and columns. */
export type Selection = Area;

export interface GridHandle {
  focusCell: (row: number, column: number) => void;
  /** Scrolls to a cell without selecting it. */
  reveal: (row: number, column: number) => void;
  clearFocus: () => void;
  selection: () => Promise<Selection | null>;
  /** Whether a cell editor holds a value that is not in the table yet. */
  isEditing: () => boolean;
}

interface Props {
  ref: Ref<GridHandle>;
  columns: Column[];
  rows: Row[];
  /** Row numbers to show, if the table is filtered. */
  numbers?: number[];
  validation: Validation;
  sort: SortKey[];
  dark: boolean;
  /** Marks the cells that are found. */
  search: Search | null;
  /** Limits the search to one column. */
  searchColumnId?: string;
  /** The found cell that is current. */
  marked?: Found;
  onEdit: (changes: CellChange[]) => void;
  /** Cells filled by dragging the corner of the selection. */
  onFill: (changes: CellChange[], copied: boolean) => void;
  onPaste: (data: string[][], at: Selection) => void;
  onSort: (columnId: string, add: boolean) => void;
  onFocus: (row: number, column: number) => void;
  onMenu: (menu: { x: number; y: number; row?: number; column?: number }) => void;
}

type Model = Record<string, string>;

/** Properties of RevoGrid's element for the open cell editor. */
type CellEditor = HTMLElement & { editCell?: { model: Model; prop: string } };

export function Grid(props: Props) {
  const { columns, rows, numbers, validation, sort, dark, search, searchColumnId, marked } = props;
  const host = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLRevoGridElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const models = useRef(new WeakMap<Row, Model>());

  const source = useMemo(
    () =>
      rows.map((row) => {
        let model = models.current.get(row);
        if (!model) models.current.set(row, (model = { ...row.cells, __id: row.id }));
        return model;
      }),
    [rows],
  );

  const selection = async (): Promise<Selection | null> => {
    const range = await grid.current?.getSelectedRange();
    if (range) return { top: range.y, bottom: range.y1, left: range.x, right: range.x1 };
    const cell = (await grid.current?.getFocused())?.cell;
    return cell ? { top: cell.y, bottom: cell.y, left: cell.x, right: cell.x } : null;
  };

  const revealing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const scrollTo = async (row: number, column: number) => {
    await grid.current?.scrollToRow(Math.max(0, row - 3));
    await grid.current?.scrollToColumnIndex(column);
  };

  useImperativeHandle(props.ref, () => ({
    selection,
    isEditing: () => {
      const editor = grid.current?.querySelector<CellEditor>('revogr-edit');
      const input = editor?.querySelector('input');
      if (!editor?.editCell || !input) return false;
      const { model, prop } = editor.editCell;
      return input.value !== (model[prop] ?? '');
    },
    clearFocus: () => grid.current?.clearFocus(),
    reveal: (row, column) => {
      // RevoGrid ends up between two places if it has to scroll again while it is still scrolling.
      clearTimeout(revealing.current);
      revealing.current = setTimeout(() => scrollTo(row, column), 80);
    },
    focusCell: async (row, column) => {
      const element = grid.current;
      if (!element) return;
      clearTimeout(revealing.current);
      await scrollTo(row, column);
      await element.setCellsFocus({ x: column, y: row }, { x: column, y: row });
    },
  }));

  useEffect(() => {
    const element = document.createElement('revo-grid');
    Object.assign(element, { range: true, resize: true, useClipboard: { rangeFill: true }, rowSize: 28, colSize: 150 });
    grid.current = element;
    const dom: HTMLElement = element;
    host.current!.append(element);

    const on = (type: string, handler: (event: CustomEvent) => void) =>
      element.addEventListener(type, handler as EventListener);

    on('beforeedit', (event) => {
      event.preventDefault();
      const { model, prop, val } = event.detail;
      latest.current.onEdit([{ rowId: model.__id, columnId: String(prop), value: String(val ?? '') }]);
    });
    // Ctrl may be pressed or released until the mouse button is released.
    let copy = false;
    const trackCopy = (event: MouseEvent) => {
      copy = event.ctrlKey || event.metaKey || event.altKey;
    };
    window.addEventListener('mousemove', trackCopy, true);
    window.addEventListener('mouseup', trackCopy, true);

    on('beforerangeedit', (event) => {
      event.preventDefault();
      const { oldRange, newRange } = event.detail;
      // Emptying a range reports the same range twice.
      if (oldRange && newRange && ['x', 'y', 'x1', 'y1'].some((k) => oldRange[k] !== newRange[k])) {
        const { rows: shown, columns: all, onFill } = latest.current;
        const area = ({ x, y, x1, y1 }: { x: number; y: number; x1: number; y1: number }): Area => ({ top: y, bottom: y1, left: x, right: x1 });
        const filled = fillArea((row, column) => shown[row]?.cells[all[column]?.id] ?? '', area(oldRange), area(newRange), copy)
          .filter(({ row, column }) => shown[row] && all[column]);
        onFill(filled.map(({ row, column, value }) => ({ rowId: shown[row].id, columnId: all[column].id, value })), copy);
        return;
      }
      const changes: CellChange[] = [];
      for (const [index, cells] of Object.entries(event.detail.data as Record<string, Model>)) {
        const row = latest.current.rows[Number(index)];
        if (!row) continue;
        for (const [columnId, value] of Object.entries(cells))
          if (columnId !== '__id') changes.push({ rowId: row.id, columnId, value: String(value ?? '') });
      }
      latest.current.onEdit(changes);
    });
    on('beforepasteapply', async (event) => {
      event.preventDefault();
      event.detail.event.preventDefault();
      const data = parseClipboard(event.detail.dataText);
      const at = await selection();
      if (data.length && at) latest.current.onPaste(data, at);
    });
    on('afterfocus', (event) => {
      latest.current.onFocus(event.detail.rowIndex, event.detail.colIndex);
    });

    // Firefox sends clipboard events to the text selection, not to the focused element. A selection
    // left in the template editor would therefore receive what is meant for the table.
    dom.addEventListener('focusin', (event) => {
      if (!(event.target as Element).closest('input, textarea, select, [contenteditable="true"]')) getSelection()?.removeAllRanges();
    });

    // Without rows there is no cell that could take the focus and with it the clipboard.
    const pasteIntoEmpty = (event: ClipboardEvent) => {
      const { rows: current, numbers: filtered, onPaste } = latest.current;
      if (current.length || filtered || document.querySelector('dialog[open]')) return;
      if ((event.target as Element | null)?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      const data = parseClipboard(event.clipboardData?.getData('text/plain') ?? '');
      if (!data.length) return;
      event.preventDefault();
      event.stopPropagation();
      onPaste(data, { top: 0, bottom: 0, left: 0, right: 0 });
    };
    document.addEventListener('paste', pasteIntoEmpty, true);

    // Leaving the cell editor keeps the value, as in Excel. RevoGrid's own `applyOnClose` saves only after
    // the editor is gone, which is too late for whatever the same click starts, such as sorting or saving.
    // Enter, Tab and Escape stay with RevoGrid, which saves or discards and moves on.
    let closedByKey: EventTarget | null = null;
    dom.addEventListener('keydown', (event) => {
      if (['Enter', 'Tab', 'Escape'].includes(event.key) && !event.isComposing) closedByKey = event.target;
    }, true);
    dom.addEventListener('focusout', (event) => {
      const input = event.target as HTMLInputElement;
      const editor = input.closest<CellEditor>('revogr-edit');
      // The input stays the active element if only the browser window loses the focus.
      if (!editor?.editCell || input === closedByKey || !document.hasFocus()) return;
      const { model, prop } = editor.editCell;
      latest.current.onEdit([{ rowId: model.__id, columnId: String(prop), value: input.value }]);
      editor.closest('revogr-overlay-selection')?.dispatchEvent(new CustomEvent('canceledit'));
    });

    // F2 edits the active cell with the text cursor at the end, as in Excel. RevoGrid reports keys for the whole
    // page, because the page itself may have the focus while a cell is active, for example after Escape.
    const cursorToEnd = (input: HTMLInputElement) => {
      input.setSelectionRange(input.value.length, input.value.length);
      input.scrollLeft = input.scrollWidth;
    };
    let editingByF2 = false;
    on('beforekeydown', (event) => {
      const { original, focus, edit } = event.detail as { original: KeyboardEvent; focus: { x: number; y: number } | null; edit: unknown };
      if (original.key !== 'F2' || original.ctrlKey || original.metaKey || original.altKey || original.shiftKey || !focus) return;
      const target = original.target as Element;
      if (edit) {
        if (target instanceof HTMLInputElement && target.closest('revogr-edit')) cursorToEnd(target);
      } else if (!target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], dialog')) {
        const { rows: shown, columns: all } = latest.current;
        const val = shown[focus.y]?.cells[all[focus.x]?.id] ?? '';
        editingByF2 = true;
        // With the present value, so that keys pressed before the editor is open are added to it.
        event.target!.dispatchEvent(new CustomEvent('setedit', { bubbles: true, cancelable: true, detail: { val } }));
      } else return;
      original.preventDefault();
    });
    dom.addEventListener('focusin', (event) => {
      const input = event.target as Element;
      if (!editingByF2 || !(input instanceof HTMLInputElement) || !input.closest('revogr-edit')) return;
      editingByF2 = false;
      cursorToEnd(input);
    });

    const position = (target: EventTarget | null) => {
      const cell = (target as Element | null)?.closest<HTMLElement>('.rgCell, .rgHeaderCell');
      if (!cell) return null;
      const isHeader = cell.classList.contains('rgHeaderCell');
      const isRowNumber = !!cell.closest('.rowHeaders');
      return {
        isHeader,
        isRowNumber,
        row: isHeader ? undefined : Number(cell.dataset.rgrow),
        column: isRowNumber ? undefined : Number(cell.dataset.rgcol),
      };
    };
    dom.addEventListener('click', (event) => {
      const target = event.target as Element;
      const at = position(target);
      if (!at) return;
      if (at.isRowNumber && at.row !== undefined) {
        element.setCellsFocus({ x: 0, y: at.row }, { x: latest.current.columns.length - 1, y: at.row });
      } else if (at.isHeader && at.column !== undefined) {
        if (target.closest('.column-menu')) {
          const box = target.closest('.column-menu')!.getBoundingClientRect();
          event.stopPropagation();
          latest.current.onMenu({ x: box.left, y: box.bottom + 4, column: at.column });
        } else if (!target.closest('.resizable')) {
          latest.current.onSort(latest.current.columns[at.column].id, event.shiftKey);
        }
      }
    });
    dom.addEventListener('contextmenu', async (event) => {
      const at = position(event.target);
      if (!at) return;
      event.preventDefault();
      const { clientX: x, clientY: y } = event;
      if (at.row !== undefined) {
        const current = await selection();
        const inside =
          current && at.row >= current.top && at.row <= current.bottom &&
          (at.column === undefined || (at.column >= current.left && at.column <= current.right));
        if (!inside) {
          const from = at.column ?? 0;
          const to = at.column ?? latest.current.columns.length - 1;
          await element.setCellsFocus({ x: from, y: at.row }, { x: to, y: at.row });
        }
      }
      latest.current.onMenu({ x, y, row: at.row, column: at.column });
    });
    return () => {
      document.removeEventListener('paste', pasteIntoEmpty, true);
      window.removeEventListener('mousemove', trackCopy, true);
      window.removeEventListener('mouseup', trackCopy, true);
      element.remove();
    };
  }, []);

  useEffect(() => {
    grid.current!.theme = dark ? 'darkCompact' : 'compact';
  }, [dark]);

  useEffect(() => {
    const element = grid.current!;
    const widths = new Map(
      (Array.isArray(element.columns) ? element.columns : []).map((c) => [(c as { prop?: string }).prop, (c as { size?: number }).size]),
    );
    element.columns = columns.map((column) => ({
      prop: column.id,
      name: column.name,
      size: widths.get(column.id) ?? Math.max(150, Math.min(260, column.name.length * 9 + 90)),
      columnTemplate: (h: (tag: string, props: object, children?: unknown) => unknown) => {
        const key = sort.findIndex((k) => k.columnId === column.id);
        const arrow = key < 0 ? '' : `${sort[key].direction === 'asc' ? '▲' : '▼'}${sort.length > 1 ? key + 1 : ''}`;
        return h('div', { class: 'column-head' }, [
          h('span', { class: 'column-name' }, column.name),
          h('span', { class: 'column-sort' }, arrow),
          column.ruleSets.length ? h('span', { class: 'column-rules', title: tr('{n} Regelsätze', { n: column.ruleSets.length }) }, String(column.ruleSets.length)) : null,
          h('button', { class: 'column-menu', type: 'button', tabindex: '-1', 'aria-label': tr('Menü für {name}', { name: column.name }) }, '⋯'),
        ]);
      },
      cellProperties: ({ model, rowIndex }: { model: Model; rowIndex: number }) => {
        const { validation, search, searchColumnId, marked, columns } = latest.current;
        const issues = validation.byCell.get(model.__id)?.get(column.id);
        const found = search && (!searchColumnId || searchColumnId === column.id) && search.test(model[column.id] ?? '');
        if (!issues && !found) return {};
        return {
          class: {
            'cell-error': !!issues?.some((issue) => issue.severity === 'error'),
            'cell-warning': !!issues?.every((issue) => issue.severity !== 'error'),
            'cell-found': !!found,
            'cell-found-current': !!found && marked?.row === rowIndex && columns[marked.column]?.id === column.id,
          },
          ...(issues && { title: issues.map((issue) => issue.message).join('\n') }),
        };
      },
    })) as unknown as HTMLRevoGridElement['columns'];
  }, [columns, sort, language()]);

  useEffect(() => {
    grid.current!.rowHeaders = {
      size: 52,
      cellTemplate: (_h: unknown, { rowIndex }: { rowIndex: number }) => String(numbers ? (numbers[rowIndex] ?? '') : rowIndex + 1),
    } as unknown as HTMLRevoGridElement['rowHeaders'];
  }, [numbers]);

  useEffect(() => {
    grid.current!.source = source;
  }, [source]);

  useEffect(() => {
    grid.current?.refresh?.('all');
  }, [validation, search, searchColumnId, marked?.row, marked?.column]);

  return <div className="grid-host" ref={host} />;
}
