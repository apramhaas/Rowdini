/** Toolbar icons, drawn for Rowdini. They take the text colour, so they follow the theme and the disabled state. */
const PATHS = {
  undo: 'M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10H8',
  redo: 'm16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h6',
  // A strip of cells and a plus on the side where the new one goes.
  addRow: 'M4.5 4h15A1.5 1.5 0 0 1 21 5.5v5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 10.5v-5A1.5 1.5 0 0 1 4.5 4ZM9 4v8M15 4v8M12 15v6M9 18h6',
  addColumn: 'M5.5 3h5A1.5 1.5 0 0 1 12 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 4 19.5v-15A1.5 1.5 0 0 1 5.5 3ZM4 9h8M4 15h8M18 9v6M15 12h6',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.2 15.2 20 20',
  // Two lines of a list, one passes the check and one does not.
  ruleSets: 'M2 7.5h8.5M2 17h8.5M14 7l3 3 5-5.5M14.5 13.5l7 7M21.5 13.5l-7 7',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9.4 9.5a2.6 2.6 0 1 1 3.9 2.3c-.8.5-1.3 1-1.3 2M12 17v.01',
  moon: 'M20 14.2A8.3 8.3 0 0 1 9.8 4 8.3 8.3 0 1 0 20 14.2Z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
