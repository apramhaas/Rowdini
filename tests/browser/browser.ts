import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Browser, Builder, By, error, Key, Origin, until, type WebDriver, type WebElement } from 'selenium-webdriver';
import { Options as ChromeOptions } from 'selenium-webdriver/chrome';
import { Options as FirefoxOptions } from 'selenium-webdriver/firefox';
import { afterAll, beforeAll, beforeEach, describe } from 'vitest';

// Selenium reports usage statistics unless told otherwise.
process.env.SE_AVOID_STATS = 'true';

/** Set BROWSERS to test only some, for example `BROWSERS=firefox`. */
const BROWSERS = (process.env.BROWSERS ?? 'firefox,chrome').split(',');
const COMMAND = process.platform === 'darwin' ? Key.COMMAND : Key.CONTROL;
const WAIT = 5000;

function start(name: string): Promise<WebDriver> {
  const size = { width: 1280, height: 900 };
  const builder = new Builder();
  if (name === 'firefox') {
    const options = new FirefoxOptions().addArguments('-headless').windowSize(size);
    if (process.env.FIREFOX_BINARY) options.setBinary(process.env.FIREFOX_BINARY);
    return builder.forBrowser(Browser.FIREFOX).setFirefoxOptions(options).build();
  }
  if (name !== 'chrome') throw new Error(`Unknown browser: ${name}`);
  const options = new ChromeOptions();
  options.addArguments('--headless=new');
  options.windowSize(size);
  // Chrome refuses to run as root, as in containers, with its sandbox.
  if (process.getuid?.() === 0) options.addArguments('--no-sandbox');
  return builder.forBrowser(Browser.CHROME).setChromeOptions(options).build();
}

/** Drives the program the way a person does: with real clicks and key presses. */
export class Page {
  constructor(readonly driver: WebDriver, private readonly address: string) {}

  /** Starts the program in German with an empty project and nothing stored. */
  async open() {
    // On a page of its own, so that the program cannot store anything in between.
    await this.driver.get(`${this.address}/blank`);
    await this.driver.executeScript("sessionStorage.clear(); localStorage.clear(); localStorage.setItem('rowdini-language', 'de')");
    await this.driver.get(`${this.address}/`);
    await this.find('.toolbar');
  }

  /** Starts the program in a frame that forbids forms, storage and downloads, as previews do. */
  async openSandboxed() {
    await this.driver.get(`${this.address}/sandboxed`);
    await this.driver.switchTo().frame(0);
    await this.find('.toolbar');
  }

  find = (css: string) => this.driver.wait(until.elementLocated(By.css(css)), WAIT);
  has = async (css: string) => (await this.driver.findElements(By.css(css))).length > 0;
  /** A button, menu item or link by its text or label. */
  button = (label: string, within = '') => this.driver.wait(until.elementLocated(By.xpath(
    `${within}//*[self::button or self::a][normalize-space()="${label}" or @aria-label="${label}"]`)), WAIT);
  click = async (label: string, within?: string) => (await this.button(label, within)).click();
  async menu(item: string) {
    await this.click('Datei ▾');
    await this.click(item, '//*[@role="menu"]');
  }

  async type(...keys: string[]) {
    await this.driver.actions().sendKeys(...keys).perform();
  }
  /** Presses a key together with Ctrl, or Cmd on a Mac. */
  async command(key: string) {
    await this.driver.actions().keyDown(COMMAND).sendKeys(key).keyUp(COMMAND).perform();
  }

  async drag(element: WebElement, x: number, y: number) {
    await this.driver.actions().move({ origin: element }).press().move({ origin: Origin.POINTER, x, y, duration: 100 }).release().perform();
  }

  /** Waits until `read` returns `expected` and returns what it read last, for `expect` to compare. */
  async settled<T>(read: () => Promise<T>, expected: T): Promise<T> {
    const end = Date.now() + WAIT;
    for (;;) {
      const value = await read();
      if (JSON.stringify(value) === JSON.stringify(expected) || Date.now() > end) return value;
      await this.driver.sleep(50);
    }
  }

  // Table ------------------------------------------------------------------

  async importText(text: string) {
    await this.menu('Tabelle importieren …');
    await (await this.find('#import-text')).sendKeys(text);
    await this.click('Importieren', '//dialog');
  }
  headings = () => this.driver.executeScript<string[]>(
    "return [...document.querySelectorAll('.column-name')].map((e) => e.textContent)");
  /** The shown cells, row by row. */
  cells = () => this.driver.executeScript<string[][]>(`
    const rows = [];
    for (const cell of document.querySelectorAll('.rgCell')) {
      if (cell.closest('.rowHeaders')) continue;
      (rows[cell.dataset.rgrow] ??= [])[cell.dataset.rgcol] = cell.textContent;
    }
    return rows;`);
  /** Clicks a cell or a row number, again if the table is still being drawn. */
  private async clickInTable(row: number, column: number, rowNumber: boolean) {
    const css = `.rgCell[data-rgrow="${row}"][data-rgcol="${column}"]`;
    await this.driver.wait(async () => {
      const cell = await this.driver.executeScript<WebElement | null>(
        'return [...document.querySelectorAll(arguments[0])].find((e) => !!e.closest(".rowHeaders") === arguments[1]) ?? null', css, rowNumber);
      try {
        await cell?.click();
        return !!cell;
      } catch (problem) {
        if (problem instanceof error.ElementNotInteractableError || problem instanceof error.StaleElementReferenceError) return false;
        throw problem;
      }
    }, WAIT, rowNumber ? `Row number ${row}` : `Cell ${row}, ${column}`);
  }
  async clickCell(row: number, column: number) {
    await this.clickInTable(row, column, false);
    await this.selected([column, row, column, row]);
  }
  async clickRowNumber(row: number) {
    await this.clickInTable(row, 0, true);
    await this.selected([0, row, (await this.headings()).length - 1, row]);
  }
  /**
   * Waits until a range, given as first and last column and row, is selected and its first cell has the
   * focus. The table moves the focus some milliseconds after the click. Keys pressed before that
   * would go to the element used last.
   */
  selected = (range: [left: number, top: number, right: number, bottom: number]) =>
    this.driver.wait(() => this.driver.executeScript<boolean>(`
      const [left, top] = arguments[0];
      const { rgcol, rgrow } = document.activeElement?.closest('.rgCell')?.dataset ?? {};
      return document.querySelector('revo-grid').getSelectedRange().then((range) =>
        !!range && String([range.x, range.y, range.x1, range.y1]) === String(arguments[0]) && Number(rgcol) === left && Number(rgrow) === top)`,
    range), WAIT, `Selection ${range}`);

  // Template editor ----------------------------------------------------------

  async writeTemplate(text: string) {
    await (await this.find('.cm-content')).click();
    await this.command('a');
    await this.type(text);
  }
  template = async () => (await this.find('.cm-content')).getText();

  // Windows and dialogs --------------------------------------------------------

  window = (label: string) => this.find(`.window[aria-label="${label}"]`);
  /** How far the middle of a window is from the middle of the page. */
  offCentre = async (label: string) => this.driver.executeScript<number[]>(`
    const box = arguments[0].getBoundingClientRect();
    return [box.x + box.width / 2 - innerWidth / 2, box.y + box.height / 2 - innerHeight / 2].map(Math.round).map(Math.abs)`,
  await this.window(label));
  dialog = async () => (await this.find('dialog[open]')).getText();
}

/** Runs the tests in every browser. Each test starts with a fresh program. */
export function inBrowsers(tests: (page: () => Page) => void) {
  describe.each(BROWSERS)('%s', (name) => {
    let driver: WebDriver;
    let page: Page;
    const html = readFileSync('dist/index.html');
    const server = createServer((request, response) => {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      response.end(
        request.url === '/' ? html
        : request.url === '/sandboxed' ? '<iframe sandbox="allow-scripts" src="/" style="width: 98vw; height: 96vh"></iframe>'
        : '<title>Blank</title>',
      );
    });
    beforeAll(async () => {
      await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
      driver = await start(name);
      page = new Page(driver, `http://localhost:${(server.address() as AddressInfo).port}`);
    });
    beforeEach(() => page.open());
    afterAll(async () => {
      await driver?.quit();
      server.close();
      server.closeAllConnections();
    });
    tests(() => page);
  });
}
