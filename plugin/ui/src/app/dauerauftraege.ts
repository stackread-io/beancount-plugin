// The list "Daueraufträge" of the app "Haushaltsbuch": the rows from the schedules of the book and
// the list configuration (PT-10). No EUI component: a typed configuration for ListPage.
// Rules: spec #136 R6 to R10 and Q7 to Q9 (the columns, the statuses, the filters, the callout of
// found schedules), spec #71 Q7 (the page only reads: no header action, no row action), PT-4 and
// V-11 (the statuses of "Budget > Prognose" with the same objects, src/report/paymentStatus.ts),
// HS-0 and HS-9 ("Beendet": severity `unknown`, a badge with a text, no tooltip), F-3 (outflows
// with "−"), F-8 (the date), F-12 (the short name of the account, the full account in a tooltip),
// PG-9 and finding R10 (the soonest payment first; a row without a date stands at the end in each
// direction: ListTable sorts `null` last), ST-1 to ST-3 (the empty state has no button: the action
// is in the chat), glossary ("Dauerauftrag", "Empfänger", "Kategorie").
import { accountLabels } from '../account';
import type { ScheduleList } from '../data/DataSource';
import type { ListConfig, StatusValue } from '../list/types';
import { daysIn, upcomingPayments, type PaymentStatus } from '../report/forecast';
import { PAYMENT_STATUS_VALUES } from '../report/paymentStatus';
import type { Book, Schedule } from '../report/types';

/** The status of a row: the status of the next payment, or `ended` for a single payment that is over. */
export type ScheduleStatus = PaymentStatus | 'ended';

/** One row of the list: one schedule of the book. */
export interface ScheduleRow {
  /** The place of the schedule in the result of `list_schedules`. */
  id: string;
  payee: string;
  /** The label of the account (F-12). */
  category: string;
  /** The full account, for the tooltip of the category. */
  account: string;
  /** The ISO date of the next payment. Null for a single payment that is over. */
  nextDate: string | null;
  status: ScheduleStatus;
  /** Income is positive, each other payment is negative (F-3). A paid payment has the booked amount. */
  amount: number;
  /** "Monatlich", "Jährlich", "4-mal im Jahr" or "Einmalig". */
  repetition: string;
}

/** The horizon of the forecast that gives the next payment: each schedule has a date in it. */
const HORIZON = 12;

/** The root of the income accounts. The report gives these accounts the kind `income` too. */
const INCOME_ROOT = 'Income';

/** "Beendet": a known final state without an action, so no tooltip (HS-0, HS-9). */
export const ENDED_STATUS: StatusValue = { label: 'Beendet', severity: 'unknown' };

/** "Monatlich" (12 months), "Jährlich" (1 month), "4-mal im Jahr", "Einmalig" (a single payment). */
export function repetitionText(schedule: { months: number[]; year?: number | null }): string {
  if (schedule.year !== undefined && schedule.year !== null) return 'Einmalig';
  const count = schedule.months.length;
  if (count === 12) return 'Monatlich';
  if (count === 1) return 'Jährlich';
  return `${count}-mal im Jahr`;
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** The first date of a single payment: the first of its months, day 31 gives the last day of a shorter month. */
function firstDate(schedule: Schedule & { year: number }): string {
  const month = Math.min(...schedule.months);
  return `${schedule.year}-${pad(month)}-${pad(Math.min(schedule.day, daysIn(schedule.year, month)))}`;
}

/**
 * The book that `upcomingPayments` reads: the schedules, their transactions and the last booked
 * day. The balance and the budget do not change the status of a payment, so they are 0.
 */
function forecastBook(list: ScheduleList, schedules: Schedule[]): Book {
  const accounts = [...new Set(schedules.map((schedule) => schedule.account))];
  return {
    year: Number(list.today.slice(0, 4)),
    today: list.today,
    openingBalance: 0,
    overdraftLimit: 0,
    categories: accounts.map((account) => ({
      account,
      label: account,
      kind: account.split(':')[0] === INCOME_ROOT ? 'income' : 'expense',
      group: 'Variabel',
      budget: Array<number>(12).fill(0),
    })),
    transactions: list.transactions,
    schedules,
    notes: [],
    // The status of a payment does not read the entries, the events and the accounts of the book.
    entries: [],
    events: [],
    accounts: [],
  };
}

/**
 * The row of each schedule. The next payment is the oldest overdue payment, else the first payment
 * from the last booked day on: a payment that is already booked shows "Bezahlt". A single payment
 * without such a payment is over: no date, the status "Beendet". `upcomingPayments` starts on the
 * first day of the running month, so a single payment of an earlier month of this year is also
 * "Beendet", booked or not. A single payment after the horizon of the forecast is planned on its
 * first date.
 */
export function scheduleRows(list: ScheduleList): ScheduleRow[] {
  const schedules: Schedule[] = list.schedules.map(({ year, source: _source, ...schedule }) =>
    year === null ? schedule : { ...schedule, year },
  );
  const book = forecastBook(list, schedules);
  // `upcomingPayments` gives each payment the id "<place of the schedule>-<date>".
  const payments = upcomingPayments(book, HORIZON);
  const labels = accountLabels(schedules.map((schedule) => schedule.account));
  return schedules.map((schedule, index): ScheduleRow => {
    const own = payments.filter((payment) => payment.id.startsWith(`${index}-`));
    const next =
      own.find((payment) => payment.status === 'overdue') ?? own.find((payment) => payment.date >= book.today);
    const sign = schedule.account.split(':')[0] === INCOME_ROOT ? 1 : -1;
    const base = {
      id: String(index),
      payee: schedule.payee,
      category: labels.get(schedule.account) ?? schedule.account,
      account: schedule.account,
      repetition: repetitionText(schedule),
    };
    if (next) return { ...base, nextDate: next.date, status: next.status, amount: next.amount };
    const amount = sign * schedule.amount;
    if (schedule.year !== undefined && schedule.year > Number(book.today.slice(0, 4))) {
      return { ...base, nextDate: firstDate({ ...schedule, year: schedule.year }), status: 'planned', amount };
    }
    return { ...base, nextDate: null, status: 'ended', amount };
  });
}

/** `true` when the plugin found the schedules in the transactions: the book has none (R10). */
export function isFound(list: ScheduleList): boolean {
  return list.schedules.some((schedule) => schedule.source === 'found');
}

export const dauerauftraegeConfig: ListConfig<ScheduleRow> = {
  title: 'Daueraufträge',
  description: 'Diese Seite zeigt die Zahlungen, die sich in festen Abständen wiederholen.',
  itemId: 'id',
  texts: {
    singular: 'Dauerauftrag',
    plural: 'Daueraufträge',
    pluralDative: 'Daueraufträgen',
    searchPlaceholder: 'Daueraufträge durchsuchen',
    firstUse: {
      title: 'Noch keine Daueraufträge',
      body: 'Leg im Chat einen Dauerauftrag an, zum Beispiel: „Die Miete zahle ich jeden Monat am Ersten.“',
    },
    noResults: {
      title: 'Keine Daueraufträge gefunden',
      body: 'Kein Dauerauftrag passt zur Suche oder zum Filter.',
    },
  },
  columns: [
    { field: 'payee', name: 'Empfänger', type: 'text', widthEm: 14 },
    {
      field: 'category',
      name: 'Kategorie',
      type: 'text',
      widthEm: 12,
      tooltip: (row) => row.account,
    },
    { field: 'nextDate', name: 'Nächster Termin', type: 'date' },
    { field: 'status', name: 'Status', type: 'status' },
    { field: 'amount', name: 'Betrag', type: 'amount' },
    { field: 'repetition', name: 'Wiederholung', type: 'text', widthEm: 10 },
  ],
  searchFields: ['payee', 'category'],
  filters: [
    { field: 'status', label: 'Status' },
    { field: 'category', label: 'Kategorie' },
    { field: 'repetition', label: 'Wiederholung' },
  ],
  status: {
    field: 'status',
    display: 'badge',
    // The same objects as in "Budget > Prognose" (V-11), then "Beendet".
    values: { ...PAYMENT_STATUS_VALUES, ended: ENDED_STATUS },
  },
  // PG-9: the soonest payment first.
  defaultSort: { field: 'nextDate', direction: 'asc' },
};
