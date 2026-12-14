import { describe, expect, it } from 'vitest';
import type { ReportBook } from '../api/types.gen';
import { demoReportBook, demoSource } from '../data/demoSource';
import { demoHousehold } from '../demo/haushalt';
import { FakeSource } from '../test/fakeSource';
import toolResultText from '../test/report_book.json?raw';
import { loadReportData } from './loadBook';
import { bookOfResult, errorLine, parseLocalBook } from './localBook';
import type { Book } from './types';

/** A small local book in the shape that tools/export_report_ui.py writes. No real book data. */
const localBook = (): Book => ({
  year: 2025,
  today: '2025-04-07',
  openingBalance: 1200.5,
  overdraftLimit: -1000,
  categories: [
    { account: 'Expenses:Wohnen:Miete', label: 'Miete', kind: 'expense', group: 'Fixkosten', budget: Array<number>(12).fill(900) },
    { account: 'Income:Gehalt', label: 'Gehalt', kind: 'income', group: 'Einnahmen', budget: Array<number>(12).fill(0) },
  ],
  transactions: [
    { date: '2025-03-03', account: 'Expenses:Wohnen:Miete', payee: 'Hausverwaltung', amount: 900 },
    { date: '2025-03-28', account: 'Income:Gehalt', payee: 'Arbeitgeber GmbH', amount: 2000 },
  ],
  schedules: [
    { account: 'Expenses:Wohnen:Miete', payee: 'Hausverwaltung', amount: 900, day: 3, months: [1, 2, 3] },
    { account: 'Expenses:Wohnen:Miete', payee: 'Hausverwaltung', amount: 300, day: 15, months: [7], year: 2025 },
  ],
  notes: [{ account: 'Expenses:Wohnen:Miete', month: 3, text: 'Miete mit Nachzahlung' }],
  entries: [
    { id: 'a1', date: '2024-01-01', type: 'open', payee: '', text: '', postings: [{ account: 'Assets:Bank:Giro' }] },
    {
      id: 'a2',
      date: '2025-03-03',
      type: 'transaction',
      flag: '*',
      payee: 'Hausverwaltung',
      text: 'Miete März',
      postings: [
        { account: 'Expenses:Wohnen:Miete', amount: 900, currency: 'EUR' },
        { account: 'Assets:Bank:Giro', amount: -900, currency: 'EUR' },
      ],
    },
    { id: 'a3', date: '2025-03-10', type: 'transaction', flag: '!', payee: '', text: 'Sparplan', postings: [{ account: 'Assets:Depot', amount: 1.5, currency: 'FONDS' }] },
    { id: 'a4', date: '2025-04-01', type: 'balance', payee: '', text: '', postings: [{ account: 'Assets:Bank:Giro', amount: 300.5, currency: 'EUR' }] },
    { id: 'a5', date: '2025-04-02', type: 'note', payee: '', text: 'Zähler abgelesen', postings: [{ account: 'Expenses:Wohnen:Miete' }] },
    { id: 'a6', date: '2025-04-03', type: 'document', payee: '', text: 'Mietvertrag.pdf', postings: [{ account: 'Expenses:Wohnen:Miete' }] },
    { id: 'a7', date: '2025-04-04', type: 'close', payee: '', text: '', postings: [{ account: 'Assets:Depot' }] },
  ],
  events: [{ date: '2025-02-01', type: 'Wohnort', description: 'Graz' }],
  accounts: [
    { account: 'Assets:Bank:Giro', type: 'assets', open: '2024-01-01', close: null, balance: 300.5, units: [] },
    { account: 'Assets:Depot', type: 'assets', open: '2024-01-01', close: '2025-04-04', balance: null, units: [{ amount: 1.5, currency: 'FONDS' }] },
    { account: 'Expenses:Wohnen:Miete', type: 'expenses', open: '2024-01-01', close: null, balance: 900, units: [] },
    { account: 'Income:Gehalt', type: 'income', open: '2024-01-01', close: null, balance: -2000, units: [] },
  ],
});

/** The JSON text as the export writes it: one entry in each line. */
const fileText = (book: unknown = localBook()): string => `${JSON.stringify(book, null, 1)}\n`;

/** The text of a book with one changed part. */
function changed(change: (book: Record<string, any>) => void): string {
  const book = JSON.parse(fileText());
  change(book);
  return fileText(book);
}

describe('parseLocalBook', () => {
  it('reads a book in the shape of the export', () => {
    expect(parseLocalBook(fileText())).toEqual({ book: localBook() });
  });

  it('reads the demo household and a book with empty lists', () => {
    expect(parseLocalBook(fileText(demoHousehold()))).toEqual({ book: demoHousehold() });
    const empty = { ...localBook(), categories: [], transactions: [], schedules: [], notes: [], entries: [], events: [], accounts: [] };
    expect(parseLocalBook(fileText(empty))).toEqual({ book: empty });
  });

  it('reads a file of the old shape: the lists of entries, events and accounts are empty', () => {
    const { entries: _entries, events: _events, accounts: _accounts, ...old } = localBook();
    expect(parseLocalBook(fileText(old))).toEqual({ book: { ...old, entries: [], events: [], accounts: [] } });
    // A file can have some of the three lists.
    const { events, ...withEntries } = localBook();
    expect(parseLocalBook(fileText(withEntries))).toEqual({ book: { ...withEntries, events: [] } });
    expect(events).toHaveLength(1);
    const { accounts, ...withoutAccounts } = localBook();
    expect(parseLocalBook(fileText(withoutAccounts))).toEqual({ book: { ...withoutAccounts, accounts: [] } });
    expect(accounts).toHaveLength(4);
  });

  it('gives the line of a syntax error', () => {
    // Line 4 loses its comma: the parser stops in line 5.
    const lines = fileText().split('\n');
    lines[3] = lines[3].replace(/,$/, '');
    expect(parseLocalBook(lines.join('\n'))).toEqual({ error: { line: 5 } });
  });

  it('gives the line of a wrong character', () => {
    // Line 5 gets a second comma.
    const lines = fileText().split('\n');
    lines[4] = `${lines[4]},`;
    expect(parseLocalBook(lines.join('\n'))).toEqual({ error: { line: 5 } });
  });

  it('gives the last line for a file that ends too early', () => {
    const text = fileText().split('\n').slice(0, 12).join('\n');
    expect(parseLocalBook(text)).toEqual({ error: { line: 12 } });
  });

  it('gives line 1 for an empty file', () => {
    expect(parseLocalBook('')).toEqual({ error: { line: 1 } });
  });

  it.each([
    ['year', (book: Record<string, any>) => delete book.year],
    ['today', (book: Record<string, any>) => (book.today = '7.4.2025')],
    ['openingBalance', (book: Record<string, any>) => (book.openingBalance = '1200,50')],
    ['categories', (book: Record<string, any>) => (book.categories = {})],
    ['categories[1].group', (book: Record<string, any>) => (book.categories[1].group = 'Sparen & Kredit')],
    ['categories[0].budget', (book: Record<string, any>) => book.categories[0].budget.pop()],
    ['categories[0].kind', (book: Record<string, any>) => (book.categories[0].kind = 'transfer')],
    ['transactions[1].amount', (book: Record<string, any>) => (book.transactions[1].amount = null)],
    ['transactions[0]', (book: Record<string, any>) => (book.transactions[0] = 'Miete')],
    ['schedules[0].day', (book: Record<string, any>) => (book.schedules[0].day = 32)],
    ['schedules[1].year', (book: Record<string, any>) => (book.schedules[1].year = '2025')],
    ['schedules[0].months', (book: Record<string, any>) => (book.schedules[0].months = [0])],
    ['notes[0].month', (book: Record<string, any>) => (book.notes[0].month = 13)],
    ['notes', (book: Record<string, any>) => delete book.notes],
    ['entries', (book: Record<string, any>) => (book.entries = null)],
    ['entries[0].id', (book: Record<string, any>) => delete book.entries[0].id],
    ['entries[1].type', (book: Record<string, any>) => (book.entries[1].type = 'pad')],
    ['entries[1].flag', (book: Record<string, any>) => (book.entries[1].flag = 'P')],
    ['entries[3].date', (book: Record<string, any>) => (book.entries[3].date = '1.4.2025')],
    ['entries[4].payee', (book: Record<string, any>) => delete book.entries[4].payee],
    ['entries[5].postings', (book: Record<string, any>) => delete book.entries[5].postings],
    ['entries[0].id', (book: Record<string, any>) => (book.entries[0].id = '')],
    ['entries[2].flag', (book: Record<string, any>) => delete book.entries[2].flag],
    ['entries[4].flag', (book: Record<string, any>) => (book.entries[4].flag = '*')],
    ['entries[4].postings', (book: Record<string, any>) => (book.entries[4].postings = [])],
    ['entries[6].postings', (book: Record<string, any>) => book.entries[6].postings.push({ account: 'Assets:Bank:Giro' })],
    ['entries[1].postings[1].account', (book: Record<string, any>) => delete book.entries[1].postings[1].account],
    ['entries[1].postings[0].amount', (book: Record<string, any>) => (book.entries[1].postings[0].amount = '900,00')],
    ['entries[2].postings[0].currency', (book: Record<string, any>) => delete book.entries[2].postings[0].currency],
    ['entries[4].postings[0].currency', (book: Record<string, any>) => (book.entries[4].postings[0].currency = 'EUR')],
    ['entries[6].postings[0]', (book: Record<string, any>) => (book.entries[6].postings[0] = 'Assets:Depot')],
    ['events', (book: Record<string, any>) => (book.events = {})],
    ['events[0].description', (book: Record<string, any>) => delete book.events[0].description],
    ['accounts', (book: Record<string, any>) => (book.accounts = {})],
    ['accounts[0].account', (book: Record<string, any>) => (book.accounts[0].account = '')],
    ['accounts[2].type', (book: Record<string, any>) => (book.accounts[2].type = 'equity')],
    ['accounts[3].type', (book: Record<string, any>) => (book.accounts[3].type = 'expense')],
    ['accounts[0].open', (book: Record<string, any>) => delete book.accounts[0].open],
    ['accounts[0].close', (book: Record<string, any>) => delete book.accounts[0].close],
    ['accounts[1].close', (book: Record<string, any>) => (book.accounts[1].close = '4.4.2025')],
    ['accounts[0].balance', (book: Record<string, any>) => (book.accounts[0].balance = '300,50')],
    ['accounts[2].balance', (book: Record<string, any>) => delete book.accounts[2].balance],
    ['accounts[0].units', (book: Record<string, any>) => (book.accounts[0].units = null)],
    ['accounts[1].units[0].amount', (book: Record<string, any>) => (book.accounts[1].units[0].amount = '1,5')],
    ['accounts[1].units[0].currency', (book: Record<string, any>) => delete book.accounts[1].units[0].currency],
    ['accounts[1].units[0]', (book: Record<string, any>) => (book.accounts[1].units[0] = '1.5 FONDS')],
  ])('names the entry "%s" that does not match the type', (entry, change) => {
    expect(parseLocalBook(changed(change))).toEqual({ error: { line: null, entry } });
  });

  it('gives an error without an entry for a file that is not one book', () => {
    expect(parseLocalBook(fileText([localBook()]))).toEqual({ error: { line: null } });
    expect(parseLocalBook('null')).toEqual({ error: { line: null } });
  });
});

describe('errorLine', () => {
  const text = '{\n "year": 2025\n "today": "x"\n}';

  it('reads the line of each form of the message', () => {
    expect(errorLine(text, "Expected ',' or '}' after property value in JSON at position 16 (line 3 column 2)")).toBe(3);
    expect(errorLine(text, 'JSON.parse: expected property name at line 3 column 2 of the JSON data')).toBe(3);
    expect(errorLine(text, 'Unexpected string in JSON at position 16')).toBe(3);
    expect(errorLine(text, 'Unexpected end of JSON input')).toBe(4);
    expect(errorLine(text, `Unexpected token '"', ..."r": 2025\n "today": "x"... is not valid JSON`)).toBe(3);
  });

  it('gives null for a message without a place', () => {
    expect(errorLine(text, 'JSON Parse error: Unexpected identifier')).toBeNull();
  });
});

describe('demoReportBook: the book of the report of the demo source', () => {
  it('gives the demo household without a local file', async () => {
    expect(await demoReportBook(async () => null)).toEqual({ book: demoHousehold(), isDemo: true });
    // The unit tests do not read src/data/local.json.
    expect(await demoReportBook()).toEqual({ book: demoHousehold(), isDemo: true });
    expect(await demoSource.reportBook()).toEqual({ book: demoHousehold(), isDemo: true });
  });

  it('gives the local book of a valid file, not as demo data', async () => {
    expect(await demoReportBook(async () => fileText())).toEqual({ book: localBook(), isDemo: false });
  });

  it('gives the demo household and the error of a broken file', async () => {
    const broken = fileText().replace('"today":', '"today"');
    expect(await demoReportBook(async () => broken)).toEqual({
      book: demoHousehold(),
      isDemo: true,
      loadError: { line: 3 },
    });
  });

  it('gives the demo household and the entry of a file with a different shape', async () => {
    const text = changed((book) => delete book.categories[0].label);
    expect(await demoReportBook(async () => text)).toEqual({
      book: demoHousehold(),
      isDemo: true,
      loadError: { line: null, entry: 'categories[0].label' },
    });
  });

  it('gives the demo household and an error when the file cannot be loaded', async () => {
    const answer = await demoReportBook(() => Promise.reject(new Error('network')));
    expect(answer).toEqual({ book: demoHousehold(), isDemo: true, loadError: { line: null } });
  });
});

describe('loadReportData', () => {
  it('reads the book through the data layer: one book, with the source of the data', async () => {
    const source = new FakeSource();
    source.reportAnswer = { book: localBook(), isDemo: false };
    expect(await loadReportData(source)).toEqual({ books: [localBook()], isDemo: false });
    expect(source.calls.reportBook).toBe(1);
    source.reportAnswer = { book: demoHousehold(), isDemo: true, loadError: { line: 3 } };
    expect(await loadReportData(source)).toEqual({ books: [demoHousehold()], isDemo: true, loadError: { line: 3 } });
  });
});

describe('one contract for the tool report_book and the file local.json (ADR 0011)', () => {
  // src/test/report_book.json is the result of the tool for a book of the Python tests:
  // tests/test_report_book.py compares the file with the tool.
  const result: ReportBook = JSON.parse(toolResultText) as ReportBook;

  it('reads the result of the tool with the reader of local.json', () => {
    const parsed = parseLocalBook(toolResultText);
    expect(parsed).toEqual({ book: bookOfResult(result) });
    expect(result.account).toBe('Assets:Bank:Giro');
    expect(result.transactions.length).toBeGreaterThan(0);
    expect(result.notes.length).toBeGreaterThan(0);
  });

  it('gives a schedule of each year no `year`: the tool gives null, the file has no key', () => {
    expect(result.schedules.map((schedule) => schedule.year)).toEqual([2026, null, null]);
    const { schedules } = bookOfResult(result);
    expect(schedules.map((schedule) => 'year' in schedule)).toEqual([true, false, false]);
    expect(schedules[0].year).toBe(2026);
    // The forecast reads `year === undefined` as "each year".
    expect(schedules[1].year).toBeUndefined();
  });

  it('has the generated type of the tool: each key of the page type is a key of the result', () => {
    // A compile-time check: the result of the tool is a book of the page after bookOfResult().
    const book: Book = bookOfResult(result);
    const keys: Array<keyof ReportBook> = [
      'account', 'year', 'today', 'openingBalance', 'overdraftLimit', 'categories', 'transactions', 'schedules', 'notes',
      'entries', 'events', 'accounts',
    ];
    expect(Object.keys(result).sort()).toEqual([...keys].sort());
    expect(book.account).toBe(result.account);
  });

  it('gives an entry that is not a transaction no `flag` and a posting without an amount no `amount`: the tool gives null', () => {
    const open = result.entries.find((entry) => entry.type === 'open')!;
    expect(open.flag).toBeNull();
    expect(open.postings[0]).toEqual({ account: open.postings[0].account, amount: null, currency: null });
    const { entries } = bookOfResult(result);
    const opened = entries.find((entry) => entry.id === open.id)!;
    expect('flag' in opened).toBe(false);
    expect(opened.postings[0]).toEqual({ account: open.postings[0].account });
    const transaction = entries.find((entry) => entry.type === 'transaction')!;
    expect(transaction.flag).toMatch(/^[*!]$/);
    expect(transaction.postings.every((posting) => typeof posting.amount === 'number' && typeof posting.currency === 'string')).toBe(true);
    expect(result.events.length).toBeGreaterThanOrEqual(0);
    expect(result.accounts.length).toBeGreaterThan(0);
  });

  it('names a year of a schedule that is not a year and not null', () => {
    const wrong = { ...result, schedules: [{ ...result.schedules[0], year: 'x' }] };
    expect(parseLocalBook(JSON.stringify(wrong))).toEqual({ error: { line: null, entry: 'schedules[0].year' } });
  });
});
