// Tests of the model of the page "Berichte › Kennzahlen" (spec #135, tickets #278 to #281).
import { describe, expect, it } from 'vitest';
import { monthsOf, periodRows } from '../budget/model';
import { demoHousehold } from '../demo/haushalt';
import { formatMonth, formatSignedMetricAmount, MINUS, NBSP } from '../format';
import type { ActivePlan, DebtList, DebtRow, UsualMonth } from '../data/DataSource';
import { DEMO_PLAN_START, demoBalances, demoDebts, demoProposal, demoUsualMonth } from '../demo/plan';
import { formatMetricAmount } from '../format';
import type { Book } from '../report/types';
import {
  averageSubtitle,
  budgetDifference,
  DEBT_TOO_LONG,
  DEBT_VALUES_MISSING,
  debtFree,
  formatMonths,
  lowestBalance,
  monthsToDebtFree,
  NO_DEBT_PAYMENT,
  NO_DEBTS,
  NO_PLAN,
  outlookCards,
  type OutlookRowData,
  planProgress,
  yearSurplus,
  holdsRunningMonth,
  incomeExpensesChart,
  lastCompleteMonths,
  monthCards,
  monthDescription,
  monthFigures,
  monthHeading,
  monthToDate,
  netWorth,
  noBookingsTitle,
  noBudgetSubtitle,
  periodCards,
  periodDescription,
  periodHeading,
  periodKeyFigures,
  sameDaysText,
  showsChart,
  showsMonthRow,
  type MonthFigures,
  WARNING_SIGN,
} from './keyFigures';

const books = () => [demoHousehold()];
const YEAR = { from: '2026-01', to: '2026-12' };

/** Figures with the given income and expenses of complete months. */
function figures(income: number[], expenses: number[], fixedCosts = expenses.map(() => 0)): MonthFigures {
  const months = income.map((_, index) => `2026-${String(index + 1).padStart(2, '0')}`);
  return { months, income, expenses, fixedCosts, completeMonths: months, hasBookings: true };
}

/** The same figures, with the last month as the running month. */
function withRunningMonth(base: MonthFigures): MonthFigures {
  return { ...base, completeMonths: base.months.slice(0, -1) };
}

describe('monthFigures', () => {
  it('sums the income and all expense groups of each month, as the rows of the period', () => {
    const result = monthFigures(books(), YEAR, '2026-12');
    expect(result.months).toHaveLength(12);
    const rows = periodRows(books(), YEAR);
    const sum = (kind: 'income' | 'expense') =>
      rows.filter((row) => row.kind === kind).reduce((total, row) => total + row.months[10].booked, 0);
    expect(result.income[10]).toBeCloseTo(sum('income'), 2);
    expect(result.expenses[10]).toBeCloseTo(sum('expense'), 2);
    const fixed = rows
      .filter((row) => row.kind === 'expense' && row.group === 'Fixkosten')
      .reduce((total, row) => total + row.months[10].booked, 0);
    expect(result.fixedCosts[10]).toBeCloseTo(fixed, 2);
    expect(fixed).toBeGreaterThan(0);
    expect(result.hasBookings).toBe(true);
  });

  it('counts the months before the running month as complete', () => {
    const complete = monthFigures(books(), YEAR, '2026-12').completeMonths;
    expect(complete).toHaveLength(11);
    expect(complete[0]).toBe('2026-01');
    expect(complete[10]).toBe('2026-11');
    expect(monthFigures(books(), { from: '2026-12', to: '2026-12' }, '2026-12').completeMonths).toEqual([]);
  });

  it('has no bookings in a period before the book', () => {
    const result = monthFigures(books(), { from: '2020-01', to: '2020-12' }, '2026-12');
    expect(result.hasBookings).toBe(false);
    expect(result.income.every((value) => value === 0)).toBe(true);
  });
});

describe('incomeExpensesChart (V5, D-33)', () => {
  it('shows from 2 complete months on', () => {
    expect(showsChart(figures([1], [1]))).toBe(false);
    expect(incomeExpensesChart(figures([1], [1]))).toBeNull();
    expect(showsChart(figures([1, 2], [1, 2]))).toBe(true);
    expect(incomeExpensesChart(figures([1, 2], [1, 2]))).not.toBeNull();
  });

  it('names the measure, the unit and the complete months in the title (D-7)', () => {
    const chart = incomeExpensesChart(figures([3000, 3000, 3000], [2000, 2500, 2800]))!;
    expect(chart.title).toBe('Einnahmen und Ausgaben je Monat in €, Jänner–März 2026');
    expect(chart.subtitle).toBe('Nur abgeschlossene Monate');
    expect(chart.series.map((series) => [series.label, series.type])).toEqual([
      ['Einnahmen', 'line'],
      ['Ausgaben', 'line'],
    ]);
    expect(new Set(chart.series.map((series) => series.hue)).size).toBe(2);
  });

  it('counts a month with equal income and expenses not as "höher" (review R12)', () => {
    const chart = incomeExpensesChart(figures([3000, 2000, 1000], [2000, 2000, 1500]))!;
    expect(chart.description).toBe(
      'Einnahmen und Ausgaben je Monat, Jänner–März 2026. In 1 von 3 Monaten sind die Einnahmen höher als die Ausgaben.',
    );
  });

  it('starts the value axis under zero only for a month with negative expenses (ticket #122)', () => {
    expect(incomeExpensesChart(figures([3000, 3000, 3000], [2000, -420, 2800]))!.valueDomain).toEqual({
      min: -500,
      max: 3500,
    });
    expect(incomeExpensesChart(figures([3000, 3000, 3000], [2000, 2500, 2800]))!.valueDomain).toEqual({
      min: 0,
      max: 3500,
    });
  });

  it('shows only the complete months, not the running month', () => {
    const base = figures([3000, 3000, 500], [2000, 2000, 100]);
    const chart = incomeExpensesChart({ ...base, completeMonths: base.months.slice(0, 2) })!;
    expect(chart.series[0].data.map((point) => point.date)).toEqual(['2026-01', '2026-02']);
    expect(chart.title).toBe('Einnahmen und Ausgaben je Monat in €, Jänner–Februar 2026');
  });
});

describe('texts', () => {
  it('names the period in the title of the empty state (F-10)', () => {
    expect(noBookingsTitle({ from: '2026-11', to: '2026-11' })).toBe('Keine Buchungen im Zeitraum November 2026');
  });
});

describe('periodKeyFigures (Q7, Q11, Q15, Q22)', () => {
  it('sums the period and calculates the surplus, the rate, the share of "Fixkosten" and the average', () => {
    const key = periodKeyFigures(withRunningMonth(figures([3000, 3000, 1000], [2000, 2400, 600], [1200, 1200, 0])));
    expect(key.income).toBe(7000);
    expect(key.expenses).toBe(5000);
    expect(key.surplus).toBe(2000);
    expect(key.savingsRate).toBeCloseTo((2000 / 7000) * 100, 6);
    expect(key.fixedShare).toBeCloseTo(48, 6);
    // Only the complete months: (2000 + 2400) / 2.
    expect(key.averageMonth).toBe(2200);
  });

  it('gives NaN for a value that cannot be calculated (C-30)', () => {
    const key = periodKeyFigures({ ...figures([0], [0]), completeMonths: [] });
    expect(key.savingsRate).toBeNaN();
    expect(key.fixedShare).toBeNaN();
    expect(key.averageMonth).toBeNaN();
  });
});

describe('periodCards (PT-19, Q9, Q14, Q15, Q17, Q22)', () => {
  const YEAR3 = { from: '2026-01', to: '2026-03' };
  const card = (cards: ReturnType<typeof periodCards>, title: string) => cards.find((item) => item.title === title)!;

  it('gives 4 cards with their targets; "Überschuss" has no target', () => {
    const cards = periodCards(figures([3000, 3000, 3000], [2000, 2500, 2800]), YEAR3, '2026-04', '2026-03-31');
    expect(cards.map((item) => [item.title, item.href])).toEqual([
      ['Einnahmen', '#bericht/einnahmen'],
      ['Ausgaben', '#bericht/ausgaben'],
      ['Überschuss', undefined],
      ['Ausgaben pro Monat', '#bericht/ausgaben'],
    ]);
  });

  it('shows a rate of 0 as "Sparquote 0 %" and a share without a sign (review R3)', () => {
    const cards = periodCards(figures([3000, 3000], [3000, 3000], [1860, 1860]), YEAR3, '2026-04', null);
    expect(card(cards, 'Überschuss').extra).toEqual({ label: 'Sparquote', value: `0${NBSP}%` });
    expect(card(cards, 'Ausgaben').extra).toEqual({ label: 'Fixkosten', value: `62${NBSP}%` });
  });

  it('shows a negative surplus with a sign and an arrow (C-26, review R5)', () => {
    const cards = periodCards(figures([1000, 1000], [1160, 1160]), YEAR3, '2026-04', null);
    const surplus = card(cards, 'Überschuss');
    expect(surplus.format!(surplus.value as number)).toBe(`${MINUS}320${NBSP}€`);
    expect(surplus.extra).toEqual({ label: 'Sparquote', value: `${MINUS}16${NBSP}%`, icon: '↓' });
  });

  it('names the last booked day for a period with the running month, and no subtitle that repeats the heading (C-31a, review R10)', () => {
    const running = periodCards(withRunningMonth(figures([3000, 3000, 500], [2000, 2000, 100])), YEAR3, '2026-03', '2026-03-07');
    expect(card(running, 'Einnahmen').subtitle).toBe('Gebucht bis 7. März 2026');
    expect(card(running, 'Überschuss').subtitle).toBe('Gebucht bis 7. März 2026');
    const past = periodCards(figures([3000, 3000, 3000], [2000, 2000, 2000]), YEAR3, '2026-04', '2026-04-02');
    expect(card(past, 'Einnahmen').subtitle).toBeUndefined();
    expect(card(past, 'Überschuss').subtitle).toBe('Einnahmen minus Ausgaben');
  });

  it('names the complete months of the average, or gives "k. A." without one (C-31a, C-30)', () => {
    const running = periodCards(withRunningMonth(figures([3000, 3000, 500], [2000, 2400, 100])), YEAR3, '2026-03', '2026-03-07');
    expect(card(running, 'Ausgaben pro Monat').subtitle).toBe('Durchschnitt Jänner–Februar 2026');
    expect(card(running, 'Ausgaben pro Monat').value).toBe(2200);
    const none = periodCards({ ...figures([500], [100]), completeMonths: [] }, { from: '2026-01', to: '2026-01' }, '2026-01', '2026-01-07');
    expect(card(none, 'Ausgaben pro Monat').subtitle).toBe('Noch kein Monat abgeschlossen');
    expect(card(none, 'Ausgaben pro Monat').value).toBeNaN();
  });

  it('shows the trends only with the complete months and names them (D-33, review R2)', () => {
    const cards = periodCards(withRunningMonth(figures([3000, 3100, 500], [2000, 2100, 100])), YEAR3, '2026-03', '2026-03-07');
    expect(card(cards, 'Einnahmen').trend).toEqual([3000, 3100]);
    expect(card(cards, 'Überschuss').trend).toEqual([1000, 1000]);
    expect(card(cards, 'Einnahmen').trendDescription).toBe('Einnahmen je abgeschlossenem Monat, Jänner–Februar 2026.');
    const one = periodCards(withRunningMonth(figures([3000, 500], [2000, 100])), YEAR3, '2026-02', '2026-02-07');
    expect(card(one, 'Einnahmen').trend).toBeUndefined();
  });
});

describe('texts of the row of the period', () => {
  it('names the period in the heading and the main message in the description (V4, D-33)', () => {
    expect(periodHeading({ from: '2026-01', to: '2026-12' })).toBe('Kennzahlen Jänner–Dezember 2026');
    expect(periodDescription(figures([3000], [3320]))).toBe(
      `Einnahmen 3.000${NBSP}€, Ausgaben 3.320${NBSP}€, Überschuss ${MINUS}320${NBSP}€.`,
    );
    expect(averageSubtitle(['2026-09', '2026-10', '2026-11'])).toBe('Durchschnitt September–November 2026');
  });

  it('knows whether a period holds the running month', () => {
    expect(holdsRunningMonth({ from: '2026-01', to: '2026-12' }, '2026-12')).toBe(true);
    expect(holdsRunningMonth({ from: '2026-01', to: '2026-06' }, '2026-12')).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------
// The row of the running month (ticket #280).

/** A small book: one income and two expense categories, with the given transactions. */
function smallBook(year: number, today: string, transactions: Array<[string, string, number]>): Book {
  return {
    account: 'Assets:Giro',
    year,
    today,
    openingBalance: 0,
    overdraftLimit: 0,
    categories: [
      { account: 'Income:Gehalt', label: 'Gehalt', kind: 'income', group: 'Einnahmen', budget: Array(12).fill(0) },
      { account: 'Expenses:Miete', label: 'Miete', kind: 'expense', group: 'Fixkosten', budget: Array(12).fill(0) },
      { account: 'Expenses:Essen', label: 'Essen', kind: 'expense', group: 'Variabel', budget: Array(12).fill(0) },
    ],
    transactions: transactions.map(([date, account, amount]) => ({ date, account, payee: 'Test', amount })),
    schedules: [],
    notes: [],
    entries: [],
    events: [],
    accounts: [],
  };
}

const NOVEMBER_DECEMBER: Array<[string, string, number]> = [
  ['2026-11-01', 'Expenses:Miete', 800],
  ['2026-11-05', 'Expenses:Essen', 200],
  ['2026-11-20', 'Expenses:Essen', 300],
  ['2026-11-01', 'Income:Gehalt', 3000],
  ['2026-12-01', 'Expenses:Miete', 800],
  ['2026-12-06', 'Expenses:Essen', 180],
  // After the last booked day: it does not count.
  ['2026-12-09', 'Expenses:Essen', 999],
];

function plan(changes: Partial<ActivePlan> = {}): ActivePlan {
  return {
    name: 'Testplan',
    goal_kind: 'save',
    goal_text: 'Sparen',
    approved: '2026-11-30',
    first_month: '2026-12',
    goal_month: '2027-06',
    reachable: true,
    currency: 'EUR',
    amounts: { 'Expenses:Miete': { '2026-12': 800 }, 'Expenses:Essen': { '2026-12': '400' } },
    commit: null,
    wanted_month: null,
    payment: null,
    ...changes,
  } as ActivePlan;
}

describe('showsMonthRow (V8)', () => {
  it('shows the row when the period holds the running month and is longer than it', () => {
    expect(showsMonthRow({ from: '2026-01', to: '2026-12' }, '2026-12')).toBe(true);
    expect(showsMonthRow({ from: '2026-11', to: '2026-12' }, '2026-12')).toBe(true);
    expect(showsMonthRow({ from: '2026-12', to: '2026-12' }, '2026-12')).toBe(false);
    expect(showsMonthRow({ from: '2026-01', to: '2026-06' }, '2026-12')).toBe(false);
  });

  it('names the running month in the heading (V10)', () => {
    expect(monthHeading('2026-12')).toBe('Kennzahlen im Dezember 2026');
  });
});

describe('monthToDate (Q7, C-31a)', () => {
  const book = () => [smallBook(2026, '2026-12-07', NOVEMBER_DECEMBER)];

  it('compares the expenses of the running month with the last month up to the same day', () => {
    const result = monthToDate(book(), '2026-12-07');
    expect(result.expenses).toBe(980);
    expect(result.lastMonth).toBe('2026-11');
    expect(result.lastDay).toBe(7);
    expect(result.lastMonthExpenses).toBe(1000);
    expect(result.change).toBeCloseTo(-2, 6);
    expect(sameDaysText(result.lastMonth, result.lastDay)).toBe('zum 1.–7. November');
  });

  it('counts the same expenses as the rows of the running month', () => {
    const books = [demoHousehold()];
    const day = books[0].today;
    const running = day.slice(0, 7);
    const figures = monthFigures(books, { from: running, to: running }, running);
    expect(monthToDate(books, day).expenses).toBeCloseTo(figures.expenses[0], 2);
  });

  it('compares the 31st with the last day of a shorter month', () => {
    const result = monthToDate([smallBook(2026, '2026-03-31', [['2026-02-27', 'Expenses:Essen', 50]])], '2026-03-31');
    expect(result.lastDay).toBe(28);
    expect(sameDaysText('2026-02', 1)).toBe('zum 1. Februar');
  });

  it('compares Jänner with December of the book of the last year', () => {
    const books = [
      smallBook(2026, '2026-12-31', [['2026-12-03', 'Expenses:Essen', 100]]),
      smallBook(2027, '2027-01-05', [['2027-01-02', 'Expenses:Essen', 150]]),
    ];
    const result = monthToDate(books, '2027-01-05');
    expect(result.lastMonth).toBe('2026-12');
    expect(result.change).toBeCloseTo(50, 6);
  });

  it('gives NaN for the change when the last month has no expenses (C-30)', () => {
    expect(monthToDate([smallBook(2026, '2026-01-07', [['2026-01-02', 'Expenses:Essen', 10]])], '2026-01-07').change).toBeNaN();
  });
});

describe('budgetDifference (Q16)', () => {
  const book = () => [smallBook(2026, '2026-12-07', NOVEMBER_DECEMBER)];

  it('expects the budget of each expense category, or its booked amount when that is higher', () => {
    expect(budgetDifference(book(), plan(), '2026-12')).toEqual({ difference: 0, over: false });
    const small = plan({ amounts: { 'Expenses:Miete': { '2026-12': 700 }, 'Expenses:Essen': { '2026-12': 400 } } });
    // Miete: 800 booked against 700; Essen: 400 expected against 400.
    expect(budgetDifference(book(), small, '2026-12')).toEqual({ difference: 100, over: true });
  });

  it('has no budget when the plan does not hold the running month', () => {
    expect(budgetDifference(book(), plan({ first_month: '2027-01', amounts: {} }), '2026-12')).toBeNull();
    expect(budgetDifference(book(), plan({ first_month: '2026-01', goal_month: '2026-06', amounts: {} }), '2026-12')).toBeNull();
  });

  it('tells why the month has no budget', () => {
    expect(noBudgetSubtitle(null, '2026-12')).toBe('Kein Plan aktiv');
    expect(noBudgetSubtitle(plan({ first_month: '2027-01', amounts: {} }), '2026-12')).toBe('Dein Plan gilt ab Jänner 2027');
    expect(noBudgetSubtitle(plan({ first_month: '2026-01', goal_month: '2026-06', amounts: {} }), '2026-12')).toBe(
      'Dein Plan galt bis Juni 2026',
    );
  });
});

describe('lastCompleteMonths and netWorth (Q5, Q7)', () => {
  it('gives the last 3 complete months of the years with a book', () => {
    expect(lastCompleteMonths([demoHousehold()], '2026-12')).toEqual(['2026-09', '2026-10', '2026-11']);
    expect(lastCompleteMonths([smallBook(2026, '2026-02-07', [['2026-01-15', 'Expenses:Essen', 10]])], '2026-02')).toEqual(['2026-01']);
    // A month before the first transaction does not count as a month with 0 €.
    expect(lastCompleteMonths([smallBook(2026, '2026-12-07', NOVEMBER_DECEMBER)], '2026-12')).toEqual(['2026-11']);
    expect(lastCompleteMonths([smallBook(2026, '2026-01-07', [])], '2026-01')).toEqual([]);
  });

  it('is the sum of the asset balances minus the debts', () => {
    const balances = demoBalances();
    const assets = balances.accounts.filter((item) => item.kind === 'asset').reduce((total, item) => total + Number(item.balance), 0);
    const debts = balances.accounts.filter((item) => item.kind === 'liability').reduce((total, item) => total - Number(item.balance), 0);
    expect(debts).toBeGreaterThan(0);
    expect(netWorth(balances)).toBeCloseTo(assets - debts, 2);
  });
});

describe('monthCards (Q9, Q16, Q17, ticket #280)', () => {
  const card = (cards: ReturnType<typeof monthCards>, title: string) => cards.find((item) => item.title === title)!;
  const data = (changes: Partial<Parameters<typeof monthCards>[0]> = {}) => ({
    books: [smallBook(2026, '2026-12-07', NOVEMBER_DECEMBER)],
    bookedUntil: '2026-12-07',
    plan: null,
    balances: demoBalances(),
    ...changes,
  });

  it('gives 4 cards with their targets; "Ausgaben pro Monat" has no target', () => {
    const cards = monthCards(data({ plan: plan() }));
    expect(cards.map((item) => [item.title, item.href])).toEqual([
      ['Ausgaben im Dezember', '#budget/uebersicht?von=2026-12&bis=2026-12'],
      ['Unterschied zum Budget', '#budget/uebersicht?von=2026-12&bis=2026-12'],
      ['Ausgaben pro Monat', undefined],
      ['Nettovermögen', '#konten/kontenplan'],
    ]);
  });

  it('shows the expenses of the running month with the neutral change to the same days (C-26a)', () => {
    const month = card(monthCards(data()), 'Ausgaben im Dezember');
    expect(month.subtitle).toBe('Gebucht bis 7. Dezember 2026');
    expect(month.value).toBe(980);
    expect(month.extra).toEqual({ value: `↓ ${MINUS}2${NBSP}% zum 1.–7. November` });
  });

  it('shows the difference to the budget with a badge "Im Budget" or "Über Budget" (Q6, HS-3)', () => {
    const inBudget = card(monthCards(data({ plan: plan() })), 'Unterschied zum Budget');
    expect(inBudget.subtitle).toBe('Erwartet bis Monatsende');
    expect(inBudget.format!(inBudget.value as number)).toBe(`±0${NBSP}€`);
    expect(inBudget.extra).toEqual({ value: 'Im Budget', status: 'good' });
    const over = card(
      monthCards(data({ plan: plan({ amounts: { 'Expenses:Miete': { '2026-12': 700 }, 'Expenses:Essen': { '2026-12': 400 } } }) })),
      'Unterschied zum Budget',
    );
    expect(over.format!(over.value as number)).toBe(`+100${NBSP}€`);
    expect(over.extra).toEqual({ value: 'Über Budget', status: 'warning', icon: WARNING_SIGN });
  });

  it('shows "Kein Budget" without an active plan and opens "Plan › Neuer Plan" (Q16)', () => {
    const budget = card(monthCards(data()), 'Unterschied zum Budget');
    expect(budget.value).toBe('Kein Budget');
    expect(budget.subtitle).toBe('Kein Plan aktiv');
    expect(budget.href).toBe('#plan/neu');
    expect(budget.extra).toBeUndefined();
  });

  it('shows "k. A." when the plan or the balances cannot load (C-30)', () => {
    const cards = monthCards(data({ plan: undefined, balances: undefined }));
    expect(card(cards, 'Unterschied zum Budget').value).toBeNaN();
    expect(card(cards, 'Unterschied zum Budget').href).toBeUndefined();
    expect(card(cards, 'Nettovermögen').value).toBeNaN();
  });

  it('averages the last 3 complete months and names them (C-22, C-31a)', () => {
    const cards = monthCards(data({ books: [demoHousehold()], bookedUntil: demoHousehold().today }));
    const average = card(cards, 'Ausgaben pro Monat');
    expect(average.subtitle).toBe('Durchschnitt September–November 2026');
    const figures = monthFigures([demoHousehold()], { from: '2026-09', to: '2026-11' }, '2026-12');
    expect(average.value).toBeCloseTo((figures.expenses[0] + figures.expenses[1] + figures.expenses[2]) / 3, 2);
    expect(average.trend).toEqual(figures.expenses);
  });

  it('gives "k. A." for the average without a complete month (C-30)', () => {
    const cards = monthCards(data({ books: [smallBook(2026, '2026-01-07', [])], bookedUntil: '2026-01-07' }));
    expect(card(cards, 'Ausgaben pro Monat').subtitle).toBe('Noch kein Monat abgeschlossen');
    expect(card(cards, 'Ausgaben pro Monat').value).toBeNaN();
    expect(card(cards, 'Ausgaben im Jänner').extra).toBeUndefined();
  });

  it('shows a negative net worth with an arrow (C-26)', () => {
    const balances = { as_of: '2026-12-07', currency: 'EUR', accounts: [
      { account: 'Assets:Giro', name: 'Giro', kind: 'asset' as const, balance: 1000 },
      { account: 'Liabilities:Kredit', name: 'Kredit', kind: 'liability' as const, balance: -4000.5 },
    ] };
    const worth = card(monthCards(data({ balances })), 'Nettovermögen');
    expect(worth.subtitle).toBe('Vermögen minus Schulden');
    expect(worth.format!(worth.value as number)).toBe(`${MINUS}3.001${NBSP}€`);
    expect(worth.extra).toEqual({ value: 'Mehr Schulden als Vermögen', icon: '↓' });
  });

  it('names each value in the description of the row (D-33)', () => {
    expect(monthDescription(monthCards(data({ plan: plan() })))).toBe(
      `Ausgaben im Dezember 980${NBSP}€, Unterschied zum Budget ±0${NBSP}€, Im Budget, Ausgaben pro Monat 1.300${NBSP}€, Nettovermögen ${formatMetricAmount(netWorth(demoBalances()))}.`,
    );
  });
});

// ---------------------------------------------------------------------------------------------
// The row "Ausblick" (ticket #281).

const debtRow = (account: string, balance: number, rate: number | null, minimum: number | null): DebtRow => ({
  account,
  name: account.split(':')[1],
  currency: 'EUR',
  balance: String(balance),
  interest_rate: rate === null ? null : String(rate),
  minimum_payment: minimum === null ? null : String(minimum),
  missing: [],
  text: { balance: '', interest_rate: '', minimum_payment: '' },
  problems: [],
  other_currencies: [],
});
const debtList = (...debts: DebtRow[]): DebtList => ({ as_of: '2026-12-07', debts, message: '' });
/** A usual month that pays `debt` to the debts and has the surplus `surplus`. */
const usualWithDebt = (debt: number, surplus = 0, months = ['2026-09', '2026-10', '2026-11']): UsualMonth => ({
  months,
  categories: debt > 0 ? [{ account: 'Liabilities:Kredit', name: 'Kredit', kind: 'debt', amount: String(debt), booked_months: 3 }] : [],
  not_each_month: [],
  income: String(2000 + surplus),
  expenses: String(2000),
});

describe('monthsToDebtFree (dev/debt-plan.md, "Simulation of the debts")', () => {
  it('pays a debt without interest in balance / payment months', () => {
    expect(monthsToDebtFree([{ account: 'Liabilities:A', balance: 1000, rate: 0, minimum: 100 }], 100)).toBe(10);
  });

  it('adds the interest of each month before the payment', () => {
    // 1.000 € at 12 % a year: 10 € interest in the first month, so 11 payments of 100 €.
    expect(monthsToDebtFree([{ account: 'Liabilities:A', balance: 1000, rate: 12, minimum: 100 }], 100)).toBe(11);
  });

  it('gives 0 without a debt and null when 600 months do not pay the debts', () => {
    expect(monthsToDebtFree([], 100)).toBe(0);
    expect(monthsToDebtFree([{ account: 'Liabilities:A', balance: 10000, rate: 12, minimum: 50 }], 50)).toBeNull();
  });

  it('agrees with the debt plan of the demo household for the same payment', () => {
    // The demo plan pays the sum of the minimum payments, 400 €, when the goal is far away.
    const proposal = demoProposal('Schuldenfrei', '2040-12');
    expect(Number(proposal.payment)).toBe(400);
    const last = proposal.debts!.map((debt) => debt.paid_off_month).sort().at(-1)!;
    const months = monthsOf({ from: DEMO_PLAN_START, to: last }).length;
    const debts = demoDebts().debts.map((debt) => ({
      account: debt.account,
      balance: Number(debt.balance),
      rate: Number(debt.interest_rate),
      minimum: Number(debt.minimum_payment),
    }));
    expect(monthsToDebtFree(debts, 400)).toBe(months);
    expect(months).toBe(28);
  });

  it('pays a larger payment to the highest rate first and needs fewer months', () => {
    const debts = demoDebts().debts.map((debt) => ({
      account: debt.account,
      balance: Number(debt.balance),
      rate: Number(debt.interest_rate),
      minimum: Number(debt.minimum_payment),
    }));
    expect(monthsToDebtFree(debts, 500)).toBe(22);
  });
});

describe('debtFree (Q20)', () => {
  it('pays the payment of the usual month to the debts plus its surplus, at least the minimum payments (glossary)', () => {
    const debts = debtList(debtRow('Liabilities:A', 1000, 0, 50));
    expect(debtFree(debts, usualWithDebt(100))).toMatchObject({ months: 10, payment: 100 });
    expect(debtFree(debts, usualWithDebt(100, 100))).toMatchObject({ months: 5, payment: 200 });
    expect(debtFree(debts, usualWithDebt(0))).toMatchObject({ months: 20, payment: 50 });
    // A surplus below 0 lowers the payment, but never below the minimum payments.
    expect(debtFree(debts, usualWithDebt(100, -80))).toMatchObject({ months: 20, payment: 50 });
  });

  it('gives "k. A." without a complete month (C-31a)', () => {
    const result = debtFree(debtList(debtRow('Liabilities:A', 1000, 0, 50)), usualWithDebt(100, 0, []));
    expect(result!.months).toBeNaN();
    expect(result!.reason).toBe('Noch kein Monat abgeschlossen');
  });

  it('gives null without a debt', () => {
    expect(debtFree(debtList(), usualWithDebt(100))).toBeNull();
  });

  it('gives NaN and the reason when a value is missing or no payment goes to the debts (C-30)', () => {
    expect(debtFree(debtList(debtRow('Liabilities:A', 1000, null, 50)), usualWithDebt(100))).toMatchObject({ reason: DEBT_VALUES_MISSING });
    expect(debtFree(debtList(debtRow('Liabilities:A', 1000, 0, 0)), usualWithDebt(0))).toMatchObject({ reason: NO_DEBT_PAYMENT });
    expect(debtFree(debtList(debtRow('Liabilities:A', 100000, 12, 10)), usualWithDebt(0))).toMatchObject({ reason: DEBT_TOO_LONG });
  });
});

describe('formatMonths (F-7)', () => {
  it('writes "1 Monat", "15 Monate" and "k. A."', () => {
    expect(formatMonths(1)).toBe(`1${NBSP}Monat`);
    expect(formatMonths(15)).toBe(`15${NBSP}Monate`);
    expect(formatMonths(Number.NaN)).toBe('k. A.');
  });
});

describe('planProgress (Q21)', () => {
  it('counts the share of the debts that the household paid since the start of a debt plan', () => {
    const debtPlan = plan({
      goal_kind: 'schulden',
      debts: [{ balance: '8000' } as never, { balance: '2000' } as never],
    });
    const progress = planProgress(debtPlan, '2026-12', debtList(debtRow('Liabilities:A', 7500, 4, 320)));
    expect(progress.percent).toBe(25);
    expect(progress.subtitle).toBe('Schulden getilgt, Ziel im Juni 2027');
  });

  it('counts the share of the months before the running month for each other plan', () => {
    const progress = planProgress(plan({ first_month: '2026-10', goal_month: '2027-01' }), '2026-12', undefined);
    expect(progress.percent).toBe(50);
    expect(progress.subtitle).toBe('Zeit vergangen, Ziel im Jänner 2027');
    expect(planProgress(plan(), '2026-11', undefined).percent).toBe(0);
  });
});

describe('outlookCards (Q20, Q21, ticket #281)', () => {
  const outlook = (changes: Partial<OutlookRowData> = {}) =>
    outlookCards({ books: books(), bookedUntil: '2026-12-07', plan: null, debts: demoDebts(), usual: demoUsualMonth(), ...changes });

  it('shows 4 cards in the order of Q20', () => {
    expect(outlook().map((card) => card.title)).toEqual([
      'Schuldenfrei in',
      'Ziel des aktiven Plans',
      'Erwarteter Überschuss bis Jahresende',
      'Tiefster Kontostand',
    ]);
  });

  it('shows the months until the demo household is free of debts, as the earliest month of a demo debt plan', () => {
    // The demo plan of a goal that is not reachable pays the minimum payments plus the whole
    // surplus of the usual month, as "Schuldenfrei in".
    const proposal = demoProposal('Schuldenfrei', DEMO_PLAN_START);
    const last = proposal.debts!.map((debt) => debt.paid_off_month).sort().at(-1)!;
    const months = monthsOf({ from: DEMO_PLAN_START, to: last }).length;
    const card = outlook()[0];
    expect(card.value).toBe(months);
    expect(card.format!(card.value as number)).toBe(formatMonths(months));
    const usual = demoUsualMonth();
    expect(card.subtitle).toBe(
      `${formatMetricAmount(Number(proposal.payment))} pro Monat, Durchschnitt ${formatMonth(usual.months[0]).split(' ')[0]}–${formatMonth(usual.months[2])}`,
    );
    expect(card.href).toBeUndefined();
    expect(outlook({ plan: plan() })[0].href).toBe('#plan/aktiv');
  });

  it('shows "Keine Schulden" without a debt', () => {
    expect(outlook({ debts: debtList() })[0].value).toBe(NO_DEBTS);
  });

  it('shows "Kein Plan" without an active plan and opens "Plan › Neuer Plan"', () => {
    const card = outlook()[1];
    expect(card.value).toBe(NO_PLAN);
    expect(card.href).toBe('#plan/neu');
    expect(card.progress).toBeUndefined();
  });

  it('shows the progress of an active plan as a progress bar and opens "Plan › Aktiver Plan"', () => {
    const card = outlook({ plan: plan({ first_month: '2026-10', goal_month: '2027-01' }) })[1];
    expect(card.value).toBe(50);
    expect(card.progress).toEqual({ max: 100 });
    expect(card.trend).toBeUndefined();
    expect(card.href).toBe('#plan/aktiv');
  });

  it('shows the expected surplus of the year with a sign and opens "Budget › Forecast" of the year', () => {
    const active = plan();
    const card = outlook({ plan: active })[2];
    expect(card.value).toBe(yearSurplus(books(), active, '2026-12'));
    expect(card.format).toBe(formatSignedMetricAmount);
    expect(card.subtitle).toBe('Gebucht und Forecast, Jänner–Dezember 2026');
    expect(card.href).toBe('#budget/forecast?von=2026-01&bis=2026-12');
  });

  it('counts the booked amounts of the year when the plan budgets nothing (V22 of ADR 0014)', () => {
    const rows = periodRows(books(), YEAR);
    const sum = (kind: 'income' | 'expense') => rows.filter((row) => row.kind === kind).reduce((total, row) => total + row.booked, 0);
    expect(yearSurplus(books(), plan({ amounts: {} }), '2026-12')).toBe(sum('income') - sum('expense'));
  });

  it('counts the budget of the running month when it is higher than the booked amount', () => {
    const higher = plan({ amounts: { 'Expenses:Lebensmittel': { '2026-12': 100000 } } });
    expect(yearSurplus(books(), higher, '2026-12')).toBeLessThan(yearSurplus(books(), plan({ amounts: {} }), '2026-12') - 90000);
  });

  it('shows "k. A." for the expected surplus without an active plan (C-30)', () => {
    const card = outlook()[2];
    expect(card.value).toBeNaN();
    expect(card.subtitle).toBe('Kein Plan aktiv');
    expect(card.href).toBeUndefined();
  });

  it('shows the lowest expected balance with its month and opens the forecast of the balance', () => {
    const card = outlook()[3];
    const low = lowestBalance(books())!;
    expect(card.value).toBe(low.value);
    expect(card.subtitle).toBe(`Erwartet im ${formatMonth(low.date)}, nächste 6${NBSP}Monate`);
    expect(card.href).toBe('#bericht/prognose/zahlungen/6');
  });

  it('shows an arrow for a negative balance (C-26)', () => {
    const poor = [{ ...demoHousehold(), openingBalance: -50000 }];
    const card = outlookCards({ books: poor, bookedUntil: '2026-12-07', plan: null, debts: demoDebts(), usual: demoUsualMonth() })[3];
    expect(card.extra).toEqual({ value: `Unter 0${NBSP}€`, icon: '↓' });
  });

  it('shows "k. A." for the values whose data cannot load (C-30)', () => {
    const cards = outlook({ plan: undefined, debts: undefined, usual: undefined });
    expect(Number.isNaN(cards[0].value)).toBe(true);
    expect(Number.isNaN(cards[1].value)).toBe(true);
    expect(Number.isNaN(cards[2].value)).toBe(true);
  });
});
