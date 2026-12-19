import { describe, expect, it } from 'vitest';
import {
  addDays,
  balanceToday,
  dailyBalance,
  firstLowBelowZero,
  hasForecast,
  horizonEnd,
  largestPaymentBefore,
  lowestExpected,
  plannedOutflowsUntil,
  upcomingPayments,
  variableBudget,
  variableExpensesUntil,
} from './forecast';
import type { Book, Category, Schedule, Transaction } from './types';

const flat = (value: number): number[] => Array<number>(12).fill(value);

const salary: Category = { account: 'Income:Gehalt', label: 'Gehalt', kind: 'income', group: 'Einnahmen', budget: flat(3000) };
const rent: Category = { account: 'Expenses:Miete', label: 'Miete', kind: 'expense', group: 'Fixkosten', budget: flat(1000) };
const phone: Category = { account: 'Expenses:Telefon', label: 'Telefon', kind: 'expense', group: 'Fixkosten', budget: flat(50) };
const energy: Category = { account: 'Expenses:Energie', label: 'Energie', kind: 'expense', group: 'Fixkosten', budget: flat(100) };
const food: Category = { account: 'Expenses:Lebensmittel', label: 'Lebensmittel', kind: 'expense', group: 'Variabel', budget: flat(600) };

const monthly = (category: Category, payee: string, amount: number, day: number): Schedule => ({
  account: category.account,
  payee,
  amount,
  day,
  months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
});

const TRANSACTIONS: Transaction[] = [
  { date: '2026-11-28', account: salary.account, payee: 'Arbeitgeber', amount: 3000 },
  { date: '2026-12-02', account: food.account, payee: 'Supermarkt', amount: 100 },
  // 1 day and 4 % away from the schedule of the rent.
  { date: '2026-12-04', account: rent.account, payee: 'Hausverwaltung', amount: 1040 },
];

/** A book of 2026, booked up to 7. Dezember 2026. The booked balance is 2.000 + 3.000 − 100 − 1.040 = 3.860. */
function book(change: Partial<Book> = {}): Book {
  return {
    year: 2026,
    today: '2026-12-07',
    openingBalance: 2000,
    overdraftLimit: -1000,
    categories: [salary, rent, phone, energy, food],
    transactions: TRANSACTIONS,
    schedules: [
      monthly(salary, 'Arbeitgeber', 3000, 28),
      monthly(rent, 'Hausverwaltung', 1000, 3),
      monthly(phone, 'Mobilfunk', 50, 5),
      monthly(energy, 'Stadtwerke', 100, 14),
    ],
    notes: [],
    entries: [],
    events: [],
    accounts: [],
    ...change,
  };
}

const statusOf = (changed: Book, date: string) => upcomingPayments(changed, 3).find((payment) => payment.date === date)?.status;

describe('horizon', () => {
  it('ends on the last day of the month 3, 6 or 12 months after the running month', () => {
    expect(horizonEnd(book(), 3)).toBe('2027-03-31');
    expect(horizonEnd(book(), 6)).toBe('2027-06-30');
    expect(horizonEnd(book(), 12)).toBe('2027-12-31');
    expect(horizonEnd(book({ today: '2026-03-10' }), 3)).toBe('2026-06-30');
    expect(horizonEnd(book({ today: '2026-11-30' }), 3)).toBe('2027-02-28');
  });

  it('has no forecast when today is not in the year of the book', () => {
    const past = book({ today: '2027-01-15' });
    expect(hasForecast(book())).toBe(true);
    expect(hasForecast(past)).toBe(false);
    expect(upcomingPayments(past, 6)).toEqual([]);
    expect(variableBudget(past, 6)).toEqual([]);
  });

  it('adds days across a month and a year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('balanceToday', () => {
  it('adds income to the opening balance and takes each other category from it', () => {
    expect(balanceToday(book())).toBe(3860);
  });

  it('counts only the transactions of the year up to today, and only those with a category', () => {
    const more: Transaction[] = [
      ...TRANSACTIONS,
      { date: '2026-12-08', account: food.account, payee: 'Supermarkt', amount: 30 },
      { date: '2025-12-30', account: food.account, payee: 'Supermarkt', amount: 30 },
      { date: '2026-12-01', account: 'Expenses:Unbekannt', payee: 'Geschäft', amount: 30 },
    ];
    expect(balanceToday(book({ transactions: more }))).toBe(3860);
  });
});

describe('upcomingPayments: status', () => {
  const payments = upcomingPayments(book(), 3);

  it('lists the payments from the first day of the running month to the end of the horizon, the soonest first (PG-9)', () => {
    // 4 payments in each of the 4 months Dezember 2026 to März 2027.
    expect(payments).toHaveLength(16);
    expect(payments[0].date).toBe('2026-12-03');
    expect(payments[15].date).toBe('2027-03-28');
    expect(payments.map((payment) => payment.date)).toEqual(payments.map((payment) => payment.date).sort());
    expect(new Set(payments.map((payment) => payment.id)).size).toBe(16);
  });

  it('gives "paid" with the booked amount when a transaction is at most 2 days and 7,5 % away', () => {
    expect(payments[0]).toMatchObject({
      date: '2026-12-03',
      payee: 'Hausverwaltung',
      category: 'Miete',
      amount: -1040,
      status: 'paid',
      balanceAfter: null,
    });
    const at = (date: string, amount: number) =>
      statusOf(book({ transactions: [{ date, account: rent.account, payee: 'Hausverwaltung', amount }] }), '2026-12-03');
    expect(at('2026-12-01', 1075)).toBe('paid');
    expect(at('2026-12-05', 925)).toBe('paid');
    // 3 days away, 8 % away, or another category.
    expect(at('2026-11-30', 1000)).toBe('overdue');
    expect(at('2026-12-03', 1080)).toBe('overdue');
    expect(statusOf(book({ transactions: [{ date: '2026-12-03', account: food.account, payee: 'Hausverwaltung', amount: 1000 }] }), '2026-12-03')).toBe('overdue');
  });

  it('gives "paid" for a payment after today when its transaction is already booked', () => {
    const early = book({ transactions: [{ date: '2026-12-07', account: energy.account, payee: 'Stadtwerke', amount: 100 }], schedules: [monthly(energy, 'Stadtwerke', 100, 9)] });
    expect(statusOf(early, '2026-12-09')).toBe('paid');
  });

  it('gives "overdue" when the date is past and no transaction matches', () => {
    expect(payments[1]).toMatchObject({ date: '2026-12-05', category: 'Telefon', amount: -50, status: 'overdue' });
  });

  it('gives "due" from today to 7 days after today, and "planned" after it', () => {
    const on = (day: number) => statusOf(book({ schedules: [monthly(energy, 'Stadtwerke', 100, day)] }), `2026-12-${String(day).padStart(2, '0')}`);
    expect(on(7)).toBe('due');
    expect(on(14)).toBe('due');
    expect(on(15)).toBe('planned');
    expect(payments.find((payment) => payment.date === '2026-12-28')).toMatchObject({ amount: 3000, status: 'planned' });
  });

  it('matches one transaction to one payment only: the soonest payment gets it', () => {
    const twice = book({
      transactions: [{ date: '2026-12-04', account: rent.account, payee: 'Hausverwaltung', amount: 1000 }],
      schedules: [monthly(rent, 'Hausverwaltung', 1000, 3), monthly(rent, 'Garage', 1000, 4)],
    });
    const december = upcomingPayments(twice, 3).filter((payment) => payment.date < '2027-01-01');
    expect(december.map((payment) => payment.status)).toEqual(['paid', 'overdue']);
  });

  it('uses day 31 as the last day of a shorter month, and a single payment only in its year', () => {
    const single: Schedule = { account: energy.account, payee: 'Stadtwerke', amount: 100, day: 31, months: [2], year: 2027 };
    expect(upcomingPayments(book({ schedules: [single] }), 3).map((payment) => payment.date)).toEqual(['2027-02-28']);
    expect(upcomingPayments(book({ schedules: [{ ...single, year: 2028 }] }), 12)).toEqual([]);
  });
});

describe('upcomingPayments: running balance', () => {
  const payments = upcomingPayments(book(), 3);
  const after = (date: string) => payments.find((payment) => payment.date === date)?.balanceAfter;

  it('starts at the booked balance and adds each payment that is not paid', () => {
    // 3.860 − 50 (overdue).
    expect(after('2026-12-05')).toBe(3810);
  });

  it('takes the variable expenses of the days up to the payment', () => {
    // Variable: (600 − 100) / 24 remaining days of Dezember. 7 days up to 14.12.: 145,83.
    expect(after('2026-12-14')).toBe(3564.17);
    // 21 days up to 28.12.: 437,50. 3.860 − 50 − 100 − 437,50 + 3.000.
    expect(after('2026-12-28')).toBe(6272.5);
  });

  it('goes on across the year change', () => {
    // 3.860 − 50 − 100 + 3.000 − 500 (Dezember) − 3 × 600 / 31 (Jänner) − 1.000.
    expect(after('2027-01-03')).toBe(5151.94);
  });

  it('gives the value of the daily balance after the last payment of a day', () => {
    const days = new Map(dailyBalance(book(), 3).map((day) => [day.date, day.value]));
    for (const payment of payments.filter((item) => item.date > '2026-12-07')) {
      expect(payment.balanceAfter).toBeCloseTo(days.get(payment.date)!, 2);
    }
  });
});

describe('variableBudget', () => {
  it('gives the budget of the expense categories without a schedule for each month of the horizon', () => {
    expect(variableBudget(book(), 3)).toEqual([
      { month: '2026-12', budget: 600, spent: 100, inForecast: 500 },
      { month: '2027-01', budget: 600, spent: 0, inForecast: 600 },
      { month: '2027-02', budget: 600, spent: 0, inForecast: 600 },
      { month: '2027-03', budget: 600, spent: 0, inForecast: 600 },
    ]);
    expect(variableBudget(book(), 12)).toHaveLength(13);
  });

  it('puts 0 into the forecast when more than the budget is spent', () => {
    const over = book({ transactions: [{ date: '2026-12-02', account: food.account, payee: 'Supermarkt', amount: 720.5 }] });
    expect(variableBudget(over, 3)[0]).toEqual({ month: '2026-12', budget: 600, spent: 720.5, inForecast: 0 });
  });

  it('puts 0 into the forecast on the last day of the running month: no day remains', () => {
    const lastDay = book({ today: '2026-12-31' });
    expect(variableBudget(lastDay, 3)[0]).toEqual({ month: '2026-12', budget: 600, spent: 100, inForecast: 0 });
    expect(variableBudget(lastDay, 3)[1]).toMatchObject({ month: '2027-01', inForecast: 600 });
    // The daily balance agrees: the first expected day takes only the share of Jänner.
    const days = dailyBalance(lastDay, 3);
    const today = days.find((day) => day.date === '2026-12-31')!.value;
    // 01.01.2027 takes the 3 overdue payments of Dezember (+3.000, −50, −100) and 600 / 31 of the
    // variable budget of Jänner, not the rest of Dezember.
    expect(days.find((day) => day.date === '2027-01-01')!.value).toBeCloseTo(today + 3000 - 50 - 100 - 600 / 31, 2);
  });

  it('uses the budget of each month, also in the next year', () => {
    const seasonal = { ...food, budget: flat(600).map((value, index) => (index === 0 ? 900 : value)) };
    expect(variableBudget(book({ categories: [salary, rent, phone, energy, seasonal] }), 3)[1]).toMatchObject({ month: '2027-01', budget: 900 });
  });
});

describe('dailyBalance', () => {
  const days = dailyBalance(book(), 3);
  const valueOn = (date: string) => days.find((day) => day.date === date)?.value;

  it('gives one value for each day from 1. Jänner to the end of the horizon', () => {
    // 365 days of 2026 and 90 days of Jänner to März 2027.
    expect(days).toHaveLength(455);
    expect(days[0]).toEqual({ date: '2026-01-01', value: 2000, expected: false });
    expect(days[454].date).toBe('2027-03-31');
  });

  it('is booked up to today and expected after today', () => {
    expect(days.filter((day) => !day.expected)).toHaveLength(341);
    expect(days[340]).toEqual({ date: '2026-12-07', value: 3860, expected: false });
    expect(days[341]).toMatchObject({ date: '2026-12-08', expected: true });
    expect(valueOn('2026-11-27')).toBe(2000);
    expect(valueOn('2026-11-28')).toBe(5000);
  });

  it('counts an overdue payment on the day after today, and the variable expenses on each day', () => {
    // 3.860 − 50 − 500 / 24.
    expect(valueOn('2026-12-08')).toBe(3789.17);
    expect(valueOn('2026-12-31')).toBe(6210);
  });

  it('goes on across the year change with the schedules and the budget of the book', () => {
    // 6.210 − 600 / 31.
    expect(valueOn('2027-01-01')).toBe(6190.65);
    // Each month of 2027: 3.000 − 1.000 − 50 − 100 − 600 = 1.250.
    expect(valueOn('2027-01-31')).toBe(7460);
    expect(valueOn('2027-03-31')).toBe(9960);
  });

  it.each([
    ['2026-11-30', '2026-12-01'],
    ['2026-12-31', '2027-01-01'],
    ['2026-12-07', '2026-12-08'],
  ])('starts the forecast on the day after today %s (Q5 of spec #119)', (today, tomorrow) => {
    const balance = dailyBalance(book({ today }), 3);
    const first = balance.find((day) => day.expected)!;
    expect(first.date).toBe(tomorrow);
    expect(balance[balance.indexOf(first) - 1]).toMatchObject({ date: today, expected: false });
  });

  it('gives only the booked balance of the year for a book without a forecast', () => {
    const past = dailyBalance(book({ today: '2027-01-15' }), 6);
    expect(past).toHaveLength(365);
    expect(past.every((day) => !day.expected)).toBe(true);
    expect(past[364]).toMatchObject({ date: '2026-12-31', value: 3860 });
  });
});

describe('lowestExpected and largestPaymentBefore', () => {
  const single: Schedule = { account: energy.account, payee: 'Stadtwerke', amount: 9000, day: 15, months: [3], year: 2027 };
  const low = book({ schedules: [...book().schedules, single] });

  it('gives the first day with the lowest expected balance', () => {
    expect(lowestExpected(dailyBalance(book(), 3))).toMatchObject({ date: '2026-12-27' });
    // 27.03.2027, before the salary. End of Februar: 8.710. März: − 1.000 − 50 − 100 − 9.000 − 27 × 600 / 31.
    expect(lowestExpected(dailyBalance(low, 3))).toEqual({ date: '2027-03-27', value: -1962.58, expected: true });
    expect(lowestExpected(dailyBalance(book({ today: '2027-01-15' }), 3))).toBeNull();
  });

  it('gives the lowest day of the first time below zero, not a later and lower day', () => {
    const day = (date: string, value: number, expected = true) => ({ date, value, expected });
    const days = [
      day('2026-12-07', -50, false),
      day('2026-12-08', 20),
      day('2026-12-09', -100),
      day('2026-12-10', -300),
      day('2026-12-11', -0.4),
      day('2026-12-12', -900),
    ];
    // −0,40 € shows as "0 €": the first time below zero ends there.
    expect(firstLowBelowZero(days)).toEqual(day('2026-12-10', -300));
    expect(lowestExpected(days)).toEqual(day('2026-12-12', -900));
    expect(firstLowBelowZero(dailyBalance(low, 3))).toMatchObject({ date: '2027-03-27', value: -1962.58 });
    expect(firstLowBelowZero(dailyBalance(book(), 3))).toBeNull();
  });

  it('gives the largest payment that takes money from the account up to a date', () => {
    const payments = upcomingPayments(low, 3);
    expect(largestPaymentBefore(payments, '2027-03-27')).toMatchObject({ date: '2027-03-15', category: 'Energie', amount: -9000 });
    // Up to 20.12.2026: the paid rent does not count; the largest is the energy.
    expect(largestPaymentBefore(payments, '2026-12-20')).toMatchObject({ date: '2026-12-14', amount: -100 });
    expect(largestPaymentBefore(payments, '2026-12-01')).toBeNull();
  });
});

describe('plannedOutflowsUntil and variableExpensesUntil (spec #119, Q2)', () => {
  it('sums the payments that take money from the account up to a date, without the paid ones', () => {
    const payments = upcomingPayments(book(), 3);
    // Up to 31.12.2026: 50 (overdue telephone) + 100 (energy). The rent is paid, the salary is income.
    expect(plannedOutflowsUntil(payments, '2026-12-31')).toBe(150);
    // Up to 3.1.2027: + 1.000 (rent).
    expect(plannedOutflowsUntil(payments, '2027-01-03')).toBe(1150);
    expect(plannedOutflowsUntil(payments, '2026-12-01')).toBe(0);
  });

  it('sums the variable expenses of the days from the first expected day up to a date', () => {
    const variable = variableBudget(book(), 3);
    // (600 − 100) / 24 remaining days of Dezember, 12 days from 8.12. to 19.12.
    expect(variableExpensesUntil(variable, '2026-12-08', '2026-12-19')).toBe(250);
    // 500 (Dezember) + 15 × 600 / 31 (Jänner).
    expect(variableExpensesUntil(variable, '2026-12-08', '2027-01-15')).toBe(790.32);
    expect(variableExpensesUntil(variable, '2026-12-08', '2026-12-07')).toBe(0);
  });

  it('gives the same variable expenses as the daily balance', () => {
    const only = book({ schedules: [] });
    const days = dailyBalance(only, 3);
    const lastDay = days[days.length - 1];
    const drop = balanceToday(only) - lastDay.value;
    expect(variableExpensesUntil(variableBudget(only, 3), '2026-12-08', lastDay.date)).toBeCloseTo(drop, 2);
  });
});
