import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../demo/haushalt';
import { legendEntries, seriesParts } from '../chart/TimeChart';
import { categoryRows, hasBudget, monthTotals, type MonthTotal } from './model';
import { NBSP } from '../format';
import { monthChartConfig, valueDomainOf } from './monthChart';

/** The amounts of format.ts have a no-break space before "€" (F-7). */
const nb = (text: string): string => text.replace(/(\d) €/g, `$1${NBSP}€`);

/** 12 month sums with the budget 1.000 €: past up to `running - 1`, then the running month. */
function totals(spent: number[], running: number, budget = 1000): MonthTotal[] {
  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const state = month < running ? 'past' : month === running ? 'running' : 'future';
    const value = spent[index] ?? 0;
    const expected = state === 'running' ? Math.max(value, budget) : null;
    const counted = state === 'past' ? value : (expected ?? budget);
    return { month, state, budget, spent: value, expected, difference: counted - budget };
  });
}

describe('monthChartConfig', () => {
  it('gives the booked line, the expected running month and the budget step line (C-4, D-7, D-23, D-37)', () => {
    const config = monthChartConfig('expense', 2026, totals([900, 1412, 1100, 300], 4), true);
    expect(config.title).toBe('Ausgaben 2026 je Monat in €: ausgegeben, erwartet und Budget');
    expect(config.unit).toBe('month');
    expect(legendEntries(config.series)).toEqual(['Ausgegeben', 'Erwartet bis Monatsende', 'Budget']);
    const [booked, budget] = config.series;
    // C-4: no type, so TimeChart draws a line.
    expect(booked.type).toBeUndefined();
    expect(booked.projected).toEqual({ from: '2026-04', label: 'Erwartet bis Monatsende' });
    // D-37: the running month is the dashed segment from March to the expected amount.
    expect(seriesParts(booked).map((part) => [part.id, part.projected, part.points.map((point) => point.date)])).toEqual([
      ['booked', false, ['2026-01', '2026-02', '2026-03']],
      ['booked-projected', true, ['2026-04']],
      ['booked-joint', true, ['2026-03', '2026-04']],
    ]);
    // No point after the running month. The running month shows the expected amount.
    expect(booked.data).toEqual([
      { date: '2026-01', value: 900 },
      { date: '2026-02', value: 1412 },
      { date: '2026-03', value: 1100 },
      { date: '2026-04', value: 1000 },
    ]);
    // D-23: the budget is a dark neutral dashed step line.
    expect(budget).toMatchObject({ type: 'dashedLine', tone: 'neutral' });
    expect(budget.data).toHaveLength(12);
  });

  it('gives no type "bar" to a series (C-4)', () => {
    const configs = [
      monthChartConfig('expense', 2026, totals([900, 1412, 300], 3), true),
      monthChartConfig('income', 2026, totals([900, 1412, 300], 3), true),
      monthChartConfig('expense', 2026, totals([900, 1412, 300], 3, 0), false),
      monthChartConfig('expense', 2025, totals(Array<number>(12).fill(900), 13), true),
    ];
    expect(configs.flatMap((config) => config.series.map((item) => item.type ?? 'line'))).toEqual([
      'line',
      'dashedLine',
      'line',
      'dashedLine',
      'line',
      'line',
      'dashedLine',
    ]);
  });

  it('tells the months over the budget and the largest difference (D-33, F-4)', () => {
    const config = monthChartConfig('expense', 2026, totals([900, 1412, 1100, 300], 4), true);
    expect(config.description).toBe(
      nb('Ausgaben je Monat 2026 gegen das Budget. 2 von 3 Monaten liegen über dem Budget, am meisten der Februar mit +412 €.'),
    );
  });

  it('tells one month, no month and no complete month', () => {
    expect(monthChartConfig('expense', 2026, totals([900, 1412, 950], 4), true).description).toBe(
      nb('Ausgaben je Monat 2026 gegen das Budget. 1 von 3 Monaten liegt über dem Budget: der Februar mit +412 €.'),
    );
    expect(monthChartConfig('expense', 2026, totals([900, 800], 3), true).description).toBe(
      nb('Ausgaben je Monat 2026 gegen das Budget. Kein Monat von 2 liegt über dem Budget.'),
    );
    // One complete month: no count "1 von 1".
    expect(monthChartConfig('expense', 2026, totals([1120, 50], 2), true).description).toBe(
      nb('Ausgaben je Monat 2026 gegen das Budget. Der Jänner liegt über dem Budget: +120 €.'),
    );
    expect(monthChartConfig('income', 2026, totals([1000, 50], 2), true).description).toBe(
      'Einnahmen je Monat 2026 gegen das Budget. Der Jänner liegt nicht unter dem Budget.',
    );
    expect(monthChartConfig('expense', 2026, totals([50], 1), true).description).toBe(
      nb('Ausgaben je Monat 2026 gegen das Budget. Noch kein Monat ist abgeschlossen.'),
    );
  });

  it('tells the months of income under the budget', () => {
    const config = monthChartConfig('income', 2026, totals([1000, 700, 1200], 4), true);
    expect(config.title).toBe('Einnahmen 2026 je Monat in €: eingenommen, erwartet und Budget');
    expect(legendEntries(config.series)).toEqual(['Eingenommen', 'Erwartet bis Monatsende', 'Budget']);
    expect(config.description).toBe(
      nb('Einnahmen je Monat 2026 gegen das Budget. 1 von 3 Monaten liegt unter dem Budget: der Februar mit −300 €.'),
    );
  });

  it('shows only the booked amounts as one line without a budget (D-17)', () => {
    const config = monthChartConfig('expense', 2026, totals([900, 1412, 300], 3, 0), false);
    expect(config.title).toBe('Ausgaben 2026 je Monat in €');
    // One entry: TimeChart shows a legend only from 2 entries.
    expect(legendEntries(config.series)).toEqual(['Ausgegeben']);
    expect(config.series).toHaveLength(1);
    expect(config.series[0].type).toBeUndefined();
    expect(config.series[0].projected).toBeUndefined();
    expect(config.series[0].data[2]).toEqual({ date: '2026-03', value: 300 });
    expect(config.description).toBe(nb('Ausgaben je Monat 2026. Der größte Betrag ist 1.412 € im Februar.'));
  });

  it('has no projected part for a past year (D-7)', () => {
    const config = monthChartConfig('expense', 2025, totals(Array<number>(12).fill(900), 13), true);
    expect(legendEntries(config.series)).toEqual(['Ausgegeben', 'Budget']);
    expect(config.title).toBe('Ausgaben 2025 je Monat in €: ausgegeben und Budget');
    expect(config.series[0].data).toHaveLength(12);
    expect(config.series[0].projected).toBeUndefined();
    expect(seriesParts(config.series[0]).map((part) => part.id)).toEqual(['booked']);
  });

  it('gives a value axis from 0 to a round value above the largest amount', () => {
    expect(valueDomainOf([900, 5600])).toEqual({ min: 0, max: 6000 });
    expect(valueDomainOf([7110])).toEqual({ min: 0, max: 7500 });
    expect(valueDomainOf([1000])).toEqual({ min: 0, max: 1500 });
    expect(valueDomainOf([80])).toEqual({ min: 0, max: 85 });
    expect(valueDomainOf([])).toEqual({ min: 0, max: 100 });
    expect(monthChartConfig('expense', 2026, totals([900, 1412, 1100, 300], 4), true).valueDomain).toEqual({
      min: 0,
      max: 1500,
    });
  });

  it('gives a chart for the demo household', () => {
    const book = demoHousehold();
    const config = monthChartConfig('expense', book.year, monthTotals(categoryRows(book, 'expense')), hasBudget(book));
    expect(config.series[0].data).toHaveLength(12);
    expect(config.description).toMatch(/^Ausgaben je Monat 2026 gegen das Budget\. \d+ von 11 Monaten lieg/);
  });
});
