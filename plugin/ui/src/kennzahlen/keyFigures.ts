// Model of the page "Berichte › Kennzahlen" (spec #135, ADR 0135): the income and the expenses of
// each month of a period, the TimeChart configuration (PT-12) of the line chart of the page, and the
// key figures and the metric cards (PT-19) of the row of the period (ticket #279), of the row of
// the running month (ticket #280) and of the row "Ausblick" (ticket #281).
// No EUI component (IM-1): pure functions; KennzahlenPage.tsx shows the page, src/chart/
// TimeChart.tsx draws the chart, MetricGrid.tsx draws the cards. EUI pages (CR-15): none here.
// Definitions (spec #135, Q7, Q11, V5): "Einnahmen" is the sum of the income categories, "Ausgaben"
// the sum of all expense groups. A complete month is a month of the period before the running
// month (the month of the last booked day, Q11 of ADR 0014). The chart shows only the complete
// months (F-11): a running month falls at its end and looks like a drop.
// Key figures (Q7, Q11, Q15, Q22, glossary): "Überschuss" is income minus expenses; "Sparquote" is
// the surplus divided by the income, a share without "+"; "Fixkosten" is the share of the expense
// group "Fixkosten" in the expenses; "Ausgaben pro Monat" is the average of the complete months.
// A value that cannot be calculated is NaN: the card shows "k. A." (C-30).
// Rules of the cards: BU-5 (4 cards in a row), C-22 and C-31a (a period with the running month
// names the last booked day; an average names its complete months; no subtitle that repeats the
// heading of the row, review R10), C-26 (a negative surplus has an arrow, review R5), C-27a and
// D-33 (a trend shows only complete months; its text names them, review R2), F-4, F-7, F-13 and
// F-15 (the values through format.ts, reviews R3 and R4), PG-12 (the targets of Q17).
// Rules: C-3 and C-4 (a time series as lines), BU-1 (2 lines), D-7 and CR-7 (the title tells the
// measure, the unit, the period), D-6a (the subtitle), D-33 (the description tells the main
// message; it compares with `>`: an equal month is not "höher", review R12), F-10 (the period
// through format.ts), V-11 and the glossary (the words of the target group "Private").
import type { TimeChartProps } from '../chart/TimeChart';
import type { AccountBalances, ActivePlan, DebtList, UsualMonth } from '../data/DataSource';
import {
  formatChangeWithArrow,
  formatCount,
  formatLongDate,
  formatMetricAmount,
  formatMonth,
  formatMonthName,
  formatShare,
  formatSignedMetricAmount,
  formatWholeAmount,
  NBSP,
  NOT_AVAILABLE,
} from '../format';
import { forecastRows, forecastSum, planPeriod, type ForecastPlan } from '../budget/forecast';
import { cents, monthsOf, periodRows, type IsoMonth, type Period } from '../budget/model';
import { BUDGET_STATUS, FORECAST_HASH, NO_PLAN_TITLE, OVERVIEW_HASH, periodText, planLaterTitle } from '../budget/overview';
import { addMonths, periodQuery } from '../budget/period';
import { ACTIVE_PLAN_HASH, NEW_PLAN_HASH } from '../plan/PlanPages';
import { dailyBalance, DEFAULT_HORIZON, hasForecast, lowestExpected, type BalanceDay } from '../report/forecast';
import { DEFAULT_FORECAST_VIEW } from '../report/ForecastTab';
import { forecastHash, REPORT_HASH, REPORT_HOME } from '../report/ReportPage';
import { valueDomainOf } from '../report/monthChart';
import type { Book } from '../report/types';
import type { MetricCard } from './MetricGrid';

export const KENNZAHLEN_TITLE = 'Kennzahlen';
export const KENNZAHLEN_HASH = '#berichte/kennzahlen';

/** The chart shows from this number of complete months of the period on (V5). */
export const MIN_CHART_MONTHS = 2;

export const LOADING_LABEL = KENNZAHLEN_TITLE;
export const FEW_MONTHS_TITLE = 'Noch zu wenige abgeschlossene Monate';
export const FEW_MONTHS_TEXT = `Das Diagramm zeigt Einnahmen und Ausgaben ab ${formatCount(MIN_CHART_MONTHS)} abgeschlossenen Monaten im Zeitraum. Wähle im Feld Zeitraum einen längeren Zeitraum aus.`;
export const NO_BOOKINGS_TEXT = 'Wähle im Feld Zeitraum einen anderen Zeitraum aus.';
/** ST-2: the running year has no bookings, so only an import in the chat adds them. */
export const NO_BOOKINGS_HOME_TEXT = 'Importiere im Chat einen Kontoauszug.';
export const SHOW_THIS_YEAR = 'Dieses Jahr anzeigen';
export const VIEW_REPORT = 'Jahresbericht ansehen';

/** "Keine Buchungen im Zeitraum Jänner–März 2026" (ST-1). */
export function noBookingsTitle(period: Period): string {
  return `Keine Buchungen im Zeitraum ${periodText(period)}`;
}

/** The income and the expenses of each month of a period. */
export interface MonthFigures {
  /** The months of the period, in their order. */
  months: IsoMonth[];
  /** The booked income of each month of `months`, with cents. */
  income: number[];
  /** The booked expenses of each month of `months`, with cents. */
  expenses: number[];
  /** The booked expenses of the group "Fixkosten" of each month of `months`, with cents. */
  fixedCosts: number[];
  /** The months of `months` before the running month. */
  completeMonths: IsoMonth[];
  /** False when no category has a booked amount in the period. */
  hasBookings: boolean;
}

/**
 * The income and the expenses of each month of `period`.
 *
 * @param running The running month: the month of the last booked day. A month before it is complete.
 */
export function monthFigures(books: Book[], period: Period, running: IsoMonth): MonthFigures {
  const months = monthsOf(period);
  const rows = periodRows(books, period);
  const income = months.map(() => 0);
  const expenses = months.map(() => 0);
  const fixedCosts = months.map(() => 0);
  for (const row of rows) {
    const target = row.kind === 'income' ? income : expenses;
    const isFixed = row.kind === 'expense' && row.group === 'Fixkosten';
    row.months.forEach((cell, index) => {
      target[index] = cents(target[index] + cell.booked);
      if (isFixed) fixedCosts[index] = cents(fixedCosts[index] + cell.booked);
    });
  }
  return {
    months,
    income,
    expenses,
    fixedCosts,
    completeMonths: months.filter((month) => month < running),
    hasBookings: rows.some((row) => row.months.some((cell) => cell.booked !== 0)),
  };
}

/** True when the period has enough complete months for the chart (V5). */
export function showsChart(figures: MonthFigures): boolean {
  return figures.completeMonths.length >= MIN_CHART_MONTHS;
}

export type IncomeExpensesChart = Omit<TimeChartProps, 'height' | 'titleLevel'>;

/**
 * The line chart of the income and the expenses of the complete months (V1, V2, V5), or `null`
 * with fewer than 2 complete months: then the page shows the empty state of the chart.
 */
export function incomeExpensesChart(figures: MonthFigures): IncomeExpensesChart | null {
  if (!showsChart(figures)) return null;
  const months = figures.completeMonths;
  const count = months.length;
  // The complete months are the first months of the period.
  const income = figures.income.slice(0, count);
  const expenses = figures.expenses.slice(0, count);
  const range = periodText({ from: months[0], to: months[count - 1] });
  const higher = income.filter((value, index) => value > expenses[index]).length;
  return {
    title: `Einnahmen und Ausgaben je Monat in €, ${range}`,
    subtitle: 'Nur abgeschlossene Monate',
    description: `Einnahmen und Ausgaben je Monat, ${range}. In ${formatCount(higher)} von ${formatCount(count)} Monaten sind die Einnahmen höher als die Ausgaben.`,
    unit: 'month',
    link: { label: VIEW_REPORT, href: REPORT_HOME },
    valueDomain: valueDomainOf([...income, ...expenses]),
    // Each second hue of the palette: its neighbours are similar (overviewChart.ts).
    series: [
      { id: 'income', label: 'Einnahmen', type: 'line', hue: 0, data: months.map((date, i) => ({ date, value: income[i] })) },
      { id: 'expenses', label: 'Ausgaben', type: 'line', hue: 2, data: months.map((date, i) => ({ date, value: expenses[i] })) },
    ],
  };
}

/** The key figures of a period (Q9, Q11, Q15, Q22). A value that cannot be calculated is NaN. */
export interface PeriodKeyFigures {
  /** The income of the period: all months, with the running month. */
  income: number;
  /** The expenses of the period: all groups, all months. */
  expenses: number;
  /** Income minus expenses. */
  surplus: number;
  /** The surplus in percent of the income. NaN without income. */
  savingsRate: number;
  /** The expenses of the group "Fixkosten" in percent of the expenses. NaN without expenses. */
  fixedShare: number;
  /** The average expenses of the complete months. NaN without a complete month (C-31a, C-30). */
  averageMonth: number;
}

const sum = (values: number[]): number => cents(values.reduce((total, value) => total + value, 0));

/** The key figures of the period of `figures`. */
export function periodKeyFigures(figures: MonthFigures): PeriodKeyFigures {
  const income = sum(figures.income);
  const expenses = sum(figures.expenses);
  const surplus = cents(income - expenses);
  const complete = figures.completeMonths.length;
  return {
    income,
    expenses,
    surplus,
    savingsRate: income > 0 ? (surplus / income) * 100 : Number.NaN,
    fixedShare: expenses > 0 ? (sum(figures.fixedCosts) / expenses) * 100 : Number.NaN,
    averageMonth: complete > 0 ? cents(sum(figures.expenses.slice(0, complete)) / complete) : Number.NaN,
  };
}

/** The targets of the cards (Q12, Q17): the tabs of the page "Jahresbericht". */
export const INCOME_TARGET = `${REPORT_HASH}/einnahmen`;
export const EXPENSES_TARGET = `${REPORT_HASH}/ausgaben`;

/** "Kennzahlen Jänner–Dezember 2026": the heading of the row names the period (V4, PT-19). */
export function periodHeading(period: Period): string {
  return `Kennzahlen ${periodText(period)}`;
}

/** True when `period` holds the running month: then it is not complete (C-31a). */
export function holdsRunningMonth(period: Period, running: IsoMonth): boolean {
  return period.from <= running && running <= period.to;
}

/** "Durchschnitt September–November 2026", or the text for no complete month (C-31a). */
export function averageSubtitle(completeMonths: IsoMonth[]): string {
  if (completeMonths.length === 0) return NO_COMPLETE_MONTH;
  return `Durchschnitt ${periodText({ from: completeMonths[0], to: completeMonths[completeMonths.length - 1] })}`;
}

export const NO_COMPLETE_MONTH = 'Noch kein Monat abgeschlossen';

/**
 * The 4 cards of the row of the period (Q9, Q14, Q15, Q17, Q22).
 *
 * @param bookedUntil The last booked day. A period with the running month names it (C-31a).
 */
export function periodCards(
  figures: MonthFigures,
  period: Period,
  running: IsoMonth,
  bookedUntil: string | null,
): MetricCard[] {
  const key = periodKeyFigures(figures);
  const booked = holdsRunningMonth(period, running) && bookedUntil ? `Gebucht bis ${formatLongDate(bookedUntil)}` : undefined;
  // C-27a, D-33, review R2: a trend shows only the complete months, from 2 on; a running month
  // falls at its end and looks like a drop. Its text names the complete months.
  const complete = figures.completeMonths.length;
  const range = complete > 0 ? periodText({ from: figures.completeMonths[0], to: figures.completeMonths[complete - 1] }) : '';
  const trend = (label: string, values: number[]) =>
    complete >= MIN_CHART_MONTHS
      ? { trend: values.slice(0, complete), trendDescription: `${label} je abgeschlossenem Monat, ${range}.` }
      : {};
  const surplusByMonth = figures.income.map((value, index) => cents(value - figures.expenses[index]));
  return [
    {
      title: 'Einnahmen',
      subtitle: booked,
      value: key.income,
      format: formatMetricAmount,
      href: INCOME_TARGET,
      ...trend('Einnahmen', figures.income),
    },
    {
      title: 'Ausgaben',
      subtitle: booked,
      value: key.expenses,
      format: formatMetricAmount,
      extra: { label: 'Fixkosten', value: formatShare(key.fixedShare) },
      href: EXPENSES_TARGET,
      ...trend('Ausgaben', figures.expenses),
    },
    {
      title: 'Überschuss',
      subtitle: booked ?? 'Einnahmen minus Ausgaben',
      value: key.surplus,
      format: formatSignedMetricAmount,
      // C-26, review R5: a negative surplus has an arrow that points down as second signal.
      extra: { label: 'Sparquote', value: formatShare(key.savingsRate), ...(Math.round(key.surplus) < 0 ? { icon: '↓' } : {}) },
      ...trend('Überschuss', surplusByMonth),
    },
    {
      title: 'Ausgaben pro Monat',
      subtitle: averageSubtitle(figures.completeMonths),
      value: key.averageMonth,
      format: formatMetricAmount,
      href: EXPENSES_TARGET,
      ...trend('Ausgaben', figures.expenses),
    },
  ];
}

/** The main message of the row of the period for screen readers (D-33). */
export function periodDescription(figures: MonthFigures): string {
  const key = periodKeyFigures(figures);
  return `Einnahmen ${formatMetricAmount(key.income)}, Ausgaben ${formatMetricAmount(key.expenses)}, Überschuss ${formatSignedMetricAmount(key.surplus)}.`;
}

// ---------------------------------------------------------------------------------------------
// The row of the running month (ticket #280): "Ausgaben im <Monat>", "Unterschied zum Budget",
// "Ausgaben pro Monat" of the last 3 complete months and "Nettovermögen".
// Rules: V8 (the row only when the period holds the running month and is longer than it), C-22,
// C-31 and C-31a (the subtitles tell the last booked day, the months of the average and the same
// days of the comparison), C-26 and C-26a (the change to the last month is neutral: sign, arrow,
// text; a negative net worth has an arrow), CR-4, A-10 and HS-3 (only the budget comparison has a
// status color, as a badge with an icon, with the words of BUDGET_STATUS), C-30 ("k. A." for a value
// that the page cannot load or calculate), F-4, F-8, F-11 (through format.ts), ST-2 and Q16 ("Kein
// Budget" leads to "Plan › Neuer Plan"), PG-12, A-13 and Q17 (the targets), V-11 and the glossary
// ("Unterschied zum Budget": the expected amount minus the budget; "Nettovermögen": Vermögen minus
// Schulden).

/** The targets of the cards of the running month (Q16, Q17). */
export const NEW_PLAN_TARGET = NEW_PLAN_HASH;
export const ACCOUNTS_TARGET = '#konten/kontenplan';

/** The number of complete months of the average of the row of the running month (Q7, C-22). */
export const AVERAGE_MONTHS = 3;

export const BUDGET_DIFFERENCE_TITLE = 'Unterschied zum Budget';
export const EXPECTED_SUBTITLE = 'Erwartet bis Monatsende';
export const NO_BUDGET = 'Kein Budget';
export const NET_WORTH_TITLE = 'Nettovermögen';
export const NET_WORTH_SUBTITLE = 'Vermögen minus Schulden';
/** The text after the arrow of a negative net worth (C-26). */
export const MORE_DEBTS_TEXT = 'Mehr Schulden als Vermögen';
/** The warning sign in the badge "Über Budget", in the text form (U+26A0 U+FE0E), as the EUI icon "warning". */
export const WARNING_SIGN = '⚠︎';

/**
 * True when the page shows the row of the running month (V8, FL-8, C-31): the period holds the
 * running month and is longer than it.
 */
export function showsMonthRow(period: Period, running: IsoMonth): boolean {
  return holdsRunningMonth(period, running) && monthsOf(period).length > 1;
}

/** "Kennzahlen im Dezember 2026" (V10, PT-19). */
export function monthHeading(running: IsoMonth): string {
  return `Kennzahlen im ${formatMonth(running)}`;
}

/** The number of days of a month. */
function daysOf(month: IsoMonth): number {
  return new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
}

/**
 * The expenses of a month from its first day to the day `lastDay`, with cents. A transaction
 * counts as in `bookRows`: in the year of its book, not after the last booked day of that book,
 * on the account of an expense category of the books.
 */
export function expensesUntil(books: Book[], month: IsoMonth, lastDay: number): number {
  const expenseAccounts = new Set(
    books.flatMap((book) => book.categories.filter((category) => category.kind === 'expense').map((category) => category.account)),
  );
  const year = Number(month.slice(0, 4));
  let total = 0;
  for (const book of books) {
    if (book.year !== year) continue;
    for (const transaction of book.transactions) {
      if (transaction.date.slice(0, 7) !== month || transaction.date > book.today) continue;
      if (Number(transaction.date.slice(8, 10)) > lastDay || !expenseAccounts.has(transaction.account)) continue;
      total += transaction.amount;
    }
  }
  return cents(total);
}

/** The expenses of the running month and of the last month up to the same day (Q7, C-31a). */
export interface MonthToDate {
  /** The expenses of the running month up to the last booked day. */
  expenses: number;
  /** The last month. */
  lastMonth: IsoMonth;
  /** The last day of the last month that the comparison counts. */
  lastDay: number;
  /** The expenses of the last month up to `lastDay`. */
  lastMonthExpenses: number;
  /** The change in percent. NaN when the last month has no expenses up to `lastDay`. */
  change: number;
}

/** The expenses of the running month against the last month up to the same day (Q7, C-31a). */
export function monthToDate(books: Book[], bookedUntil: string): MonthToDate {
  const running = bookedUntil.slice(0, 7);
  const day = Number(bookedUntil.slice(8, 10));
  const lastMonth = addMonths(running, -1);
  // The 31st compares with the 30th of a month with 30 days: the whole last month.
  const lastDay = Math.min(day, daysOf(lastMonth));
  const expenses = expensesUntil(books, running, day);
  const lastMonthExpenses = expensesUntil(books, lastMonth, lastDay);
  return {
    expenses,
    lastMonth,
    lastDay,
    lastMonthExpenses,
    change: lastMonthExpenses > 0 ? ((expenses - lastMonthExpenses) / lastMonthExpenses) * 100 : Number.NaN,
  };
}

/** "zum 1.–7. November", "zum 1. November" (C-26a, C-31a, F-10). */
export function sameDaysText(lastMonth: IsoMonth, lastDay: number): string {
  const days = lastDay === 1 ? '1.' : `1.–${formatCount(lastDay)}.`;
  return `zum ${days} ${formatMonthName(lastMonth)}`;
}

/**
 * The difference of the running month to the active plan (Q16), or `null` without a budget: no
 * active plan, or a plan that does not hold the running month.
 */
export interface BudgetDifference {
  /** The expected expenses at the end of the month minus their budget, in whole euros. */
  difference: number;
  /** True when the expected expenses are above the budget ("Über Budget"). */
  over: boolean;
}

/**
 * The expected expenses of the running month minus the budget of the active plan for it, as the
 * forecast of "Budget › Forecast" counts them (V22 of ADR 0014): each expense category expects
 * its budget, or its booked amount when that is higher. Whole euros as the rows (F-5, PT-16).
 * `null` when the plan does not hold the running month.
 */
export function budgetDifference(books: Book[], plan: ForecastPlan, running: IsoMonth): BudgetDifference | null {
  const { from, to } = planPeriod(plan);
  if (running < from || running > to) return null;
  const rows = forecastRows(books, plan, { from: running, to: running }, running).filter((row) => row.kind === 'expense');
  const budget = rows.reduce((total, row) => total + row.budget, 0);
  const expected = forecastSum(rows);
  const difference = expected - budget + 0;
  return { difference, over: difference > 0 };
}

/** The subtitle of the card without a budget (Q16): why the month has no budget. */
export function noBudgetSubtitle(plan: ForecastPlan | null, running: IsoMonth): string {
  if (!plan) return NO_PLAN_TITLE;
  const { from, to } = planPeriod(plan);
  return running < from ? planLaterTitle(plan) : `Dein Plan galt bis ${formatMonth(to)}`;
}

/**
 * The last complete months before the running month, at most `AVERAGE_MONTHS` (Q7): only months of
 * a year with a book, from the month of the first transaction of the books on. A month before the
 * first transaction is not a month with 0 € of expenses.
 */
export function lastCompleteMonths(books: Book[], running: IsoMonth): IsoMonth[] {
  const years = new Set(books.map((book) => book.year));
  const dates = books.flatMap((book) => book.transactions.map((transaction) => transaction.date));
  if (dates.length === 0) return [];
  const first = dates.reduce((min, date) => (date < min ? date : min)).slice(0, 7);
  return monthsOf({ from: addMonths(running, -AVERAGE_MONTHS), to: addMonths(running, -1) }).filter(
    (month) => month >= first && years.has(Number(month.slice(0, 4))),
  );
}

/** Vermögen minus Schulden (Q5, Q10): the sum of the balances; a debt is below 0 in the book. */
export function netWorth(balances: AccountBalances): number {
  return cents(balances.accounts.reduce((total, account) => total + Number(account.balance), 0));
}

/** The data of the row of the running month. `undefined`: the page cannot load it (C-30). */
export interface MonthRowData {
  books: Book[];
  /** The last booked day. Its month is the running month. */
  bookedUntil: string;
  /** The active plan, `null` without a plan. */
  plan: ActivePlan | null | undefined;
  /** The balances of the accounts. */
  balances: AccountBalances | undefined;
}

/** The card "Unterschied zum Budget" (Q6, Q16, ST-2, HS-3). */
function budgetCard(books: Book[], plan: ActivePlan | null | undefined, running: IsoMonth, overview: string): MetricCard {
  // C-30: the plan cannot load, so the value is unknown.
  if (plan === undefined) return { title: BUDGET_DIFFERENCE_TITLE, subtitle: EXPECTED_SUBTITLE, value: Number.NaN };
  const result = plan ? budgetDifference(books, plan, running) : null;
  if (!result) {
    // Q16, ST-2: without a budget, the card leads to a new plan.
    return { title: BUDGET_DIFFERENCE_TITLE, subtitle: noBudgetSubtitle(plan, running), value: NO_BUDGET, href: NEW_PLAN_TARGET };
  }
  // Q6, C-26a, HS-9: only the comparison with the budget has a status color: the label and the
  // severity of the status of "Budget › Übersicht" (BUDGET_STATUS). As there, only "Über Budget"
  // has an icon (CR-4): the warning sign, as text, because the library draws `icon` as text.
  const status = result.over ? BUDGET_STATUS.over : BUDGET_STATUS.in;
  return {
    title: BUDGET_DIFFERENCE_TITLE,
    subtitle: EXPECTED_SUBTITLE,
    value: result.difference,
    format: formatSignedMetricAmount,
    extra: {
      value: status.label,
      status: status.severity === 'unknown' ? undefined : status.severity,
      ...(status.icon ? { icon: WARNING_SIGN } : {}),
    },
    href: overview,
  };
}

/**
 * The 4 cards of the row of the running month (Q9, Q16, Q17, ticket #280).
 */
export function monthCards({ books, bookedUntil, plan, balances }: MonthRowData): MetricCard[] {
  const running = bookedUntil.slice(0, 7);
  const toDate = monthToDate(books, bookedUntil);
  const overview = `${OVERVIEW_HASH}${periodQuery({ from: running, to: running })}`;
  const averageMonths = lastCompleteMonths(books, running);
  const average = averageMonths.length > 0 ? monthFigures(books, { from: averageMonths[0], to: averageMonths[averageMonths.length - 1] }, running) : null;
  const averageValue = average ? cents(sum(average.expenses) / average.months.length) : Number.NaN;
  const worth = balances ? netWorth(balances) : Number.NaN;
  return [
    {
      title: `Ausgaben im ${formatMonthName(running)}`,
      subtitle: `Gebucht bis ${formatLongDate(bookedUntil)}`,
      value: toDate.expenses,
      format: formatMetricAmount,
      // C-26a: a neutral change with a sign, an arrow and a text; no status color (Q6).
      ...(Number.isFinite(toDate.change)
        ? { extra: { value: `${formatChangeWithArrow(toDate.change)} ${sameDaysText(toDate.lastMonth, toDate.lastDay)}` } }
        : {}),
      href: overview,
    },
    budgetCard(books, plan, running, overview),
    {
      title: 'Ausgaben pro Monat',
      subtitle: averageSubtitle(averageMonths),
      value: averageValue,
      format: formatMetricAmount,
      ...(average && average.months.length >= MIN_CHART_MONTHS
        ? {
            trend: average.expenses,
            trendDescription: `Ausgaben je abgeschlossenem Monat, ${periodText({ from: averageMonths[0], to: averageMonths[averageMonths.length - 1] })}.`,
          }
        : {}),
    },
    {
      title: NET_WORTH_TITLE,
      subtitle: NET_WORTH_SUBTITLE,
      value: worth,
      format: formatMetricAmount,
      // C-26: a negative net worth has an arrow that points down as second signal.
      ...(Math.round(worth) < 0 ? { extra: { value: MORE_DEBTS_TEXT, icon: '↓' } } : {}),
      href: ACCOUNTS_TARGET,
    },
  ];
}

/** The main message of the row of the running month for screen readers (D-33). */
export function monthDescription(cards: MetricCard[]): string {
  return cards
    .map((card) => {
      const value = typeof card.value === 'number' ? (card.format ?? formatMetricAmount)(card.value) : card.value;
      return `${card.title} ${value}${card.extra?.status ? `, ${card.extra.value}` : ''}`;
    })
    .join(', ')
    .concat('.');
}

// ---------------------------------------------------------------------------------------------
// The row "Ausblick" (ticket #281, Q20, Q21): "Schuldenfrei in", "Ziel des aktiven Plans",
// "Erwarteter Überschuss bis Jahresende" and "Tiefster Kontostand".
// Rules: B-1 (the figures of the target group "Private"), BU-5 (4 cards), C-26 (a negative value
// has an arrow that points down as second signal), C-30 ("k. A." for a value that the page cannot
// load or calculate; the subtitle tells why), CR-4 (no status color: an outlook is not a
// comparison with a budget, Q6), A-13, PG-12 and Q17 (a card opens the page that explains its
// value; a card without a target is not a button), F-4 (a surplus and a balance with a sign), F-7
// (a no-break space in "15 Monate"), F-9 (month names through format.ts), V-11 and the glossary
// ("Forecast", "Plan", "Schulden").
// "Schuldenfrei in" uses the arithmetic of dev/debt-plan.md, section "Simulation of the debts",
// with the order "highest_rate", the default of the tool `plan_debt_payoff`. The payment of a
// month is the term of the glossary: the minimum payments and the usual surplus of a month. It is
// the capacity of dev/debt-plan.md ("Payment of a month", step 1) with the whole surplus: what the
// usual month pays to the debts (its categories of the kind "debt", Q7) plus its surplus (income
// minus each other category; a surplus below 0 lowers it), at least the sum of the minimum
// payments. C-31a: the subtitle names the months of the usual month; without a complete month,
// the value is "k. A.".

/** The heading of the row (Q20). */
export const OUTLOOK_HEADING = 'Ausblick';
export const DEBT_FREE_TITLE = 'Schuldenfrei in';
export const PLAN_GOAL_TITLE = 'Ziel des aktiven Plans';
export const YEAR_SURPLUS_TITLE = 'Erwarteter Überschuss bis Jahresende';
export const LOWEST_BALANCE_TITLE = 'Tiefster Kontostand';
export const NO_DEBTS = 'Keine Schulden';
export const NO_PLAN = 'Kein Plan';
/** The text after the arrow of a negative balance or surplus (C-26). */
export const BELOW_ZERO_TEXT = `Unter ${formatWholeAmount(0)}`;
export const MORE_EXPENSES_TEXT = 'Mehr Ausgaben als Einnahmen';

/** A plan has at most 600 months (dev/debt-plan.md, "Limits"). */
export const MAX_DEBT_MONTHS = 600;

/** One debt with the numbers of the simulation. */
interface SimDebt {
  account: string;
  balance: number;
  rate: number;
  minimum: number;
}

/** The order "highest_rate": the highest rate first, then the smallest balance, then the account. */
function byHighestRate(a: SimDebt, b: SimDebt): number {
  return b.rate - a.rate || a.balance - b.balance || a.account.localeCompare(b.account);
}

/**
 * The number of months until each debt is 0 when the household pays `payment` each month
 * (dev/debt-plan.md, "Simulation of the debts"): the interest of a month, then each minimum
 * payment, then the rest to the first debt of the order. 0 without a debt. `null` when
 * `MAX_DEBT_MONTHS` months do not pay the debts.
 */
export function monthsToDebtFree(debts: SimDebt[], payment: number): number | null {
  const order = [...debts].sort(byHighestRate);
  const balances = order.map((debt) => cents(debt.balance));
  for (let month = 0; month < MAX_DEBT_MONTHS; month++) {
    if (balances.every((balance) => balance <= 0)) return month;
    let left = cents(payment);
    order.forEach((debt, i) => {
      if (balances[i] <= 0) return;
      balances[i] = cents(balances[i] + Math.round(((balances[i] * debt.rate) / 1200) * 100) / 100);
      const amount = Math.min(balances[i], debt.minimum, left);
      balances[i] = cents(balances[i] - amount);
      left = cents(left - amount);
    });
    order.forEach((_, i) => {
      const extra = Math.min(balances[i], left);
      if (extra <= 0) return;
      balances[i] = cents(balances[i] - extra);
      left = cents(left - extra);
    });
  }
  return balances.every((balance) => balance <= 0) ? MAX_DEBT_MONTHS : null;
}

/** "1 Monat", "15 Monate" (F-7). */
export function formatMonths(value: number): string {
  if (!Number.isFinite(value)) return NOT_AVAILABLE;
  return `${formatCount(value)}${NBSP}${Math.round(value) === 1 ? 'Monat' : 'Monate'}`;
}

/** The result of "Schuldenfrei in". */
export interface DebtFree {
  /** The months until each debt is 0, NaN when the page cannot calculate them (C-30). */
  months: number;
  /** The payment of a month to the debts. */
  payment: number;
  /** The complete months of the usual month (C-31a). */
  monthsOfAverage?: string[];
  /** Why the value is NaN, for the subtitle (C-30). */
  reason?: string;
}

export const DEBT_VALUES_MISSING = 'Zinssatz oder Mindestrate fehlt';
export const NO_DEBT_PAYMENT = 'Keine Zahlung an die Schulden';
export const DEBT_TOO_LONG = 'Mehr als 50 Jahre';

/**
 * "Schuldenfrei in" (Q20, glossary): the balances, the rates and the minimum payments of the
 * debts, and the payment to the debts plus the surplus of the usual month (Q7). `null` without a
 * debt ("Keine Schulden"). NaN without a complete month (C-31a).
 */
export function debtFree(debts: DebtList, usual: UsualMonth): DebtFree | null {
  if (debts.debts.length === 0) return null;
  if (usual.months.length === 0) return { months: Number.NaN, payment: Number.NaN, reason: NO_COMPLETE_MONTH };
  if (debts.debts.some((debt) => debt.interest_rate === null || debt.minimum_payment === null)) {
    return { months: Number.NaN, payment: Number.NaN, reason: DEBT_VALUES_MISSING };
  }
  const sim = debts.debts.map((debt) => ({
    account: debt.account,
    balance: Number(debt.balance),
    rate: Number(debt.interest_rate),
    minimum: Number(debt.minimum_payment),
  }));
  const minimums = cents(sim.reduce((total, debt) => total + debt.minimum, 0));
  const usualPayment = cents(
    usual.categories.filter((category) => category.kind === 'debt').reduce((total, category) => total + Number(category.amount), 0),
  );
  const surplus = cents(Number(usual.income) - Number(usual.expenses));
  const payment = Math.max(minimums, cents(usualPayment + surplus));
  if (payment <= 0) return { months: Number.NaN, payment, reason: NO_DEBT_PAYMENT };
  const months = monthsToDebtFree(sim, payment);
  return months === null ? { months: Number.NaN, payment, reason: DEBT_TOO_LONG } : { months, payment, monthsOfAverage: usual.months };
}

/** The progress of the active plan to its goal (Q21), in percent from 0 to 100. */
export interface PlanProgress {
  percent: number;
  /** What the percent counts, for the subtitle (C-22). */
  subtitle: string;
}

/**
 * The progress of the active plan. A debt plan with its debts: the share of the debts at the start
 * of the plan that the household paid since then. Each other plan: the share of the months of the
 * plan before the running month.
 *
 * @param debts The debts of today. `undefined`: the page cannot load them; then the months count.
 */
export function planProgress(plan: ActivePlan, running: IsoMonth, debts: DebtList | undefined): PlanProgress {
  const goal = `Ziel im ${formatMonth(plan.goal_month)}`;
  const start = plan.debts ? plan.debts.reduce((total, debt) => total + Number(debt.balance), 0) : 0;
  if (plan.goal_kind === 'schulden' && start > 0 && debts) {
    const owed = debts.debts.reduce((total, debt) => total + Number(debt.balance), 0);
    const percent = Math.min(100, Math.max(0, ((start - owed) / start) * 100));
    return { percent, subtitle: `Schulden getilgt, ${goal}` };
  }
  const all = monthsOf({ from: plan.first_month, to: plan.goal_month }).length;
  const done = running < plan.first_month ? 0 : monthsOf({ from: plan.first_month, to: addMonths(running, -1) }).length;
  const percent = all > 0 ? Math.min(100, (done / all) * 100) : 0;
  return { percent, subtitle: `Zeit vergangen, ${goal}` };
}

/**
 * The expected surplus of the running year (Q20): the income minus the expenses of each month of
 * the year, as the forecast of "Budget › Forecast" counts them (V22 of ADR 0014): booked before
 * the running month, the budget or the higher booked amount in it, the plan after it. Whole euros.
 */
export function yearSurplus(books: Book[], plan: ForecastPlan, running: IsoMonth): number {
  const year = { from: `${running.slice(0, 4)}-01`, to: `${running.slice(0, 4)}-12` };
  const rows = forecastRows(books, plan, year, running);
  const income = forecastSum(rows.filter((row) => row.kind === 'income'));
  const expenses = forecastSum(rows.filter((row) => row.kind === 'expense'));
  return income - expenses + 0;
}

/** The lowest expected balance of the current account (Q20), or `null` without a forecast. */
export function lowestBalance(books: Book[]): BalanceDay | null {
  const newest = [...books].sort((a, b) => b.year - a.year)[0];
  if (!newest || !hasForecast(newest)) return null;
  return lowestExpected(dailyBalance(newest, DEFAULT_HORIZON));
}

/** The target of "Tiefster Kontostand": the tab "Forecast" of the page "Jahresbericht" with the chart of the balance. */
export const LOWEST_BALANCE_TARGET = forecastHash({ view: DEFAULT_FORECAST_VIEW, months: DEFAULT_HORIZON });

/** The data of the row "Ausblick". `undefined`: the page cannot load it (C-30). */
export interface OutlookRowData {
  books: Book[];
  /** The last booked day. Its month is the running month. */
  bookedUntil: string;
  /** The active plan, `null` without a plan. */
  plan: ActivePlan | null | undefined;
  /** The debts of today. */
  debts: DebtList | undefined;
  /** The usual month of the book (Q7). */
  usual: UsualMonth | undefined;
}

/** The card "Schuldenfrei in" (Q20). */
function debtFreeCard(debts: DebtList | undefined, usual: UsualMonth | undefined, plan: ActivePlan | null | undefined): MetricCard {
  const target = plan ? { href: ACTIVE_PLAN_HASH } : {};
  if (debts && debts.debts.length === 0) return { title: DEBT_FREE_TITLE, value: NO_DEBTS };
  // C-30: the debts or the usual month cannot load.
  if (!debts || !usual) return { title: DEBT_FREE_TITLE, value: Number.NaN, format: formatMonths, ...target };
  const result = debtFree(debts, usual)!;
  return {
    title: DEBT_FREE_TITLE,
    // C-22, C-31a: the payment and the complete months of the usual month.
    subtitle: result.reason ?? `${formatMetricAmount(result.payment)} pro Monat, ${averageSubtitle(result.monthsOfAverage ?? [])}`,
    value: result.months,
    format: formatMonths,
    ...target,
  };
}

/** The card "Ziel des aktiven Plans" (Q21). */
function planGoalCard(plan: ActivePlan | null | undefined, running: IsoMonth, debts: DebtList | undefined): MetricCard {
  if (plan === undefined) return { title: PLAN_GOAL_TITLE, value: Number.NaN, format: formatShare };
  // ST-2, Q16: without a plan, the card leads to a new plan.
  if (plan === null) return { title: PLAN_GOAL_TITLE, subtitle: NO_PLAN_TITLE, value: NO_PLAN, href: NEW_PLAN_TARGET };
  const progress = planProgress(plan, running, debts);
  return {
    title: PLAN_GOAL_TITLE,
    subtitle: progress.subtitle,
    value: progress.percent,
    format: formatShare,
    progress: { max: 100 },
    href: ACTIVE_PLAN_HASH,
  };
}

/** The card "Erwarteter Überschuss bis Jahresende" (Q20). */
function yearSurplusCard(books: Book[], plan: ActivePlan | null | undefined, running: IsoMonth): MetricCard {
  const year = running.slice(0, 4);
  // The forecast needs the active plan (Q1a of spec #132): without it, the value is unknown (C-30).
  if (!plan) {
    return { title: YEAR_SURPLUS_TITLE, subtitle: plan === null ? NO_PLAN_TITLE : undefined, value: Number.NaN, format: formatSignedMetricAmount };
  }
  const value = yearSurplus(books, plan, running);
  return {
    title: YEAR_SURPLUS_TITLE,
    subtitle: `Gebucht und Forecast, ${periodText({ from: `${year}-01`, to: `${year}-12` })}`,
    value,
    format: formatSignedMetricAmount,
    // C-26: a negative surplus has an arrow that points down as second signal.
    ...(Math.round(value) < 0 ? { extra: { value: MORE_EXPENSES_TEXT, icon: '↓' } } : {}),
    href: `${FORECAST_HASH}${periodQuery({ from: `${year}-01`, to: `${year}-12` })}`,
  };
}

/** The card "Tiefster Kontostand" (Q20). */
function lowestBalanceCard(books: Book[]): MetricCard {
  const low = lowestBalance(books);
  if (!low) return { title: LOWEST_BALANCE_TITLE, value: Number.NaN, format: formatSignedMetricAmount };
  return {
    title: LOWEST_BALANCE_TITLE,
    subtitle: `Erwartet im ${formatMonth(low.date)}, nächste ${formatCount(DEFAULT_HORIZON)}${NBSP}Monate`,
    value: low.value,
    format: formatSignedMetricAmount,
    // C-26: a negative balance has an arrow that points down as second signal.
    ...(Math.round(low.value) < 0 ? { extra: { value: BELOW_ZERO_TEXT, icon: '↓' } } : {}),
    href: LOWEST_BALANCE_TARGET,
  };
}

/** The 4 cards of the row "Ausblick" (Q20, Q21, ticket #281). */
export function outlookCards({ books, bookedUntil, plan, debts, usual }: OutlookRowData): MetricCard[] {
  const running = bookedUntil.slice(0, 7);
  return [debtFreeCard(debts, usual, plan), planGoalCard(plan, running, debts), yearSurplusCard(books, plan, running), lowestBalanceCard(books)];
}
