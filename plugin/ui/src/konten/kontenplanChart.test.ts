import { describe, expect, it } from 'vitest';
import { periodText } from '../budget/overview';
import { formatDate } from '../format';
import type { BookAccount, Entry } from '../report/types';
import { accountTree, findNode } from './accountTree';
import { MAX_LINES, kontenplanChartConfig } from './kontenplanChart';

const account = (name: string, type: BookAccount['type'], balance: number | null, change: Partial<BookAccount> = {}): BookAccount => ({
  account: name,
  type,
  open: '2025-01-01',
  close: null,
  balance,
  units: [],
  ...change,
});

let id = 0;
const transaction = (date: string, postings: Array<[string, number]>): Entry => ({
  id: `t-${++id}`,
  date,
  type: 'transaction',
  flag: '*',
  payee: 'Test',
  text: '',
  postings: postings.map(([name, amount]) => ({ account: name, amount, currency: 'EUR' })),
});

const today = '2026-12-07';
const categories = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const accounts: BookAccount[] = [
  account('Assets:Bank:Giro', 'assets', 4100),
  account('Assets:Bank:Spar', 'assets', 900),
  account('Liabilities:Kreditkarte', 'liabilities', -300),
  account('Expenses:Leer', 'expenses', 0),
  ...categories.map((name) => account(`Expenses:Haushalt:${name}`, 'expenses', 0)),
];
const entries: Entry[] = [
  transaction('2026-02-01', [['Assets:Bank:Giro', -1150], ['Liabilities:Kreditkarte', 1150]]),
  transaction('2026-03-01', [['Assets:Bank:Giro', 3200], ['Assets:Bank:Spar', -3200]]),
  // Category "A" has the smallest sum, "G" the largest.
  ...categories.map((name, index) => transaction('2026-02-10', [[`Expenses:Haushalt:${name}`, (index + 1) * 10], ['Assets:Bank:Giro', -(index + 1) * 10]])),
];
const period = { from: '2026-01', to: '2026-03' } as const;
const tree = accountTree({ accounts, entries, today, period });
const node = (nodeId: string) => findNode(tree, nodeId)!;

describe('kontenplanChartConfig', () => {
  it('shows the rows of "Konten" without a selection, by the size of the last balance', () => {
    const chart = kontenplanChartConfig({ tree, entries, period, today })!;
    expect(chart.series.map((line) => line.label)).toEqual(['Bank', 'Kreditkarte']);
    expect(chart.title).toBe(`Saldo in € am Monatsende nach Konto, ${periodText(period)}`);
    expect(chart.unit).toBe('month');
    expect(chart.series[0].data.map((point) => point.date)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(chart.description).toMatch(/^Saldo am Monatsende, .*\. Saldo am Ende des Zeitraums: Bank .*, Kreditkarte .*\.$/);
    expect(chart.explanation).toBeUndefined();
  });

  it('shows the 5 largest categories below the selection, and says so in the title (D-7, D-26)', () => {
    const chart = kontenplanChartConfig({ tree, selected: node('Expenses:Haushalt'), entries, period, today })!;
    expect(chart.series).toHaveLength(MAX_LINES);
    expect(chart.series.map((line) => line.label)).toEqual(['G', 'F', 'E', 'D', 'C']);
    expect(chart.title).toBe(`Betrag in € je Monat nach Kategorie, ${periodText(period)}: die 5 größten Kategorien`);
    expect(chart.description).toContain('7 Kategorien haben Daten, das Diagramm zeigt die 5 größten.');
    expect(chart.series[0].data.map((point) => point.value)).toEqual([0, 70, 0]);
  });

  it('shows one line for a row without rows below it; its last value is the balance in the tree', () => {
    const giro = node('Assets:Bank:Giro');
    const chart = kontenplanChartConfig({ tree, selected: giro, entries, period, today })!;
    expect(chart.series).toHaveLength(1);
    expect(chart.title).toBe(`Saldo in € am Monatsende, Giro, ${periodText(period)}`);
    expect(chart.series[0].data.at(-1)!.value).toBe(giro.amount);
    expect(chart.series[0].data.map((point) => point.value)).toEqual([2330, 900, 4100]);
  });

  it('explains the point of the running month', () => {
    const year = { from: '2026-01', to: '2026-12' } as const;
    const chart = kontenplanChartConfig({ tree, selected: node('Assets:Bank:Giro'), entries, period: year, today })!;
    expect(chart.explanation).toBe(`Dezember 2026 zeigt den Saldo am ${formatDate(today)}.`);
  });

  it('shows no chart for a period of 1 month, or without data in the period', () => {
    expect(kontenplanChartConfig({ tree, entries, period: { from: '2026-03', to: '2026-03' }, today })).toBeNull();
    expect(kontenplanChartConfig({ tree, selected: node('Expenses:Leer'), entries, period, today })).toBeNull();
  });
});
