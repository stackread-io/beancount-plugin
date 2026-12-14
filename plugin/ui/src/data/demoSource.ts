// The demo implementation of the data layer (ADR 0011, layer L5). No EUI component.
// `npm run dev` and the unit tests use it: they have no MCP server. The same data on each load.
// No real book data (AGENTS.md). One exception for a developer: the report shows the local book
// of src/data/local.json when the file exists. tools/export_report_ui.py writes the file. Git
// ignores it: it holds real book data.
import { demoHousehold } from '../demo/haushalt';
import { parseLocalBook } from '../report/localBook';
import type {
  BookInfo,
  DataSource,
  ReportBookAnswer,
  RuleEntry,
  RuleList,
  ScheduleEntry,
  ScheduleList,
  SkippedRule,
  TransactionEntry,
  TransactionList,
} from './DataSource';

const RULES_FILE = 'rules.beancount';

// [kind, pattern, account], in the order that `list_rules` gives (spec #136, F2): the most
// specific kind first (`text` before `iban` before `payee`), in one kind the newer rule first.
// `demoRules` gives each rule an older date than the rule before it. Two accounts have the same
// last part: "Versicherung".
const DEMO_RULES: Array<[RuleEntry['kind'], string, string]> = [
  ['text', 'ONLINEKAUF.*BUCHHANDLUNG', 'Expenses:Freizeit:Bücher'],
  ['text', 'ONLINEKAUF.*KINO', 'Expenses:Freizeit:Kino'],
  ['iban', 'AT611904300234573201', 'Expenses:Telefon'],
  ['iban', 'AT483200000012345864', 'Expenses:Auto:Versicherung'],
  ['iban', 'AT021100000123456789', 'Expenses:Wohnen:Versicherung'],
  ['payee', 'SUPERMARKT|BÄCKEREI', 'Expenses:Lebensmittel'],
  ['payee', 'STADTWERKE', 'Expenses:Wohnen:Energie'],
  ['payee', 'HAUSVERWALTUNG', 'Expenses:Wohnen:Miete'],
  ['payee', 'TANKSTELLE', 'Expenses:Auto:Treibstoff'],
  ['payee', 'APOTHEKE', 'Expenses:Gesundheit'],
  ['payee', 'ARBEITGEBER', 'Income:Gehalt'],
];

// Rules that the book skips: the account is not open, and the pattern has an error.
const DEMO_SKIPPED: Array<Omit<SkippedRule, 'where'>> = [
  { kind: 'payee', pattern: 'PARKGARAGE', account: 'Expenses:Auto:Parken', reason: 'account_not_open' },
  { kind: 'payee', pattern: 'FITNESS(', account: 'Expenses:Freizeit:Sport', reason: 'bad_pattern' },
];

/** The rules of the demo book, in the order of `list_rules`. */
export function demoRules(): RuleList {
  const rules = DEMO_RULES.map(([kind, pattern, account], index) => ({
    kind,
    pattern,
    account,
    // The newer rule wins in one kind: each rule is one day older than the rule before it.
    date: `2026-11-${String(30 - index).padStart(2, '0')}`,
    where: `${RULES_FILE}:${index + 1}`,
  }));
  const skipped = DEMO_SKIPPED.map((rule, index) => ({ ...rule, where: `${RULES_FILE}:${rules.length + index + 1}` }));
  return {
    rules_file: { exists: true, included: true },
    rules,
    problems: skipped.map((rule) => `Rule at ${rule.where} skipped.`),
    skipped,
  };
}

const GIRO = 'Assets:Bank:Giro';
const BOOK_FILE = 'main.beancount';

// [payee, narration, account, amount of the account, tags]. The payees are invented.
const DEMO_PAYEES: Array<[string, string, string, number, string[]]> = [
  ['Supermarkt Nord', 'Wocheneinkauf', 'Expenses:Lebensmittel', 64.37, []],
  ['Bäckerei am Platz', '', 'Expenses:Lebensmittel', 8.9, []],
  ['Stadtwerke', 'Strom und Gas', 'Expenses:Wohnen:Energie', 112, ['dauerauftrag']],
  ['Mobilfunk AG', '', 'Expenses:Telefon', 24.99, ['dauerauftrag']],
  ['Tankstelle Süd', '', 'Expenses:Auto:Treibstoff', 71.45, []],
  ['Apotheke Mitte', '', 'Expenses:Gesundheit', 18.2, []],
  ['Buchhandlung', 'Geschenk', 'Expenses:Freizeit:Bücher', 32.5, ['geschenk']],
  ['Hausverwaltung', 'Miete', 'Expenses:Wohnen:Miete', 890, ['dauerauftrag']],
  ['Arbeitgeber GmbH', 'Gehalt', 'Income:Gehalt', -2840, []],
  ['Versicherung Ost', '', 'Expenses:Wohnen:Versicherung', 46.8, ['dauerauftrag']],
  ['Versicherung West', '', 'Expenses:Auto:Versicherung', 58.4, ['dauerauftrag']],
];

const pad = (n: number) => String(n).padStart(2, '0');
const cents = (value: number) => value.toFixed(2);

/**
 * The transactions of the demo book: 60 payments from 01.10.2026 to 07.12.2026, each sixth one
 * open, then one transfer, one purchase with 2 categories and one payment in a different currency.
 */
export function demoTransactions(): TransactionList {
  const payments = Array.from({ length: 60 }, (_, index): TransactionEntry => {
    const [payee, narration, account, amount, tags] = DEMO_PAYEES[(index * 7) % DEMO_PAYEES.length];
    const day = new Date(Date.UTC(2026, 9, 1 + Math.floor(index * 1.15)));
    return {
      id: `demo-${pad(index + 1)}`,
      date: `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`,
      flag: index % 6 === 3 ? '!' : '*',
      payee,
      narration,
      tags,
      where: `${BOOK_FILE}:${40 + index * 4}`,
      postings: [
        { account, amount: cents(amount), currency: 'EUR' },
        { account: GIRO, amount: cents(-amount), currency: 'EUR' },
      ],
    };
  });
  const others: TransactionEntry[] = [
    {
      id: 'demo-61',
      date: '2026-12-01',
      flag: '*',
      payee: '',
      narration: 'Sparen',
      tags: [],
      where: `${BOOK_FILE}:280`,
      postings: [
        { account: 'Assets:Bank:Sparkonto', amount: cents(200), currency: 'EUR' },
        { account: GIRO, amount: cents(-200), currency: 'EUR' },
      ],
    },
    {
      id: 'demo-62',
      date: '2026-12-04',
      flag: '*',
      payee: 'Drogerie Mitte',
      narration: 'Einkauf',
      tags: [],
      where: `${BOOK_FILE}:284`,
      postings: [
        { account: 'Expenses:Gesundheit', amount: cents(12.4), currency: 'EUR' },
        { account: 'Expenses:Lebensmittel', amount: cents(7.3), currency: 'EUR' },
        { account: GIRO, amount: cents(-19.7), currency: 'EUR' },
      ],
    },
    {
      id: 'demo-63',
      date: '2026-12-06',
      flag: '*',
      payee: 'Hotel am Hafen',
      narration: 'Reise',
      tags: ['urlaub'],
      where: `${BOOK_FILE}:289`,
      postings: [
        { account: 'Expenses:Freizeit:Reisen', amount: cents(180), currency: 'USD' },
        { account: 'Assets:Bank:Reisekonto', amount: cents(-180), currency: 'USD' },
      ],
    },
  ];
  return { operating_currency: 'EUR', transactions: [...payments, ...others] };
}

/** Gives the text of `local.json`, or `null` when the file does not exist. */
export type LocalBookSource = () => Promise<string | null>;

// Only `npm run dev` reads the file. The built page reads the book of the MCP server, so the
// build does not hold the file: real book data does not go into `dist/` (AGENTS.md). The unit
// tests do not read the file: a local book must not change their result.
const localFiles: Record<string, () => Promise<string>> = import.meta.env.DEV && import.meta.env.MODE !== 'test'
  ? import.meta.glob<string>('./local.json', { query: '?raw', import: 'default' })
  : {};

const readLocalFile: LocalBookSource = async () => {
  const read = Object.values(localFiles)[0];
  return read ? read() : null;
};

/**
 * The book of the report of the demo source: the local book of `local.json` when the file
 * exists, else the demo household. A file that cannot be read gives the demo household and
 * `loadError` (E-2: the page can show).
 */
export async function demoReportBook(source: LocalBookSource = readLocalFile): Promise<ReportBookAnswer> {
  const demo: ReportBookAnswer = { book: demoHousehold(), isDemo: true };
  let text: string | null;
  try {
    text = await source();
  } catch {
    return { ...demo, loadError: { line: null } };
  }
  if (text === null) return demo;
  const result = parseLocalBook(text);
  return 'book' in result ? { book: result.book, isDemo: false } : { ...demo, loadError: result.error };
}

/**
 * The facts of the demo book. No personal data (AGENTS.md): an invented title, path and user name.
 * The counts and the dates are those of the demo transactions.
 */
export function demoBookInfo(): BookInfo {
  const { transactions } = demoTransactions();
  const dates = transactions.map((transaction) => transaction.date).sort();
  const accounts = new Set(transactions.flatMap((transaction) => transaction.postings.map((posting) => posting.account)));
  return {
    title: 'Haushaltsbuch Muster',
    location: '/Users/demo/Dokumente/Haushaltsbuch',
    locationSource: 'config',
    currency: 'EUR',
    accounts: accounts.size,
    transactions: transactions.length,
    firstDate: dates[0],
    lastDate: dates[dates.length - 1],
    lastChange: '2026-12-07T18:42:00+01:00',
    user: 'Alex',
  };
}

/**
 * A single payment of the year before the demo household: it is over, so the page
 * "Daueraufträge" shows it with the status "Beendet". The report does not read it: it has no
 * date in the year of the demo household.
 */
export const DEMO_ENDED_SCHEDULE: ScheduleEntry = {
  account: 'Expenses:Wohnen:Kueche',
  payee: 'Elektrohandel',
  amount: 890,
  day: 20,
  months: [9],
  year: 2025,
  source: 'book',
};

/**
 * The schedules of the demo source: the schedules of the demo household, then one single payment
 * that is over. The transactions are those of the demo household on the accounts of the
 * schedules.
 */
export function demoSchedules(): ScheduleList {
  const book = demoHousehold();
  const schedules: ScheduleEntry[] = [
    ...book.schedules.map((schedule): ScheduleEntry => ({ ...schedule, year: schedule.year ?? null, source: 'book' })),
    DEMO_ENDED_SCHEDULE,
  ];
  const accounts = new Set(schedules.map((schedule) => schedule.account));
  return {
    today: book.today,
    schedules,
    transactions: book.transactions.filter((transaction) => accounts.has(transaction.account)),
  };
}

export const demoSource: DataSource = {
  bookInfo: async () => demoBookInfo(),
  bookVersion: async () => ({ has_book: true, version: 'demo', build: 'demo' }),
  rules: async () => demoRules(),
  schedules: async () => demoSchedules(),
  transactions: async () => demoTransactions(),
  reportBook: () => demoReportBook(),
};
