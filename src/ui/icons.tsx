/** Toolbar icons, drawn for Rowdini. They take the text colour, so they follow the theme and the disabled state. */
const PATHS = {
  undo: 'M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10H8',
  redo: 'm16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h6',
  // A strip of cells and a plus on the side where the new one goes.
  addRow: 'M4.5 4h15A1.5 1.5 0 0 1 21 5.5v5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 10.5v-5A1.5 1.5 0 0 1 4.5 4ZM9 4v8M15 4v8M12 15v6M9 18h6',
  addColumn: 'M5.5 3h5A1.5 1.5 0 0 1 12 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 4 19.5v-15A1.5 1.5 0 0 1 5.5 3ZM4 9h8M4 15h8M18 9v6M15 12h6',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.2 15.2 20 20',
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
