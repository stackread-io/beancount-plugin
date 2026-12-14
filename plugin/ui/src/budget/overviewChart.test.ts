import { describe, expect, it } from 'vitest';
import { NBSP } from '../format';
import type { CategoryGroup, CategoryKind } from '../report/types';
import { MAX_LINES, overviewChartConfig } from './overviewChart';
import type { PeriodRow } from './model';

const YEAR = { from: '2026-01', to: '2026-03' };

/** A row with the booked amount of each month of the period YEAR. */
function row(label: string, group: CategoryGroup, booked: number[], kind: CategoryKind = 'expense'): PeriodRow {
  const months = booked.map((value, index) => ({ month: `2026-0${index + 1}`, budget: 0, booked: value }));
  const sum = Math.round(booked.reduce((total, value) => total + value, 0));
  return {
    account: `${kind === 'income' ? 'Income' : 'Expenses'}:${label}`,
    label,
    group,
    kind,
    months,
    budget: 0,
    booked: sum,
    rest: 0,
    status: kind === 'income' ? null : 'none',
  };
}

const salary = row('Gehalt', 'Einnahmen', [2000, 2000, 2100], 'income');
const rent = row('Miete', 'Fixkosten', [900, 900, 900]);
const power = row('Strom', 'Fixkosten', [80.4, 80.4, 80.4]);
const food = row('Lebensmittel', 'Variabel', [400.5, 380.25, 120]);
const ROWS = [salary, rent, power, food];

describe('overviewChartConfig without a search (V7)', () => {
  const config = overviewChartConfig(ROWS, YEAR, false, '2026-03-31')!;

  it('has one line for each group in the order of the groups, with the sum of each month', () => {
    expect(config.unit).toBe('month');
    expect(config.series.map((line) => line.label)).toEqual(['Einnahmen', 'Fixkosten', 'Variabel']);
    expect(config.series.every((line) => line.type === 'line')).toBe(true);
    expect(config.series[1].data).toEqual([
      { date: '2026-01', value: 980.4 },
      { date: '2026-02', value: 980.4 },
      { date: '2026-03', value: 980.4 },
    ]);
  });

  it('gives each group the same hue in each period', () => {
    expect(config.series.map((line) => line.hue)).toEqual([0, 2, 4]);
    const withoutIncome = overviewChartConfig([rent, food], YEAR, false, null)!;
    expect(withoutIncome.series.map((line) => line.hue)).toEqual([2, 4]);
  });

  it('tells "Gebucht", the unit, the split and the period in the title (D-7, V-11)', () => {
    expect(config.title).toBe('Gebucht in € je Monat nach Gruppe, Jänner–März 2026');
  });

  it('tells the sum of each line in whole euros in the description (D-33, F-5)', () => {
    expect(config.description).toBe(
      `Gebucht je Monat, Jänner–März 2026. Summen im Zeitraum: Einnahmen 6.100${NBSP}€, Fixkosten 2.941${NBSP}€, Variabel 901${NBSP}€.`,
    );
  });

  it('has no budget line (V8)', () => {
    expect(config.series.some((line) => line.type === 'dashedLine')).toBe(false);
  });
});

describe('overviewChartConfig with a search or a filter (V7, V9)', () => {
  it('has one line for each category of the result', () => {
    const config = overviewChartConfig([rent, power], YEAR, true, null)!;
    expect(config.series.map((line) => line.label)).toEqual(['Miete', 'Strom']);
    expect(config.series.map((line) => line.id)).toEqual(['Expenses:Miete', 'Expenses:Strom']);
    expect(config.title).toBe('Ausgegeben in € je Monat nach Kategorie, Jänner–März 2026');
  });

  it('shows the 5 categories with the largest amounts of 7 and tells it in the title (BU-1, D-26)', () => {
    const rows = [10, 70, 30, 50, 20, 60, 40].map((value, index) =>
      row(`K${index + 1}`, 'Variabel', [value, value, value]),
    );
    const config = overviewChartConfig(rows, YEAR, true, null)!;
    expect(config.series).toHaveLength(MAX_LINES);
    expect(config.series.map((line) => line.label)).toEqual(['K2', 'K6', 'K4', 'K7', 'K3']);
    expect(config.title).toBe(
      'Ausgegeben in € je Monat nach Kategorie, Jänner–März 2026: die 5 größten Kategorien',
    );
    expect(config.description).toContain('Die Suche findet 7 Kategorien, das Diagramm zeigt die 5 größten.');
  });

  it('does not tell "die 5 größten" for 5 categories', () => {
    const rows = [10, 20, 30, 40, 50].map((value, index) => row(`K${index + 1}`, 'Variabel', [value, value, value]));
    expect(overviewChartConfig(rows, YEAR, true, null)!.title).not.toContain('größten');
  });

  it('tells "Eingenommen" when each line is income, and "Gebucht" for both directions (V-11)', () => {
    expect(overviewChartConfig([salary], YEAR, true, null)!.title).toMatch(/^Eingenommen in €/);
    expect(overviewChartConfig([salary, rent], YEAR, true, null)!.title).toMatch(/^Gebucht in €/);
  });
});

describe('overviewChartConfig: no chart (V9)', () => {
  it('gives no chart for a period of 1 month', () => {
    expect(overviewChartConfig(ROWS, { from: '2026-02', to: '2026-02' }, false, null)).toBeNull();
  });

  it('gives no chart without a row', () => {
    expect(overviewChartConfig([], YEAR, true, null)).toBeNull();
  });
});

describe('overviewChartConfig: the running month (V4)', () => {
  it('tells under the chart that the last month of the period is booked only up to a day', () => {
    const config = overviewChartConfig(ROWS, YEAR, false, '2026-03-07')!;
    expect(config.explanation).toBe('März 2026 ist erst bis 07.03.2026 gebucht.');
  });

  it('has no text when the month is booked to its last day, or when the period ends before it', () => {
    expect(overviewChartConfig(ROWS, YEAR, false, '2026-03-31')!.explanation).toBeUndefined();
    expect(overviewChartConfig(ROWS, YEAR, false, '2026-04-07')!.explanation).toBeUndefined();
    expect(overviewChartConfig(ROWS, YEAR, false, null)!.explanation).toBeUndefined();
  });
});
