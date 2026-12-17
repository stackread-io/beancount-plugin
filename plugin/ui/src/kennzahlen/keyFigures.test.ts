// Tests of the model of the page "Berichte › Kennzahlen" (spec #135, ticket #278).
import { describe, expect, it } from 'vitest';
import { periodRows } from '../budget/model';
import { demoHousehold } from '../demo/haushalt';
import { incomeExpensesChart, monthFigures, noBookingsTitle, showsChart, type MonthFigures } from './keyFigures';

const books = () => [demoHousehold()];
const YEAR = { from: '2026-01', to: '2026-12' };

/** Figures with the given income and expenses of complete months. */
function figures(income: number[], expenses: number[]): MonthFigures {
  const months = income.map((_, index) => `2026-${String(index + 1).padStart(2, '0')}`);
  return { months, income, expenses, completeMonths: months, hasBookings: true };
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
