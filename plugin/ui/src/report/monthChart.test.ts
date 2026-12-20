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

  it('starts the value axis under zero only for a negative month, with 0 as a tick (C-4)', () => {
    // The Testbuch, 2026, Einnahmen minus Ausgaben: Jänner 825 €, Juli −122 €, November 6.315 €.
    expect(valueDomainOf([825, -122, 6315])).toEqual({ min: -500, max: 6500 });
    expect(valueDomainOf([825, -122])).toEqual({ min: -150, max: 850 });
    // Only negative amounts: one step above the zero line.
    expect(valueDomainOf([-122])).toEqual({ min: -150, max: 50 });
    // No negative month: the axis starts at 0, not at −0.
    expect(Object.is(valueDomainOf([900, 0]).min, 0)).toBe(true);
    // 0 is a multiple of the step of the axis (500 and 50), so the axis has a tick at 0.
    expect(Math.abs(valueDomainOf([825, -122, 6315]).min % 500)).toBe(0);
    expect(Math.abs(valueDomainOf([825, -122]).min % 50)).toBe(0);
  });

  it('shows a negative month under the zero line, without a budget (C-4, D-33)', () => {
    const config = monthChartConfig('expense', 2026, totals([1200, 900, 1100, -220, 800], 5, 0), false);
    expect(config.valueDomain).toEqual({ min: -500, max: 1500 });
    const april = config.series[0].data.find((point) => point.date === '2026-04')!;
    expect(april.value).toBe(-220);
    expect(april.value).toBeGreaterThan(config.valueDomain!.min);
    expect(config.description).toBe(nb('Ausgaben je Monat 2026. Der größte Betrag ist 1.200 € im Jänner.'));
  });

  it('ends the dashed segment at the expected amount after a negative month (D-37)', () => {
    // March −420 €, April is the running month with the expected amount 1.000 €.
    const config = monthChartConfig('expense', 2026, totals([900, 1412, -420, 300], 4), true);
    expect(config.valueDomain).toEqual({ min: -500, max: 1500 });
    const [booked] = config.series;
    const joint = seriesParts(booked).find((part) => part.id === 'booked-joint')!;
    expect(joint.points.map((point) => [point.date, point.y])).toEqual([
      ['2026-03', -420],
      ['2026-04', 1000],
    ]);
    for (const point of joint.points) {
      expect(point.y).toBeGreaterThanOrEqual(config.valueDomain!.min);
      expect(point.y).toBeLessThanOrEqual(config.valueDomain!.max);
    }
  });

  it('keeps the dashed segment in the plot for a negative running month (D-37)', () => {
    // With a budget of 1.000 €, the expected amount of the running month −220 € is 1.000 €.
    const config = monthChartConfig('expense', 2026, totals([900, 1412, 1100, -220], 4), true);
    const parts = seriesParts(config.series[0]);
    const projected = parts.find((part) => part.id === 'booked-projected')!;
    expect(projected.points.map((point) => [point.date, point.y])).toEqual([['2026-04', 1000]]);
    const joint = parts.find((part) => part.id === 'booked-joint')!;
    for (const point of joint.points) {
      expect(point.y).toBeGreaterThanOrEqual(config.valueDomain!.min);
      expect(point.y).toBeLessThanOrEqual(config.valueDomain!.max);
    }
    // With a budget of 0 €, the expected amount of a negative running month is 0 €.
    const noBudget = monthChartConfig('expense', 2026, totals([900, 1412, 1100, -220], 4, 0), true);
    const zero = seriesParts(noBudget.series[0]).find((part) => part.id === 'booked-projected')!;
    expect(zero.points.map((point) => [point.date, point.y])).toEqual([['2026-04', 0]]);
    expect(noBudget.valueDomain).toEqual({ min: 0, max: 1500 });
    // A past month under zero is not over the budget.
    const past = monthChartConfig('expense', 2026, totals([900, -220], 3), true);
    expect(past.valueDomain).toEqual({ min: -500, max: 1500 });
    expect(past.description).toBe(
      nb('Ausgaben je Monat 2026 gegen das Budget. Kein Monat von 2 liegt über dem Budget.'),
    );
  });

  it('gives a chart for the demo household', () => {
    const book = demoHousehold();
    const config = monthChartConfig('expense', book.year, monthTotals(categoryRows(book, 'expense')), hasBudget(book));
    expect(config.series[0].data).toHaveLength(12);
    expect(config.description).toMatch(/^Ausgaben je Monat 2026 gegen das Budget\. \d+ von 11 Monaten lieg/);
  });

  it('shows a month that is booked to its last day as a point of the solid line (Q5 of spec #119)', () => {
    const book = { ...demoHousehold(), today: '2026-11-30' };
    const config = monthChartConfig('expense', book.year, monthTotals(categoryRows(book, 'expense')), hasBudget(book));
    const [booked] = config.series;
    expect(booked.projected).toEqual({ from: '2026-12', label: 'Erwartet bis Monatsende' });
    const parts = seriesParts(booked);
    expect(parts[0].points.at(-1)!.date).toBe('2026-11');
    expect(parts.find((part) => part.id === 'booked-projected')!.points.map((point) => point.date)).toEqual(['2026-12']);
    expect(config.description).toMatch(/ von 11 Monaten lieg/);
  });

  it('has no dashed segment and no "erwartet" when Dezember is booked to its last day (D-7, D-37)', () => {
    const book = { ...demoHousehold(), today: '2026-12-31' };
    const config = monthChartConfig('expense', book.year, monthTotals(categoryRows(book, 'expense')), hasBudget(book));
    expect(config.title).toBe('Ausgaben 2026 je Monat in €: ausgegeben und Budget');
    const [booked] = config.series;
    expect(booked.projected).toBeUndefined();
    expect(seriesParts(booked).map((part) => part.id)).toEqual(['booked']);
    expect(booked.data).toHaveLength(12);
    expect(config.description).toMatch(/ von 12 Monaten lieg/);
  });
});
