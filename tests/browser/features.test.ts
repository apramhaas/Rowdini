import { Key } from 'selenium-webdriver';
import { describe, expect, test } from 'vitest';
import { inBrowsers } from './browser';

/** Features that need a browser. Corrections are in `corrections.test.ts`. */
inBrowsers((page) => {
  const shows = async (expected: string[][]) => expect(await page().settled(page().cells, expected)).toEqual(expected);

  describe('warning before closing', () => {
    /** Asks the program the way the browser does before it closes the tab. */
    const warns = () => page().driver.executeScript<boolean>(
      "const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented");
    const expectWarning = async (expected: boolean) => expect(await page().settled(warns, expected)).toBe(expected);

    test('appears only while there is something to save', async () => {
      const p = page();
      await expectWarning(false);
      await p.importText('Name\nAnna\n');
      await expectWarning(true);
      await p.menu('Ohne Tabellendaten speichern');
      await p.driver.sleep(200);
      await expectWarning(true);
      await p.menu('Projekt speichern (Strg+S)');
      await expectWarning(false);
      await p.writeTemplate('user');
      await expectWarning(true);
      await p.menu('Neues Projekt');
      await expectWarning(false);
      await p.click('Rückgängig');
      await expectWarning(true);
    });

    test('appears while a cell is being edited', async () => {
      const p = page();
      await p.importText('Name\nAnna\n');
      await p.menu('Projekt speichern (Strg+S)');
      await expectWarning(false);
      await p.clickCell(0, 0);
      await p.type('Bert');
      await expectWarning(true);
      await p.type(Key.ESCAPE);
      await expectWarning(false);
    });

    test('remembers over a reload whether the project was saved', async () => {
      const p = page();
      await p.importText('Name\nAnna\n');
      const stored = () => p.driver.executeScript<string | null>("return sessionStorage.getItem('rowdini-unsaved')");
      expect(await p.settled(stored, 'true')).toBe('true');
      await p.driver.navigate().refresh();
      await shows([['Anna']]);
      await expectWarning(true);
      await p.menu('Projekt speichern (Strg+S)');
      expect(await p.settled(stored, 'false')).toBe('false');
      await p.driver.navigate().refresh();
      await shows([['Anna']]);
      await expectWarning(false);
    });
  });

  describe('light and dark mode', () => {
    /**
     * Brightness of the page, and whether the table follows it. The table's colors depend on its
     * attribute, which it sets some milliseconds after its property has changed.
     */
    const look = () => page().driver.executeScript<[string, string]>(`
      const channels = getComputedStyle(document.body).backgroundColor.match(/[\\d.]+/g).map(Number);
      return [channels[0] > 128 ? 'light' : 'dark', document.querySelector('revo-grid').getAttribute('theme')]`);
    const expectLook = async (dark: boolean) => {
      const expected: [string, string] = dark ? ['dark', 'darkCompact'] : ['light', 'compact'];
      expect(await page().settled(look, expected)).toEqual(expected);
    };
    const systemIsDark = () => page().driver.executeScript<boolean>("return matchMedia('(prefers-color-scheme: dark)').matches");
    const label = (dark: boolean) => (dark ? 'Helle Ansicht einschalten' : 'Dunkle Ansicht einschalten');
    const stored = () => page().driver.executeScript<string | null>("return localStorage.getItem('rowdini-theme')");

    test('follows the system until it is switched, and remembers the choice', async () => {
      const p = page();
      const system = await systemIsDark();
      await expectLook(system);
      await p.click(label(system));
      await expectLook(!system);
      await p.driver.navigate().refresh();
      await expectLook(!system);
      await p.click(label(!system));
      await expectLook(system);
      expect(await stored()).toBe(null);
    });

    test('toolbar, column headings, row numbers and cells have different, readable colors in both', async () => {
      const p = page();
      await p.importText('Name\nAnna\nBert\n');
      await shows([['Anna'], ['Bert']]);
      /** Background of each part, and the contrast of its text. */
      const parts = () => p.driver.executeScript<[string, number][]>(`
        const channels = (color) => color.match(/[\\d.]+/g).map(Number);
        const luminance = (color) => channels(color).slice(0, 3)
          .map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4))
          .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
        return ['.toolbar h1', '.toolbar small', '.toolbar .primary', '.column-name', '.rowHeaders [data-rgrow="1"]', '.rgCol [data-rgrow="1"]'].map((css) => {
          const element = document.querySelector(css);
          let behind = element;
          while (channels(getComputedStyle(behind).backgroundColor)[3] === 0) behind = behind.parentElement;
          const background = getComputedStyle(behind).backgroundColor;
          const [dark, light] = [luminance(getComputedStyle(element).color), luminance(background)].sort((a, b) => a - b);
          return [background, (light + 0.05) / (dark + 0.05)];
        })`);
      const system = await systemIsDark();
      for (const dark of [system, !system]) {
        if (dark !== system) await p.click(label(system));
        await expectLook(dark);
        const [toolbar, small, primary, heading, number, cell] = await parts();
        expect(new Set([toolbar, heading, number, cell].map(([background]) => background)).size).toBe(4);
        for (const [, contrast] of [toolbar, small, primary, heading, number, cell]) expect(contrast).toBeGreaterThan(4.5);
      }
    });

    test('can be switched where storage is blocked', async () => {
      const p = page();
      await p.openSandboxed();
      const system = await systemIsDark();
      // The label depends on the language of the browser here.
      await (await p.find('.toolbar a + button')).click();
      await expectLook(!system);
    });
  });

  describe('find and replace', () => {
    const TABLE = 'Name;Ort\nAnna;Wien\nBert;Graz\nHanna;Wien\n';
    const status = () => page().find('.search-status').then((e) => e.getText());
    const expectStatus = async (expected: string) => expect(await page().settled(status, expected)).toBe(expected);

    test('Ctrl+F finds cells and Enter goes through them', async () => {
      const p = page();
      await p.importText(TABLE);
      await p.clickCell(1, 0);
      await p.command('f');
      await p.type('anna');
      await expectStatus('2 von 2');
      await p.type(Key.ENTER);
      await expectStatus('1 von 2');
      // The table draws the marks a moment after the search bar shows the new position.
      const marks = () => p.driver.executeScript<[string, boolean][]>(
        "return [...document.querySelectorAll('.cell-found')].map((e) => [e.textContent, e.matches('.cell-found-current')])");
      const expected: [string, boolean][] = [['Anna', true], ['Hanna', false]];
      expect(await p.settled(marks, expected)).toEqual(expected);
      await shows([['Anna', 'Wien'], ['Bert', 'Graz'], ['Hanna', 'Wien']]);
      // The found cell gets the focus.
      await p.type(Key.ESCAPE);
      await p.selected([0, 0, 0, 0]);
      expect(await p.settled(() => p.has('.search, .cell-found'), false)).toBe(false);
    });

    test('finds rows outside the visible part of a long table', async () => {
      const p = page();
      await p.menu('Tabelle importieren …');
      const text = `Name\n${Array.from({ length: 3000 }, (_, i) => `Nr${i + 1}`).join('\n')}`;
      await p.driver.executeScript(`
        const field = document.querySelector('#import-text');
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, arguments[0]);
        field.dispatchEvent(new Event('input', { bubbles: true }));`, text);
      await p.click('Importieren', '//dialog');
      await p.command('f');
      await p.type('Nr2871');
      const current = () => p.driver.executeScript<string | null>("return document.querySelector('.cell-found-current')?.textContent ?? null");
      expect(await p.settled(current, 'Nr2871')).toBe('Nr2871');
    });

    test('replaces one cell at a time or all at once, as one undo step', async () => {
      const p = page();
      await p.importText(TABLE);
      await p.command('h');
      await p.type('Linz');
      await (await p.find('#search-query')).sendKeys('Wien');
      await expectStatus('1 von 2');
      await p.click('Ersetzen');
      await shows([['Anna', 'Linz'], ['Bert', 'Graz'], ['Hanna', 'Wien']]);
      await expectStatus('1 von 1');
      await p.click('Rückgängig');
      await expectStatus('2 von 2');
      await p.click('Alle ersetzen');
      await shows([['Anna', 'Linz'], ['Bert', 'Graz'], ['Hanna', 'Linz']]);
      await expectStatus('Nichts gefunden');
      await p.click('Rückgängig');
      await shows([['Anna', 'Wien'], ['Bert', 'Graz'], ['Hanna', 'Wien']]);
    });

    test('can be limited to one column', async () => {
      const p = page();
      await p.importText('A;B\n1;1\n1;2\n');
      await p.click('Suchen und ersetzen');
      await p.type('1');
      await expectStatus('1 von 3');
      await (await p.find('#search-column option:nth-child(3)')).click();
      await expectStatus('1 von 1');
      await (await p.find('#search-replacement')).sendKeys('9');
      await p.click('Alle ersetzen');
      await shows([['1', '9'], ['1', '2']]);
    });
  });

  describe('filling a series', () => {
    /** Drags the corner of the selection to a cell. */
    const dragCorner = async (row: number, column: number, copy = false) => {
      const { driver } = page();
      const target = await driver.executeScript<never>(
        'return [...document.querySelectorAll(arguments[0])].find((e) => !e.closest(".rowHeaders"))', `.rgCell[data-rgrow="${row}"][data-rgcol="${column}"]`);
      await driver.actions().move({ origin: await page().find('.autofill-handle') }).press().perform();
      if (copy) await driver.actions().keyDown(Key.CONTROL).perform();
      await driver.actions().move({ origin: target, duration: 200 }).pause(100).release().perform();
      if (copy) await driver.actions().keyUp(Key.CONTROL).perform();
    };

    test('dragging the corner of a cell counts up, as one undo step', async () => {
      const p = page();
      await p.importText('Port;Ort\nPort01;Wien\nx;Graz\ny;Linz\n');
      await p.clickCell(0, 0);
      await dragCorner(2, 0);
      await shows([['Port01', 'Wien'], ['Port02', 'Graz'], ['Port03', 'Linz']]);
      await p.click('Rückgängig');
      await shows([['Port01', 'Wien'], ['x', 'Graz'], ['y', 'Linz']]);
    });

    test('Ctrl copies instead', async () => {
      const p = page();
      await p.importText('Port;Ort\nPort01;Wien\nx;Graz\ny;Linz\n');
      await p.clickCell(0, 0);
      await dragCorner(2, 0, true);
      await shows([['Port01', 'Wien'], ['Port01', 'Graz'], ['Port01', 'Linz']]);
    });

    test('Delete still empties a range', async () => {
      const p = page();
      await p.importText('Port;Ort\nPort01;Wien\nPort02;Graz\n');
      await p.clickRowNumber(0);
      await p.type(Key.DELETE);
      await shows([['', ''], ['Port02', 'Graz']]);
    });
  });

  describe('dropping files', () => {
    /** Drops files on an element. Browsers do not let tests drag real files. Returns whether the program took them. */
    const drop = (css: string, ...files: [name: string, text: string][]) => page().driver.executeScript<boolean>(`
      const data = new DataTransfer();
      for (const [name, text] of arguments[1]) data.items.add(new File([text], name));
      const send = (type) => {
        const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data });
        document.querySelector(arguments[0]).dispatchEvent(event);
        return event.defaultPrevented;
      };
      return send('dragover') && send('drop');`, css, files);
    const notice = () => page().find('.notice').then((e) => e.getText());
    const project = JSON.stringify({
      format: 'rowdini-project', version: 2, name: 'Büro', marker: '%', ruleSets: [],
      table: { columns: [{ name: 'Name', ruleSets: [] }], rows: [['Carl']] }, outputs: [],
    });

    test('a CSV file starts the import, also on the template editor', async () => {
      const p = page();
      await p.writeTemplate('user');
      expect(await drop('.cm-content', ['Tabelle.csv', 'Name;Ort\nAnna;Wien\n'])).toBe(true);
      expect(await p.settled(() => p.has('.drop'), false)).toBe(false);
      await p.find('.import-preview');
      // Another file replaces the first one.
      await drop('dialog', ['Neu.csv', 'Name,Ort\nBert,Graz\n']);
      expect(await p.settled(async () => (await p.dialog()).includes('Bert'), true)).toBe(true);
      await p.click('Importieren', '//dialog');
      await shows([['Bert', 'Graz']]);
      expect(await p.template()).toBe('user');
    });

    test('a project file opens the project, and undo brings back the old one', async () => {
      const p = page();
      await p.importText('Name\nAnna\n');
      await drop('.toolbar', ['Büro.rowdini.json', project]);
      await shows([['Carl']]);
      expect(await notice()).toContain('Rückgängig');
      await p.click('Rückgängig');
      await shows([['Anna']]);
    });

    test('other files change nothing and the program stays open', async () => {
      const p = page();
      await p.importText('Name\nAnna\n');
      for (const [files, text] of [
        [[['Tabelle.xlsx', 'PK']], 'als CSV'],
        [[['a.csv', 'A'], ['b.csv', 'B']], 'nur eine Datei'],
        [[['a.json', '{}']], 'keine gültige Projektdatei'],
      ] as [[string, string][], string][]) {
        expect(await drop('.toolbar', ...files)).toBe(true);
        expect(await p.settled(async () => (await notice()).includes(text), true)).toBe(true);
      }
      await p.menu('Projekt umbenennen …');
      expect(await drop('dialog', ['Büro.rowdini.json', project])).toBe(true);
      await p.click('Abbrechen', '//dialog');
      await shows([['Anna']]);
    });
  });
});
