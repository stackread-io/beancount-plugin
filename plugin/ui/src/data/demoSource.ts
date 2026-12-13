// The demo implementation of the data layer (ADR 0010, layer L5). No EUI component.
// `npm run dev` and the unit tests use it: they have no MCP server. The same data on each load.
// No real book data (AGENTS.md).
import type { DataSource, RuleEntry, RuleList, SkippedRule } from './DataSource';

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

export const demoSource: DataSource = {
  bookVersion: async () => ({ has_book: true, version: 'demo', build: 'demo' }),
  rules: async () => demoRules(),
};
