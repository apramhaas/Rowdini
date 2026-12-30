import { Key } from 'selenium-webdriver';
import { describe, expect, test } from 'vitest';
import packageJson from '../../package.json' with { type: 'json' };
import { REPO_URL } from '../../src/app';
import { inBrowsers } from './browser';

/**
 * One test for every correction that only shows in a browser. Corrections of the core are tested
 * without a browser, in the other files of `tests`.
 */
inBrowsers((page) => {
  describe('clipboard', () => {
    const TABLE = 'Name;Ort\nAnna;Wien\nBert;Graz\n';

    // Firefox sent the shortcuts to the editor as long as its text cursor was there.
    test('copies and pastes a cell in the table after the editor was used', async () => {
      const p = page();
      await p.importText(TABLE);
      await p.writeTemplate('user %Name%');
      await p.clickCell(0, 0);
      await p.command('c');
      await p.clickCell(1, 1);
      await p.command('v');
      const expected = [['Anna', 'Wien'], ['Bert', 'Anna']];
      expect(await p.settled(p.cells, expected)).toEqual(expected);
      expect(await p.template()).toBe('user %Name%');
    });

    test('copies a whole row into a new row after the editor was used', async () => {
      const p = page();
      await p.importText(TABLE);
      await p.click('Zeile am Ende anfügen');
      // The new row takes the focus.
      await p.selected([0, 2, 0, 2]);
      await p.writeTemplate('user %Name%');
      await p.clickRowNumber(0);
      await p.command('c');
      await p.clickCell(2, 0);
      await p.command('v');
      const expected = [['Anna', 'Wien'], ['Bert', 'Graz'], ['Anna', 'Wien']];
      expect(await p.settled(p.cells, expected)).toEqual(expected);
      expect(await p.template()).toBe('user %Name%');
    });

    test('cuts a cell in the table after the editor was used', async () => {
      const p = page();
      await p.importText(TABLE);
      await p.writeTemplate('user %Name%');
      await p.clickCell(0, 0);
      await p.command('x');
      const expected = [['', 'Wien'], ['Bert', 'Graz']];
      expect(await p.settled(p.cells, expected)).toEqual(expected);
      expect(await p.template()).toBe('user %Name%');
    });

    test('copies from the table to the editor', async () => {
      const p = page();
      await p.importText(TABLE);
      await p.clickCell(1, 1);
      await p.command('c');
      await p.writeTemplate('Ort: ');
      await p.command('v');
      expect(await p.settled(p.template, 'Ort: Graz')).toBe('Ort: Graz');
      expect(await p.cells()).toEqual([['Anna', 'Wien'], ['Bert', 'Graz']]);
    });

    test('pastes into a new project, which has no cell to select', async () => {
      const p = page();
      await p.writeTemplate('Text');
      await p.command('a');
      await p.command('c');
      await p.open();
      await p.command('v');
      expect(await p.settled(p.cells, [['Text']])).toEqual([['Text']]);
    });
  });

  describe('table', () => {
    test('a new project has one column and no rows', async () => {
      const p = page();
      await p.importText('Name;Ort\nAnna;Wien\n');
      await p.menu('Neues Projekt');
      expect(await p.settled(p.headings, ['Spalte'])).toEqual(['Spalte']);
      expect(await p.cells()).toEqual([]);
    });

    test('an import replaces the unused column of a new project', async () => {
      const p = page();
      await p.importText('Name;Ort\nAnna;Wien\n');
      expect(await p.settled(p.headings, ['Name', 'Ort'])).toEqual(['Name', 'Ort']);
    });

    test('columns and rules stay when all rows are deleted and corrected data is imported', async () => {
      const p = page();
      await p.importText('Name;Ort\nAnna;Wien\nBert;Graz\n');
      await p.menu('Regelsätze …');
      await p.click('+ Neuer Regelsatz');
      await p.type('Pflicht', Key.ENTER);
      await (await p.find('.bindings input')).click();
      await p.click('Regelsätze schließen');
      const bound = async () => p.driver.executeScript<string[]>(
        "return [...document.querySelectorAll('.column-head')].map((e) => e.querySelector('.column-rules')?.textContent ?? '')");
      expect(await p.settled(bound, ['1', ''])).toEqual(['1', '']);

      await p.menu('Alle Tabellenzeilen löschen');
      expect(await p.settled(p.cells, [])).toEqual([]);
      expect([await p.headings(), await bound()]).toEqual([['Name', 'Ort'], ['1', '']]);

      await p.importText('Name;Ort\nAnne;Linz\n');
      expect(await p.settled(p.cells, [['Anne', 'Linz']])).toEqual([['Anne', 'Linz']]);
      expect([await p.headings(), await bound()]).toEqual([['Name', 'Ort'], ['1', '']]);
    });
  });

  // The value used to be lost unless Enter or Tab was pressed.
  describe('leaving an edited cell', () => {
    /** Waits for the cell editor. The tests would otherwise press the next key sooner than a person can. */
    const typeIntoCell = async (value: string) => {
      const p = page();
      await p.type(value);
      const editor = () => p.driver.executeScript<string | null>(
        "return document.activeElement.closest('revogr-edit') ? document.activeElement.value : null");
      expect(await p.settled(editor, value)).toBe(value);
    };
    const edit = async (value: string) => {
      const p = page();
      await p.importText('Name;Ort\nBert;Graz\nCarl;Linz\n');
      await p.clickCell(0, 0);
      await typeIntoCell(value);
      return p;
    };
    const shows = async (expected: string[][]) => expect(await page().settled(page().cells, expected)).toEqual(expected);

    test('a click on another cell keeps the value, as one undo step', async () => {
      const p = await edit('Anne');
      await p.clickCell(1, 1);
      await shows([['Anne', 'Graz'], ['Carl', 'Linz']]);
      await p.command('z');
      await shows([['Bert', 'Graz'], ['Carl', 'Linz']]);
    });

    test('a click outside the table keeps the value', async () => {
      const p = await edit('Anne');
      await (await p.find('.status .version')).click();
      await shows([['Anne', 'Graz'], ['Carl', 'Linz']]);
    });

    test('a click on a column heading sorts with the value', async () => {
      const p = await edit('Zoe');
      await (await p.find('.column-name')).click();
      await shows([['Carl', 'Linz'], ['Zoe', 'Graz']]);
    });

    test('a shortcut uses the value', async () => {
      const p = page();
      await p.importText('Name\nBert\n');
      await p.writeTemplate('user %Name%');
      await p.clickCell(0, 0);
      await typeIntoCell('Anne');
      await p.command(Key.ENTER);
      expect(await (await p.find('pre.output')).getText()).toContain('user Anne');
    });

    test('Escape discards the value', async () => {
      const p = await edit('Anne');
      await p.type(Key.ESCAPE);
      await p.clickCell(1, 1);
      await shows([['Bert', 'Graz'], ['Carl', 'Linz']]);
    });

    test('Enter and Tab keep the value and move on', async () => {
      const p = await edit('Anne');
      // Not `selected`: Chrome sometimes leaves the focus on the page after Enter. The table handles keys there too.
      const cell = () => p.driver.executeScript<number[]>(
        "return document.querySelector('revo-grid').getFocused().then((focused) => [focused?.cell.y, focused?.cell.x])");
      await p.type(Key.ENTER);
      expect(await p.settled(cell, [1, 0])).toEqual([1, 0]);
      // RevoGrid needs about 50 ms after Enter until it takes every key. A person is slower.
      await p.driver.sleep(200);
      await typeIntoCell('Dora');
      await p.type(Key.TAB);
      expect(await p.settled(cell, [1, 1])).toEqual([1, 1]);
      await shows([['Anne', 'Graz'], ['Dora', 'Linz']]);
    });
  });

  describe('windows and dialogs', () => {
    test.each([['Regelsätze …', 'Regelsätze'], ['Bausteine …', 'Bausteine']])('%s always opens centred', async (item, label) => {
      const p = page();
      await p.menu(item);
      expect(await p.offCentre(label)).toEqual([0, 0]);
      await p.drag(await p.find('.window header strong'), -200, 50);
      expect(await p.offCentre(label)).toEqual([200, 50]);
      await p.click(`${label} schließen`);
      await p.menu(item);
      expect(await p.offCentre(label)).toEqual([0, 0]);
    });

    test('a window moved with the arrow keys opens centred again', async () => {
      const p = page();
      await p.click('Regelsätze');
      await p.window('Regelsätze');
      await p.type(Key.ARROW_LEFT, Key.ARROW_DOWN);
      expect(await p.offCentre('Regelsätze')).toEqual([20, 20]);
      await p.click('Regelsätze schließen');
      await p.click('Regelsätze');
      expect(await p.offCentre('Regelsätze')).toEqual([0, 0]);
    });

    test('rule sets have one window, for the toolbar, the menu and the columns', async () => {
      const p = page();
      const windows = () => p.driver.executeScript<string[]>(
        "return [...document.querySelectorAll('.window')].map((e) => e.getAttribute('aria-label') + ': ' + e.querySelector('.window-title').textContent)");
      await p.importText('Name;Ort\nAnna;Wien\n');
      await p.click('Regelsätze');
      await p.click('+ Neuer Regelsatz');
      await p.type('Pflicht', Key.ENTER);
      await (await p.find('.bindings input')).click();
      await p.menu('Regelsätze …');
      expect(await p.settled(windows, ['Regelsätze: Regelsätze'])).toEqual(['Regelsätze: Regelsätze']);
      await p.click('Regelsätze');
      expect(await p.settled(windows, [])).toEqual([]);

      await p.click('Menü für Name');
      await p.click('Regelsatz „Pflicht“ …', '//*[@role="menu"]');
      expect(await p.settled(windows, ['Regelsätze: Regelsatz „Pflicht“'])).toEqual(['Regelsätze: Regelsatz „Pflicht“']);
      // Large, but the toolbar stays reachable.
      const { y, width, height } = await (await p.window('Regelsätze')).getRect();
      const toolbar = await (await p.find('.toolbar')).getRect();
      expect([width, height > 550, y >= toolbar.height]).toEqual([680, true, true]);
    });

    test('the rules of a rule set are separate, shaded blocks', async () => {
      const p = page();
      await p.click('Regelsätze');
      await p.click('+ Neuer Regelsatz');
      await p.type('Zwei', Key.ENTER);
      for (const type of ['required', 'unique']) await (await p.find(`.rule-add option[value="${type}"]`)).click();
      const look = () => p.driver.executeScript<unknown[]>(`
        const rules = [...document.querySelectorAll('.rule')];
        const [first, second] = rules.map((e) => e.getBoundingClientRect());
        const color = (e) => getComputedStyle(e).backgroundColor;
        return [rules.length, second && second.top - first.bottom >= 10, rules.every((e) => color(e) !== color(e.closest('.window')))]`);
      expect(await p.settled(look, [2, true, true])).toEqual([2, true, true]);
    });

    const project = () => page().find('.toolbar h1 small').then((e) => e.getText());

    // Enter used to press the first button, which closes the dialog.
    test('Enter saves a name', async () => {
      const p = page();
      await p.menu('Projekt umbenennen …');
      await p.type('Büro', Key.ENTER);
      expect(await p.settled(project, 'Büro')).toBe('Büro');
      expect(await p.has('dialog')).toBe(false);
    });

    // Previews block submitting forms without any message.
    test.each(['click', 'Enter'])('a name is saved in a sandboxed preview with %s', async (how) => {
      const p = page();
      await p.openSandboxed();
      // Without storage the language is the one of the browser.
      await (await p.find('.toolbar button')).click();
      await p.driver.findElement({ xpath: '//*[@role="menuitem"][contains(., "Projekt umbenennen") or contains(., "Rename project")]' }).click();
      await p.find('#new-name');
      await p.type('Lab');
      if (how === 'Enter') await p.type(Key.ENTER);
      else await (await p.find('dialog button[type="submit"]')).click();
      expect(await p.settled(project, 'Lab')).toBe('Lab');
    });

    test('a new rule set opens at once', async () => {
      const p = page();
      await p.menu('Regelsätze …');
      await p.click('+ Neuer Regelsatz');
      await p.type('Pflicht', Key.ENTER);
      expect(await p.settled(() => p.find('.window-title').then((e) => e.getText()), 'Regelsatz „Pflicht“')).toBe('Regelsatz „Pflicht“');
    });
  });

  describe('toolbar, status bar and About window', () => {
    test('undo, redo, add row and add column are icons with a label', async () => {
      const p = page();
      const labels = ['Rückgängig', 'Wiederholen', 'Zeile am Ende anfügen', 'Spalte am Ende anfügen'];
      for (const label of labels) {
        const button = await p.button(label);
        expect([await button.getText(), (await button.findElements({ css: 'svg' })).length]).toEqual(['', 1]);
      }
      const rows = async () => (await p.cells()).length;
      await p.click(labels[2]);
      expect(await p.settled(rows, 1)).toBe(1);
      await p.click(labels[0]);
      expect(await p.settled(rows, 0)).toBe(0);
      await p.click(labels[1]);
      expect(await p.settled(rows, 1)).toBe(1);
      await p.click(labels[3]);
      await p.type('Ort', Key.ENTER);
      expect(await p.settled(p.headings, ['Spalte', 'Ort'])).toEqual(['Spalte', 'Ort']);
    });

    test('the status bar shows the version', async () => {
      expect(await (await page().find('.status .version')).getText()).toBe(`Version ${packageJson.version}`);
    });

    test('the About window shows repository, author and the licenses of the libraries', async () => {
      const p = page();
      await p.menu('Über Rowdini …');
      const text = await p.dialog();
      for (const part of [packageJson.version, REPO_URL, 'A. Pramhaas', 'MIT']) expect(text).toContain(part);
      await (await p.find('dialog details:last-of-type summary')).click();
      expect(await p.dialog()).toContain('@revolist/revogrid');
    });
  });

  describe('output', () => {
    const split = async (table: string) => {
      const p = page();
      await p.importText(table);
      await p.writeTemplate('unit %MAC%');
      await (await p.find('.tree-title')).click();
      const name = await p.find('#file-name');
      await name.clear();
      await name.sendKeys('Unit-%MAC%.txt');
      await (await p.find('#file-group option:nth-child(2)')).click();
      await p.click('Übernehmen', '//dialog');
      await p.click('Ausgabe erzeugen');
      return p;
    };

    test('characters that file names must not contain become _', async () => {
      const p = await split('MAC\n00:1A:2B\n00:1A:2C\n');
      const names = () => p.driver.executeScript<string[]>("return [...document.querySelectorAll('.file-list button')].map((e) => e.textContent)");
      const expected = ['Unit-00_1A_2B.txt', 'Unit-00_1A_2C.txt'];
      expect(await p.settled(names, expected)).toEqual(expected);
      expect(await (await p.find('pre.output')).getText()).toContain('unit 00:1A:2B');
    });

    test('a blocked output mentions rules only when a rule is the cause', async () => {
      const p = await split('MAC\na:b\na/b\n');
      const text = await p.dialog();
      expect(text).toContain('Ausgabe gesperrt');
      expect(text).toContain('nachdem ungültige Zeichen durch „_“ ersetzt wurden');
      expect(text).not.toContain('Prüfregel');
    });
  });
});
