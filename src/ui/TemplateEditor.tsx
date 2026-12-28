import { language, tr } from '../i18n';
import { autocompletion, type CompletionContext } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { setDiagnostics } from '@codemirror/lint';
import { Annotation, EditorState, RangeSetBuilder, StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, type DecorationSet } from '@codemirror/view';
import { useEffect, useRef } from 'react';
import { analyse } from '../core/template';

interface Settings {
  names: string[];
  marker: string;
  /** Simple blocks are written as they are. */
  active: boolean;
}

const setSettings = StateEffect.define<Settings>();
const external = Annotation.define<boolean>();

const settingsField = StateField.define<Settings>({
  create: () => ({ names: [], marker: '%', active: true }),
  update: (value, transaction) =>
    transaction.effects.reduce((current, effect) => (effect.is(setSettings) ? effect.value : current), value),
});

function decorate(state: EditorState): DecorationSet {
  const { names, marker, active } = state.field(settingsField);
  const builder = new RangeSetBuilder<Decoration>();
  if (!active) return builder.finish();
  const { spans } = analyse(state.doc.toString(), names, marker);
  const lines = new Set<number>();
  const decorations = spans.flatMap((span) => {
    const marks = [{ from: span.from, to: span.to, value: Decoration.mark({ class: `t-${span.kind}` }) }];
    if (span.kind === 'control' && !lines.has(span.from)) {
      lines.add(span.from);
      marks.unshift({ from: span.from, to: span.from, value: Decoration.line({ class: 't-control-line' }) });
    }
    return marks;
  });
  for (const { from, to, value } of decorations) builder.add(from, to, value);
  return builder.finish();
}

const highlighting = StateField.define<DecorationSet>({
  create: decorate,
  update: (value, transaction) =>
    transaction.docChanged || transaction.effects.some((effect) => effect.is(setSettings)) ? decorate(transaction.state) : value,
  provide: (field) => EditorView.decorations.from(field),
});

function complete(context: CompletionContext) {
  const { names, marker, active } = context.state.field(settingsField);
  if (!active) return null;
  const line = context.state.doc.lineAt(context.pos);
  const before = line.text.slice(0, context.pos - line.from);
  const command = /^\s*(\/\w*)$/.exec(before);
  if (command) {
    return {
      from: context.pos - command[1].length,
      options: [
        { label: '/IF', detail: tr('Bedingung'), apply: `/IF ${marker}${names[0] ?? ''}${marker} == ""\n\n/FI` },
        { label: '/ELSE', detail: tr('sonst') },
        { label: '/FI', detail: tr('Ende') },
      ],
    };
  }
  const parts = before.split(marker);
  // An odd number of markers before the cursor means that a variable was opened.
  if (parts.length % 2 === 1 && !context.explicit) return null;
  const opened = parts.length % 2 === 0;
  const word = opened ? parts[parts.length - 1] : '';
  if (!/^[\p{L}\p{N}_-]*$/u.test(word)) return null;
  const closed = line.text.slice(context.pos - line.from).startsWith(marker);
  return {
    from: context.pos - word.length,
    options: names.map((name) => ({
      label: name,
      type: 'variable',
      apply: `${opened ? '' : marker}${name}${closed && opened ? '' : marker}`,
    })),
  };
}

const theme = EditorView.theme({
  '&': { height: '100%', fontSize: '13px', color: 'var(--ink)', backgroundColor: 'var(--panel)' },
  '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.6' },
  '.cm-content': { caretColor: 'var(--ink)' },
  '.cm-cursor': { borderLeftColor: 'var(--ink)' },
  '.cm-gutters': { backgroundColor: 'var(--panel)', color: 'var(--muted)', border: 'none' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--hover)' },
  '&.cm-focused': { outline: 'none' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'var(--selection) !important' },
  '.cm-tooltip': { backgroundColor: 'var(--panel)', color: 'var(--ink)', border: '1px solid var(--line)' },
  '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--accent)', color: 'var(--on-accent)' },
});

const extensions: Extension[] = [
  settingsField, highlighting, lineNumbers(), history(), highlightActiveLine(), highlightActiveLineGutter(),
  EditorState.tabSize.of(4), EditorView.lineWrapping, theme,
  autocompletion({ override: [complete], icons: false }),
  EditorView.contentAttributes.of(() => ({ 'aria-label': tr('Vorlagentext') })),
  keymap.of([
    // Ctrl+Enter belongs to the application.
    ...defaultKeymap.filter((binding) => binding.key !== 'Mod-Enter'),
    ...historyKeymap,
    { key: 'Tab', run: (view) => (view.dispatch(view.state.replaceSelection('\t')), true) },
  ]),
];

interface Props extends Settings {
  text: string;
  onChange: (text: string) => void;
  /** Moves the cursor to this position whenever the object changes. */
  jump?: { position: number };
}

export function TemplateEditor({ text, names, marker, active, onChange, jump }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const change = useRef(onChange);
  change.current = onChange;

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: text,
        extensions: [
          extensions,
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !update.transactions.some((t) => t.annotation(external)))
              change.current(update.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = editor;
    return () => editor.destroy();
  }, []);

  useEffect(() => {
    const editor = view.current!;
    const current = editor.state.doc.toString();
    if (current !== text)
      editor.dispatch({ changes: { from: 0, to: current.length, insert: text }, annotations: external.of(true) });
  }, [text]);

  useEffect(() => {
    view.current!.dispatch({ effects: setSettings.of({ names, marker, active }) });
  }, [names, marker, active]);

  useEffect(() => {
    const editor = view.current!;
    const problems = active ? analyse(text, names, marker).problems : [];
    editor.dispatch(setDiagnostics(editor.state, problems.filter((p) => p.to <= editor.state.doc.length)));
  }, [text, names, marker, active, language()]);

  useEffect(() => {
    if (!jump) return;
    const editor = view.current!;
    const anchor = Math.min(jump.position, editor.state.doc.length);
    editor.dispatch({ selection: { anchor }, scrollIntoView: true });
    editor.focus();
  }, [jump]);

  return <div className="editor-host" ref={host} />;
}
