// The demo implementation of the data layer (ADR 0010, layer L5). No EUI component.
// `npm run dev` and the unit tests use it: they have no MCP server. The same data on each load.
// No real book data (AGENTS.md).
import type { DataSource, RuleEntry, RuleList, SkippedRule, TransactionEntry, TransactionList } from './DataSource';

const RULES_FILE = 'rules.beancount';

// [kind, pattern, account]. Two accounts have the same last part: "Versicherung".
const DEMO_RULES: Array<[RuleEntry['kind'], string, string]> = [
  ['payee', 'SUPERMARKT|BÄCKEREI', 'Expenses:Lebensmittel'],
  ['payee', 'STADTWERKE', 'Expenses:Wohnen:Energie'],
  ['payee', 'HAUSVERWALTUNG', 'Expenses:Wohnen:Miete'],
  ['payee', 'TANKSTELLE', 'Expenses:Auto:Treibstoff'],
  ['payee', 'APOTHEKE', 'Expenses:Gesundheit'],
  ['payee', 'ARBEITGEBER', 'Income:Gehalt'],
  ['iban', 'AT611904300234573201', 'Expenses:Telefon'],
  ['iban', 'AT483200000012345864', 'Expenses:Auto:Versicherung'],
  ['iban', 'AT021100000123456789', 'Expenses:Wohnen:Versicherung'],
  ['text', 'ONLINEKAUF.*BUCHHANDLUNG', 'Expenses:Freizeit:Bücher'],
  ['text', 'ONLINEKAUF.*KINO', 'Expenses:Freizeit:Kino'],
];

// Rules that the book skips: the account is not open, and the pattern has an error.
const DEMO_SKIPPED: Array<Omit<SkippedRule, 'where'>> = [
  { kind: 'payee', pattern: 'PARKGARAGE', account: 'Expenses:Auto:Parken', reason: 'account_not_open' },
  { kind: 'payee', pattern: 'FITNESS(', account: 'Expenses:Freizeit:Sport', reason: 'bad_pattern' },
];

/** The rules of the demo book. */
export function demoRules(): RuleList {
  const rules = DEMO_RULES.map(([kind, pattern, account], index) => ({
    kind,
    pattern,
    account,
    date: '2026-01-01',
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

export const demoSource: DataSource = {
  bookVersion: async () => ({ has_book: true, version: 'demo', build: 'demo' }),
  rules: async () => demoRules(),
  transactions: async () => demoTransactions(),
};
