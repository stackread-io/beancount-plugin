import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../demo/haushalt';
import { NBSP } from '../format';
import { balanceChartConfig, balanceDomainOf, balanceWarning, overdraftBandLabel, VARIABLE_CAUSE } from './balanceChart';
import {
  dailyBalance,
  firstLowBelowZero,
  plannedOutflowsUntil,
  upcomingPayments,
  variableBudget,
  variableExpensesUntil,
  type Horizon,
} from './forecast';
import type { Book } from './types';

/** The demo household without the single payment of 2027: the balance stays above zero. */
function calmBook(): Book {
  const book = demoHousehold();
  return { ...book, schedules: book.schedules.filter((schedule) => schedule.year === undefined) };
}

const configOf = (book: Book, months: Horizon) => balanceChartConfig(book, months, dailyBalance(book, months));
const warningOf = (book: Book, months: Horizon) =>
  balanceWarning(dailyBalance(book, months), upcomingPayments(book, months), variableBudget(book, months));
const RECOMMENDATION = 'Verschiebe eine Zahlung oder bring Geld auf das Girokonto.';

describe('balanceChartConfig', () => {
  it('names measure, unit, period and split in the title; the period follows the horizon (D-7, F-10)', () => {
    const book = demoHousehold();
    expect(configOf(book, 3).title).toBe('Kontostand des Girokontos in € je Tag, Jänner 2026–März 2027: gebucht und erwartet');
    expect(configOf(book, 6).title).toBe('Kontostand des Girokontos in € je Tag, Jänner 2026–Juni 2027: gebucht und erwartet');
    expect(configOf(book, 12).title).toBe('Kontostand des Girokontos in € je Tag, Jänner 2026–Dezember 2027: gebucht und erwartet');
    expect(configOf({ ...book, today: '2026-03-10' }, 3).title).toBe(
      'Kontostand des Girokontos in € je Tag, Jänner–Juni 2026: gebucht und erwartet',
    );
  });

  it('shows one line: booked up to today, expected and dashed after it (D-24, D-37)', () => {
    const { series, unit } = configOf(demoHousehold(), 6);
    expect(unit).toBe('day');
    expect(series).toHaveLength(1);
    expect(series[0]).toMatchObject({ label: 'Gebucht', type: 'line', projected: { from: '2026-12-08', label: 'Erwartet' } });
    expect(series[0].data[0].date).toBe('2026-01-01');
    expect(series[0].data[series[0].data.length - 1].date).toBe('2027-06-30');
  });

  it('gives the band, the zero line, "Heute" and "Jahreswechsel" a text label (D-36, D-12a)', () => {
    const config = configOf(demoHousehold(), 6);
    expect(config.bands).toEqual([{ side: 'below', threshold: -1000, label: `Unter dem Überziehungsrahmen (−1.000${NBSP}€)` }]);
    expect(overdraftBandLabel(demoHousehold())).toBe(`Unter dem Überziehungsrahmen (−1.000${NBSP}€)`);
    expect(config.referenceLines).toEqual([
      { axis: 'value', value: 0, label: `0${NBSP}€` },
      { axis: 'time', date: '2026-12-07', label: 'Heute', labelAlign: 'end' },
      { axis: 'time', date: '2027-01-01', label: 'Jahreswechsel', labelAlign: 'start' },
    ]);
    expect(config.explanation).toBe(
      `Die Fläche zeigt den Bereich unter dem Überziehungsrahmen (−1.000${NBSP}€). „Heute“ trennt gebuchte und erwartete Werte.`,
    );
  });

  it('has no line "Jahreswechsel" when the horizon ends in the year of the book', () => {
    const labels = configOf({ ...demoHousehold(), today: '2026-03-10' }, 6).referenceLines?.map((line) => line.label);
    expect(labels).toEqual([`0${NBSP}€`, 'Heute']);
  });

  it('shows the area under the overdraft limit on the value axis', () => {
    const { valueDomain } = configOf(demoHousehold(), 6);
    expect(valueDomain!.min).toBeLessThan(-1000);
    expect(balanceDomainOf([969, 24300], -1000)).toEqual({ min: -5000, max: 25000 });
    expect(balanceDomainOf([0], 0)).toEqual({ min: -20, max: 20 });
  });

  it('tells the main message in the description (D-33)', () => {
    expect(configOf(demoHousehold(), 6).description).toBe(
      `Der Kontostand sinkt bis März 2027 auf −421${NBSP}€ und bleibt über dem Überziehungsrahmen.`,
    );
    const deep = { ...demoHousehold(), overdraftLimit: -100 };
    expect(configOf(deep, 6).description).toBe(
      `Der Kontostand sinkt bis März 2027 auf −421${NBSP}€ und liegt dann unter dem Überziehungsrahmen.`,
    );
    expect(configOf(calmBook(), 6).description).toBe(
      `Der Kontostand sinkt bis Juni 2027 nicht unter 0${NBSP}€. Der tiefste erwartete Stand ist 13.523${NBSP}€ im Dezember 2026.`,
    );
  });

  it('shows only the booked balance of the year for a book without a forecast', () => {
    const past = configOf({ ...demoHousehold(), today: '2027-02-01' }, 6);
    expect(past.title).toBe('Kontostand des Girokontos in € je Tag, Jänner–Dezember 2026: gebucht');
    expect(past.series[0].projected).toBeUndefined();
    expect(past.referenceLines).toEqual([{ axis: 'value', value: 0, label: `0${NBSP}€` }]);
    expect(past.explanation).toBe(`Die Fläche zeigt den Bereich unter dem Überziehungsrahmen (−1.000${NBSP}€).`);
    expect(past.description).toBe(
      `Gebuchter Kontostand des Girokontos im Jahr 2026. Der tiefste Stand ist 984${NBSP}€ im Jänner 2026.`,
    );
  });
});

describe('balanceChartConfig for a book before its year', () => {
  it('gives a description without a value when the book has no booked day', () => {
    const early = { ...demoHousehold(), today: '2025-12-31' };
    expect(configOf(early, 6).description).toBe('Das Buch hat noch keinen gebuchten Kontostand im Jahr 2026.');
  });
});

describe('balanceWarning (E-20a)', () => {
  it('tells the fact with its value and date, the largest payment before it and the recommendation', () => {
    expect(warningOf(demoHousehold(), 6)).toEqual({
      title: `Kontostand sinkt im März 2027 auf −421${NBSP}€`,
      body: `Die größte Zahlung davor ist „Küche“ am 15. März 2027 mit 16.200${NBSP}€. Verschiebe eine Zahlung oder bring Geld auf das Girokonto.`,
    });
  });

  it('writes the cause without a date of digits only and without cents (F-5, F-8)', () => {
    const { body } = warningOf(demoHousehold(), 6)!;
    expect(body).not.toMatch(/\d{1,2}\.\d{1,2}\.\d{4}/);
    expect(body).not.toMatch(/\d,\d\d/);
  });

  it('names the first time below zero when the balance falls in each month', () => {
    const book = demoHousehold();
    // Without income, the balance falls: the first time below zero has no end within the horizon.
    const falling: Book = { ...book, openingBalance: book.openingBalance - 15000, schedules: book.schedules.filter((schedule) => !schedule.account.startsWith('Income:') && schedule.year === undefined) };
    const first = warningOf(falling, 3)!;
    expect(first.title).toMatch(/^Kontostand sinkt im März 2027 auf −/);
    // A time below zero that ends: the title names its month, not the lower balance of März 2027.
    const dip: Book = { ...book, openingBalance: book.openingBalance - 14000 };
    expect(warningOf(dip, 6)!.title).toMatch(/^Kontostand sinkt im Dezember 2026 auf −/);
  });

  it('gives no warning when the expected balance stays at zero or above', () => {
    expect(warningOf(calmBook(), 12)).toBeNull();
    expect(warningOf({ ...demoHousehold(), today: '2027-02-01' }, 6)).toBeNull();
  });

  it('names the variable expenses as the cause when no payment is before the lowest balance', () => {
    const book = demoHousehold();
    const onlyVariable: Book = { ...book, openingBalance: book.openingBalance - 15500, schedules: [] };
    const warning = warningOf(onlyVariable, 3)!;
    expect(warning.title).toMatch(/^Kontostand sinkt im März 2027 auf −/);
    expect(warning.body).toBe(
      'Bis dahin senken die variablen Ausgaben laut Budget den Kontostand mehr als die kommenden Zahlungen. Verschiebe eine Zahlung oder bring Geld auf das Girokonto.',
    );
  });

  it('names the variable expenses and no payment when they are the larger sum (spec #119, Q2)', () => {
    const book = demoHousehold();
    // Only the telephone is planned: 62 € a month against more than 1.000 € of variable expenses.
    const schedules = book.schedules.filter((schedule) => schedule.account === 'Expenses:Wohnen:Telefon');
    const mostlyVariable: Book = { ...book, openingBalance: book.openingBalance - 15500, schedules };
    const days = dailyBalance(mostlyVariable, 3);
    const payments = upcomingPayments(mostlyVariable, 3);
    const variable = variableBudget(mostlyVariable, 3);
    const low = firstLowBelowZero(days)!;
    const from = days.find((day) => day.expected)!.date;
    expect(plannedOutflowsUntil(payments, low.date)).toBeGreaterThan(0);
    expect(variableExpensesUntil(variable, from, low.date)).toBeGreaterThan(plannedOutflowsUntil(payments, low.date));
    expect(balanceWarning(days, payments, variable)!.body).toBe(`${VARIABLE_CAUSE} ${RECOMMENDATION}`);
  });

  it('names the largest payment when the planned payments are the larger sum (spec #119, Q2)', () => {
    const book = demoHousehold();
    const days = dailyBalance(book, 6);
    const payments = upcomingPayments(book, 6);
    const variable = variableBudget(book, 6);
    const low = firstLowBelowZero(days)!;
    const from = days.find((day) => day.expected)!.date;
    expect(plannedOutflowsUntil(payments, low.date)).toBeGreaterThan(variableExpensesUntil(variable, from, low.date));
    expect(balanceWarning(days, payments, variable)!.body).toMatch(/^Die größte Zahlung davor ist „Küche“/);
  });
});
