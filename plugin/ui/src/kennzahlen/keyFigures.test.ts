// Tests of the model of the page "Berichte › Kennzahlen" (spec #135, tickets #278 and #279).
import { describe, expect, it } from 'vitest';
import { periodRows } from '../budget/model';
import { demoHousehold } from '../demo/haushalt';
import { MINUS, NBSP } from '../format';
import {
  averageSubtitle,
  holdsRunningMonth,
  incomeExpensesChart,
  monthFigures,
  noBookingsTitle,
  periodCards,
  periodDescription,
  periodHeading,
  periodKeyFigures,
  showsChart,
  type MonthFigures,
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

describe('periodCards (PT-17, Q9, Q14, Q15, Q17, Q22)', () => {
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
