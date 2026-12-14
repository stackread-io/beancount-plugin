// Demo household of the page "Bericht" (PT-0): an invented household of two adults and one child.
// No EUI component (IM-1) and no real book data (AGENTS.md): each payee is generic, each amount
// comes from the lists below and from a generator with a fixed seed. Each load gives the same book.
// The terms are the terms of the target group "Private" (glossary).
import type { Book, Category, CategoryGroup, CategoryKind, Note, Schedule, Transaction } from '../report/types';
import { demoAccounts, demoEntries, demoEvents } from './journal';

const YEAR = 2026;
/** The last booked day of the demo household. */
export const DEMO_HOUSEHOLD_TODAY = '2026-12-07';

const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** A payment with a fixed amount on a day of some months. Its budget is its amount. */
interface FixedPayment {
  account: string;
  label: string;
  kind: CategoryKind;
  group: CategoryGroup;
  payee: string;
  amount: number;
  day: number;
  /** Default: each month. */
  months?: number[];
}

/** A category with some transactions of different amounts in each month. */
interface VariableSpending {
  account: string;
  label: string;
  /** The budget of a usual month. */
  budget: number;
  /** A different budget in some months. */
  budgetIn?: Record<number, number>;
  payees: string[];
  /** The number of transactions in a month. */
  bookings: number;
}

const FIXED: FixedPayment[] = [
  { account: 'Income:Gehalt:Vollzeit', label: 'Gehalt Vollzeit', kind: 'income', group: 'Einnahmen', payee: 'Arbeitgeber GmbH', amount: 2840, day: 28 },
  { account: 'Income:Gehalt:Teilzeit', label: 'Gehalt Teilzeit', kind: 'income', group: 'Einnahmen', payee: 'Praxis am Park', amount: 1450, day: 1 },
  { account: 'Income:Gehalt:Sonderzahlung', label: 'Sonderzahlungen', kind: 'income', group: 'Einnahmen', payee: 'Arbeitgeber GmbH', amount: 2600, day: 28, months: [6, 11] },
  { account: 'Income:Familienbeihilfe', label: 'Familienbeihilfe', kind: 'income', group: 'Einnahmen', payee: 'Finanzamt', amount: 220, day: 5 },
  { account: 'Expenses:Wohnen:Miete', label: 'Miete', kind: 'expense', group: 'Fixkosten', payee: 'Hausverwaltung', amount: 1150, day: 3 },
  { account: 'Expenses:Wohnen:Energie', label: 'Energie', kind: 'expense', group: 'Fixkosten', payee: 'Stadtwerke', amount: 165, day: 20 },
  { account: 'Expenses:Wohnen:Telefon', label: 'Internet und Telefon', kind: 'expense', group: 'Fixkosten', payee: 'Mobilfunk AG', amount: 62, day: 12 },
  { account: 'Expenses:Versicherung', label: 'Versicherung', kind: 'expense', group: 'Fixkosten', payee: 'Versicherung Ost', amount: 840, day: 15, months: [3] },
  { account: 'Expenses:Kinder:Betreuung', label: 'Kinderbetreuung', kind: 'expense', group: 'Fixkosten', payee: 'Kindergarten', amount: 210, day: 5 },
  { account: 'Liabilities:Kredit', label: 'Kreditrate', kind: 'expense', group: 'Sparen und Kredit', payee: 'Bank', amount: 320, day: 10 },
  { account: 'Assets:Sparkonto', label: 'Sparen', kind: 'expense', group: 'Sparen und Kredit', payee: 'Sparkonto', amount: 400, day: 2 },
];

const VARIABLE: VariableSpending[] = [
  { account: 'Expenses:Lebensmittel', label: 'Lebensmittel', budget: 620, payees: ['Supermarkt Nord', 'Bäckerei am Platz', 'Wochenmarkt'], bookings: 9 },
  { account: 'Expenses:Auto', label: 'Auto', budget: 180, payees: ['Tankstelle Süd', 'Werkstatt'], bookings: 3 },
  { account: 'Expenses:Freizeit', label: 'Freizeit', budget: 150, payees: ['Kino', 'Gasthaus', 'Buchhandlung'], bookings: 4 },
  { account: 'Expenses:Kleidung', label: 'Kleidung', budget: 110, payees: ['Modehaus', 'Schuhgeschäft'], bookings: 2 },
  { account: 'Expenses:Gesundheit', label: 'Gesundheit', budget: 60, payees: ['Apotheke Mitte', 'Arztpraxis'], bookings: 2 },
  { account: 'Expenses:Geschenke', label: 'Geschenke', budget: 30, budgetIn: { 12: 400 }, payees: ['Spielwarengeschäft', 'Buchhandlung'], bookings: 2 },
  { account: 'Expenses:Urlaub', label: 'Urlaub', budget: 0, budgetIn: { 7: 1800 }, payees: ['Reisebüro', 'Pension am See'], bookings: 3 },
];

/**
 * Months in which a category differs from its budget. An entry with a note has a reason. An entry
 * without a note shows the status "Notiz fehlt" in the tab "Unterschiede".
 */
const DIFFERENCES: Array<{ account: string; month: number; factor: number; note?: string }> = [
  { account: 'Expenses:Lebensmittel', month: 10, factor: 1.6, note: 'Familienfeier mit 20 Gästen' },
  { account: 'Expenses:Kleidung', month: 9, factor: 2.3, note: 'Schulbeginn: Schuhe und Jacke' },
  { account: 'Expenses:Auto', month: 4, factor: 0.4, note: 'Auto 3 Wochen in der Werkstatt' },
  { account: 'Expenses:Freizeit', month: 6, factor: 1.9, note: 'Geburtstagsfeier' },
  { account: 'Expenses:Urlaub', month: 7, factor: 1.15, note: 'Unterkunft teurer als gedacht' },
  { account: 'Expenses:Gesundheit', month: 3, factor: 2.4 },
  { account: 'Expenses:Kleidung', month: 5, factor: 0.3 },
  { account: 'Expenses:Auto', month: 8, factor: 1.5 },
  { account: 'Expenses:Freizeit', month: 11, factor: 1.55 },
];
/**
 * A single payment of the next year. It has no budget and no transaction, so the report of 2026
 * does not show its category. With it, the expected balance goes below zero in März 2027, and
 * the report shows the warning callout (E-20).
 */
const SINGLE_PAYMENT = { account: 'Expenses:Wohnen:Kueche', label: 'Küche', payee: 'Tischlerei', amount: 16200, day: 15, month: 3, year: YEAR + 1 };
// A second payment for energy in Februar, with a note.
const ENERGY_EXTRA = { account: 'Expenses:Wohnen:Energie', month: 2, day: 14, amount: 280, note: 'Nachzahlung aus der Jahresabrechnung' };

const pad = (n: number): string => String(n).padStart(2, '0');
const iso = (month: number, day: number): string => `${YEAR}-${pad(month)}-${pad(day)}`;
const daysIn = (month: number): number => new Date(Date.UTC(YEAR, month, 0)).getUTCDate();
const toCents = (value: number): number => Math.round(value * 100) / 100;

/** Numbers from 0 to 1 in a fixed order, so that each load gives the same book. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** The demo household: the year 2026, booked up to 7. Dezember 2026. */
export function demoHousehold(): Book {
  const random = seeded(73);
  const booked = (date: string): boolean => date <= DEMO_HOUSEHOLD_TODAY;

  const categories: Category[] = [
    ...FIXED.map((item) => ({
      account: item.account,
      label: item.label,
      kind: item.kind,
      group: item.group,
      budget: ALL_MONTHS.map((month) => ((item.months ?? ALL_MONTHS).includes(month) ? item.amount : 0)),
    })),
    ...VARIABLE.map((item) => ({
      account: item.account,
      label: item.label,
      kind: 'expense' as const,
      group: 'Variabel' as const,
      budget: ALL_MONTHS.map((month) => item.budgetIn?.[month] ?? item.budget),
    })),
    {
      account: SINGLE_PAYMENT.account,
      label: SINGLE_PAYMENT.label,
      kind: 'expense',
      group: 'Variabel',
      budget: ALL_MONTHS.map(() => 0),
    },
  ];

  const schedules: Schedule[] = [
    ...FIXED.map((item) => ({
      account: item.account,
      payee: item.payee,
      amount: item.amount,
      day: item.day,
      months: item.months ?? ALL_MONTHS,
    })),
    {
      account: SINGLE_PAYMENT.account,
      payee: SINGLE_PAYMENT.payee,
      amount: SINGLE_PAYMENT.amount,
      day: SINGLE_PAYMENT.day,
      months: [SINGLE_PAYMENT.month],
      year: SINGLE_PAYMENT.year,
    },
  ];

  const transactions: Transaction[] = [];
  for (const item of FIXED) {
    for (const month of item.months ?? ALL_MONTHS) {
      const date = iso(month, Math.min(item.day, daysIn(month)));
      if (booked(date)) transactions.push({ date, account: item.account, payee: item.payee, amount: item.amount });
    }
  }
  for (const item of VARIABLE) {
    for (const month of ALL_MONTHS) {
      const budget = item.budgetIn?.[month] ?? item.budget;
      const planned = DIFFERENCES.find((entry) => entry.account === item.account && entry.month === month);
      const total = budget * (planned?.factor ?? 0.82 + random() * 0.3);
      // Each transaction gets a part of the total of the month and a day of the month.
      const weights = Array.from({ length: item.bookings }, () => 0.5 + random());
      const weightSum = weights.reduce((a, b) => a + b, 0);
      for (const weight of weights) {
        const date = iso(month, 1 + Math.floor(random() * daysIn(month)));
        const payee = item.payees[Math.floor(random() * item.payees.length)];
        const amount = toCents((total * weight) / weightSum);
        if (amount > 0 && booked(date)) transactions.push({ date, account: item.account, payee, amount });
      }
    }
  }
  transactions.push({
    date: iso(ENERGY_EXTRA.month, ENERGY_EXTRA.day),
    account: ENERGY_EXTRA.account,
    payee: 'Stadtwerke',
    amount: ENERGY_EXTRA.amount,
  });
  transactions.sort((a, b) => a.date.localeCompare(b.date));

  const notes: Note[] = [
    ...DIFFERENCES.flatMap((entry) =>
      entry.note ? [{ account: entry.account, month: entry.month, text: entry.note }] : [],
    ),
    { account: ENERGY_EXTRA.account, month: ENERGY_EXTRA.month, text: ENERGY_EXTRA.note },
  ];

  const openingBalance = 2400;
  const entries = demoEntries(categories, transactions, openingBalance);
  return {
    year: YEAR,
    today: DEMO_HOUSEHOLD_TODAY,
    openingBalance,
    overdraftLimit: -1000,
    categories,
    transactions,
    schedules,
    notes,
    entries,
    events: demoEvents(),
    accounts: demoAccounts(entries, DEMO_HOUSEHOLD_TODAY),
  };
}
