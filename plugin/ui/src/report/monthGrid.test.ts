import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../demo/haushalt';
import { sumRows } from '../grid/MonthGrid';
import { categoryRows, monthTotals } from './model';
import { gridViewPath, gridViews, monthGridConfig, parseGridView } from './monthGrid';
import type { Book } from './types';

const book = demoHousehold();
const expenses = categoryRows(book, 'expense');
const income = categoryRows(book, 'income');

describe('views of the year grid (PG-3)', () => {
  it('has the views of the expenses and of the income, with the words of the glossary', () => {
    expect(gridViews('expense').map((view) => view.label)).toEqual(['Ausgegeben', 'Budget', 'Unterschied']);
    expect(gridViews('income').map((view) => view.label)).toEqual(['Eingenommen', 'Budget', 'Unterschied']);
  });

  it('reads the view from the part of the hash; the booked amount is the default', () => {
    expect(parseGridView('unterschied')).toBe('difference');
    expect(parseGridView('budget')).toBe('budget');
    expect(parseGridView('ausgegeben')).toBe('booked');
    expect(parseGridView('eingenommen')).toBe('booked');
    expect(parseGridView('xyz')).toBe('booked');
    expect(parseGridView(undefined)).toBe('booked');
  });

  it('gives the default view no part in the hash', () => {
    expect(gridViewPath('expense', 'booked')).toBeUndefined();
    expect(gridViewPath('expense', 'difference')).toBe('unterschied');
    expect(gridViewPath('income', 'budget')).toBe('budget');
  });
});

describe('monthGridConfig', () => {
  it('has the groups of the expenses in their order, each with a group row', () => {
    const config = monthGridConfig(book, 'expense', expenses, 'booked');
    expect(config.groups.map((group) => group.name)).toEqual(['Fixkosten', 'Variabel', 'Sparen und Kredit']);
    expect(config.groups.flatMap((group) => group.rows)).toHaveLength(expenses.length);
  });

  it('has one group without a group row for the income', () => {
    const config = monthGridConfig(book, 'income', income, 'booked');
    expect(config.groups).toHaveLength(1);
    expect(config.groups[0].name).toBeUndefined();
    expect(config.yearColumns[0].name).toBe('Eingenommen');
  });

  it('sorts the categories of a group by the amount of the year, the largest first (PG-9, C-7)', () => {
    const config = monthGridConfig(book, 'expense', expenses, 'budget');
    for (const group of config.groups) {
      const spent = group.rows.map((row) => row.years[0]);
      expect(spent).toEqual([...spent].sort((a, b) => b - a));
    }
    expect(config.groups[0].rows[0].name).toBe('Miete');
  });

  it('has the 4 year columns; only the difference has a sign (F-4)', () => {
    const config = monthGridConfig(book, 'expense', expenses, 'booked');
    expect(config.yearColumns.map((column) => [column.name, column.format])).toEqual([
      ['Ausgegeben', 'amount'],
      ['Budget', 'amount'],
      ['Erwartet bis Jahresende', 'amount'],
      ['Unterschied zum Budget', 'signed'],
    ]);
    const rent = expenses.find((row) => row.category.label === 'Miete')!;
    const gridRent = config.groups[0].rows.find((row) => row.name === 'Miete')!;
    expect(gridRent.years).toEqual([rent.spent, rent.budget, rent.expectedYearEnd, rent.difference]);
  });

  it('gives the same sums as the chart of the tab (F-5, V-11)', () => {
    const config = monthGridConfig(book, 'expense', expenses, 'booked');
    const sums = sumRows(config.groups.flatMap((group) => group.rows), 4);
    expect(sums.months).toEqual(monthTotals(expenses).map((total) => total.spent));
  });

  it('shows the booked amount, the budget or the signed difference of each month', () => {
    const food = expenses.find((row) => row.category.label === 'Lebensmittel')!;
    const cellsOf = (view: 'booked' | 'budget' | 'difference') =>
      monthGridConfig(book, 'expense', expenses, view)
        .groups.flatMap((group) => group.rows)
        .find((row) => row.name === 'Lebensmittel')!.months;
    expect(cellsOf('booked').map((cell) => cell.value)).toEqual(food.months.map((cell) => cell.spent));
    expect(cellsOf('budget').map((cell) => cell.value)).toEqual(food.months.map((cell) => cell.budget));
    expect(cellsOf('difference').map((cell) => cell.value)).toEqual(food.months.map((cell) => cell.difference));
    expect(monthGridConfig(book, 'expense', expenses, 'booked').monthFormat).toBe('amount');
    expect(monthGridConfig(book, 'expense', expenses, 'difference').monthFormat).toBe('signed');
  });

  it('marks a month over the budget only in the view of the booked amount of the expenses', () => {
    const cellOf = (view: 'booked' | 'budget' | 'difference', kind: 'expense' | 'income' = 'expense') =>
      monthGridConfig(book, kind, kind === 'expense' ? expenses : income, view)
        .groups.flatMap((group) => group.rows)
        .find((row) => row.name === (kind === 'expense' ? 'Lebensmittel' : 'Gehalt Vollzeit'))!.months;
    // Oktober: the family party of the demo household.
    expect(cellOf('booked')[9].overBudget).toBe(true);
    expect(cellOf('booked')[9].note).toBe('Familienfeier mit 20 Gästen');
    expect(cellOf('difference')[9].overBudget).toBeUndefined();
    expect(cellOf('difference')[9].note).toBe('Familienfeier mit 20 Gästen');
    expect(cellOf('budget')[9]).toEqual({ value: 620 });
    expect(cellOf('booked', 'income').some((cell) => cell.overBudget)).toBe(false);
    // Miete: the booked amount is the budget.
    const rent = monthGridConfig(book, 'expense', expenses, 'booked').groups[0].rows.find((row) => row.name === 'Miete')!;
    expect(rent.months.some((cell) => cell.overBudget)).toBe(false);
  });

  it('marks no month in a book without a budget', () => {
    const noBudget: Book = {
      ...book,
      categories: book.categories.map((category) => ({ ...category, budget: Array<number>(12).fill(0) })),
    };
    const rows = categoryRows(noBudget, 'expense');
    const cells = monthGridConfig(noBudget, 'expense', rows, 'booked').groups.flatMap((group) =>
      group.rows.flatMap((row) => row.months),
    );
    expect(cells.some((cell) => cell.overBudget)).toBe(false);
  });

  it('leaves a future month empty in the views of the booked amount and the difference', () => {
    const june: Book = { ...book, today: '2026-06-15' };
    const rows = categoryRows(june, 'expense');
    const rent = (view: 'booked' | 'budget' | 'difference') =>
      monthGridConfig(june, 'expense', rows, view).groups[0].rows.find((row) => row.name === 'Miete')!.months;
    expect(rent('booked')[5].value).toBe(1150);
    expect(rent('booked')[6].value).toBeNull();
    expect(rent('difference')[6].value).toBeNull();
    expect(rent('budget')[6].value).toBe(1150);
    const config = monthGridConfig(june, 'expense', rows, 'booked');
    expect(config.runningMonth).toBe(6);
    expect(config.texts.explanation).toBe('Juni 2026 ist der laufende Monat. Seine Spalte hat einen grauen Hintergrund.');
  });

  it('has no running month and no text line for a past year', () => {
    const past: Book = { ...book, today: '2027-02-01' };
    const config = monthGridConfig(past, 'expense', categoryRows(past, 'expense'), 'booked');
    expect(config.runningMonth).toBeNull();
    expect(config.texts.explanation).toBeUndefined();
  });

  it('takes the next month as the running month when the book is booked to the last day of a month (Q5)', () => {
    const november: Book = { ...book, today: '2026-11-30' };
    const config = monthGridConfig(november, 'expense', categoryRows(november, 'expense'), 'booked');
    expect(config.runningMonth).toBe(12);
    expect(config.texts.explanation).toBe('Dezember 2026 ist der laufende Monat. Seine Spalte hat einen grauen Hintergrund.');
  });

  it('has no running month and no text line when Dezember is booked to its last day', () => {
    const lastDay: Book = { ...book, today: '2026-12-31' };
    const config = monthGridConfig(lastDay, 'expense', categoryRows(lastDay, 'expense'), 'booked');
    expect(config.runningMonth).toBeNull();
    expect(config.texts.explanation).toBeUndefined();
  });

  it('has the 4 terms of the popover "Begriffe" for the expenses and the income (H-26)', () => {
    const terms = monthGridConfig(book, 'expense', expenses, 'booked').texts.terms!;
    expect(terms.label).toBe('Begriffe');
    expect(terms.items).toEqual([
      { term: 'Ausgegeben', definition: 'Die gebuchten Ausgaben bis heute.' },
      { term: 'Budget', definition: 'Der Betrag für das ganze Jahr.' },
      {
        term: 'Erwartet bis Jahresende',
        definition:
          'Ausgegeben in den vergangenen Monaten, im laufenden Monat der größere Betrag aus Ausgegeben und Budget, in den restlichen Monaten das Budget.',
      },
      { term: 'Unterschied zum Budget', definition: 'Erwartet bis Jahresende minus Budget.' },
    ]);
    const incomeTerms = monthGridConfig(book, 'income', income, 'booked').texts.terms!.items;
    expect(incomeTerms.map((item) => item.term)).toEqual(['Eingenommen', 'Budget', 'Erwartet bis Jahresende', 'Unterschied zum Budget']);
    expect(incomeTerms[0].definition).toBe('Die gebuchten Einnahmen bis heute.');
  });

  it('writes the title with the measure, the unit, the period and the view', () => {
    expect(monthGridConfig(book, 'income', income, 'difference').title).toBe(
      'Einnahmen 2026 je Kategorie und Monat in €: Unterschied',
    );
  });
});
