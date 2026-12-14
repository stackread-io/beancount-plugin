import { describe, expect, it } from 'vitest';
import { NBSP } from '../format';
import { cumulativeSpent, differenceChartConfig } from './differenceChart';
import { differences } from './differences';
import type { Book } from './types';

function book(amounts: Array<[day: number, amount: number]>, budget = 400): Book {
  return {
    year: 2026,
    today: '2026-04-10',
    openingBalance: 0,
    overdraftLimit: 0,
    categories: [
      {
        account: 'Expenses:Lebensmittel',
        label: 'Lebensmittel',
        kind: 'expense',
        group: 'Variabel',
        budget: Array.from({ length: 12 }, (_, index) => (index === 1 ? budget : 400)),
      },
    ],
    transactions: amounts.map(([day, amount]) => ({
      date: `2026-02-${String(day).padStart(2, '0')}`,
      account: 'Expenses:Lebensmittel',
      payee: 'Supermarkt Nord',
      amount,
    })),
    schedules: [],
    notes: [{ account: 'Expenses:Lebensmittel', month: 2, text: 'Besuch' }],
    entries: [],
    events: [],
    accounts: [],
  };
}

const february = (data: Book) => differences(data).find((item) => item.month === 2)!;
const plain = (text: string) => text.replaceAll(NBSP, ' ');

describe('differenceChartConfig', () => {
  it('sums the expenses up to each day of the month', () => {
    const data = book([
      [3, 100.5],
      [3, 50],
      [20, 300],
    ]);
    const points = cumulativeSpent(data, february(data));
    expect(points).toHaveLength(28);
    expect(points[0]).toEqual({ date: '2026-02-01', value: 0 });
    expect(points[2]).toEqual({ date: '2026-02-03', value: 150.5 });
    expect(points[18].value).toBe(150.5);
    expect(points[27]).toEqual({ date: '2026-02-28', value: 450.5 });
  });

  it('shows the sum, the budget, the band and the marker for a month over the budget (D-7, D-33, D-36)', () => {
    const data = book([
      [3, 150],
      [20, 300],
      [25, 362],
    ]);
    const config = differenceChartConfig(data, february(data));
    expect(config.title).toBe(
      'Ausgaben für Lebensmittel im Februar 2026 in €, Summe bis zum Tag: ausgegeben und Budget',
    );
    expect(plain(config.description)).toBe(
      'Die Summe der Ausgaben für Lebensmittel steigt im Februar 2026 auf 812 €. Sie liegt ab dem 20. Februar 2026 über dem Budget von 400 €.',
    );
    expect(config.unit).toBe('day');
    expect(config.series.map((item) => [item.label, item.type])).toEqual([
      ['Ausgegeben', 'line'],
      ['Budget', 'dashedLine'],
    ]);
    expect(config.series[1].data.every((point) => point.value === 400)).toBe(true);
    expect(config.bands).toEqual([{ side: 'above', threshold: 400, label: 'Über Budget' }]);
    expect(config.markers).toEqual([{ date: '2026-02-20', label: 'Budget überschritten am 20.02.2026' }]);
    expect(plain(config.explanation!)).toBe('Über Budget: schattierter Bereich über der Linie „Budget“ (400 €)');
    expect(config.valueDomain).toEqual({ min: 0, max: 900 });
  });

  it('has no band and no marker for a month under the budget', () => {
    const data = book([[3, 150]]);
    const config = differenceChartConfig(data, february(data));
    expect(plain(config.description)).toBe(
      'Die Summe der Ausgaben für Lebensmittel steigt im Februar 2026 auf 150 €. Sie bleibt 250 € unter dem Budget von 400 €.',
    );
    expect(config.bands).toEqual([]);
    expect(config.markers).toEqual([]);
    expect(config.explanation).toBeUndefined();
  });

  it('has no budget series and no split in the title for a month without a budget', () => {
    const data = book([[3, 150]], 0);
    const config = differenceChartConfig(data, february(data));
    expect(config.title).toBe('Ausgaben für Lebensmittel im Februar 2026 in €, Summe bis zum Tag');
    expect(plain(config.description)).toBe(
      'Die Summe der Ausgaben für Lebensmittel steigt im Februar 2026 auf 150 €. Der Monat hat kein Budget.',
    );
    expect(config.series.map((item) => item.label)).toEqual(['Ausgegeben']);
  });
});
