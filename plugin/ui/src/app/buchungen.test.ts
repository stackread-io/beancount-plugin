import { describe, expect, it } from 'vitest';
import { posting, transaction, transactionList } from '../test/fakeSource';
import { buchungenConfig, MANY_CATEGORIES, NO_PAYEE, transactionRows, TRANSFER } from './buchungen';

const row = (changes: Parameters<typeof transaction>[0], currency = 'EUR') =>
  transactionRows(transactionList([transaction(changes)], currency))[0];

describe('transactionRows (spec #71, Q8)', () => {
  it('shows an outflow as a negative amount with the label of its category (F-3, F-12)', () => {
    const outflow = row({
      payee: 'Hausverwaltung',
      narration: 'Miete Dezember',
      tags: ['dauerauftrag'],
      postings: [posting('Expenses:Wohnen:Miete', 890), posting('Assets:Bank:Giro', -890)],
    });
    expect(outflow).toMatchObject({
      payee: 'Hausverwaltung',
      memo: 'Miete Dezember',
      tags: ['dauerauftrag'],
      category: 'Miete',
      account: 'Expenses:Wohnen:Miete',
      amount: -890,
      status: 'gebucht',
      currency: 'EUR',
    });
  });

  it('shows an income as a positive amount', () => {
    const income = row({
      payee: 'Arbeitgeber GmbH',
      postings: [posting('Assets:Bank:Giro', 2840), posting('Income:Gehalt', -2840)],
    });
    expect(income).toMatchObject({ category: 'Gehalt', account: 'Income:Gehalt', amount: 2840 });
  });

  it('shows "Mehrere Kategorien" for a transaction with 3 postings, without a tooltip', () => {
    const split = row({
      postings: [
        posting('Expenses:Gesundheit', 12.4),
        posting('Expenses:Lebensmittel', 7.3),
        posting('Assets:Bank:Giro', -19.7),
      ],
    });
    expect(split).toMatchObject({ category: MANY_CATEGORIES, account: '', amount: -19.7 });
  });

  it('shows one category for 2 postings on the same category account', () => {
    const twice = row({
      postings: [
        posting('Expenses:Lebensmittel', 0.1),
        posting('Expenses:Lebensmittel', 0.2),
        posting('Assets:Bank:Giro', -0.3),
      ],
    });
    expect(twice).toMatchObject({ category: 'Lebensmittel', amount: -0.3 });
  });

  it('adds the postings of a payment from 2 own accounts', () => {
    const twoAccounts = row({
      postings: [
        posting('Expenses:Auto', 100),
        posting('Assets:Bank:Giro', -60),
        posting('Liabilities:Kreditkarte', -40),
      ],
    });
    expect(twoAccounts).toMatchObject({ category: 'Auto', amount: -100 });
  });

  it('shows a transfer with the category "Umbuchung" and the absolute amount of its first posting', () => {
    const toSavings = row({
      postings: [posting('Assets:Bank:Giro', -200), posting('Assets:Bank:Sparkonto', 200)],
    });
    expect(toSavings).toMatchObject({ category: TRANSFER, account: '', amount: 200 });
    const cardPayment = row({
      postings: [posting('Liabilities:Kreditkarte', 350), posting('Assets:Bank:Giro', -350)],
    });
    expect(cardPayment).toMatchObject({ category: TRANSFER, amount: 350 });
  });

  it('shows the status "Offen" for the flag of an open transaction and "Gebucht" for each other flag', () => {
    expect(row({ flag: '!' }).status).toBe('offen');
    expect(row({ flag: '*' }).status).toBe('gebucht');
    expect(row({ flag: 'P' }).status).toBe('gebucht');
    expect(Object.keys(buchungenConfig.status!.values)).toEqual(['offen', 'gebucht']);
  });

  it('gives no amount for a transaction with postings only in a foreign currency (F-6)', () => {
    const foreign = row({
      postings: [posting('Expenses:Freizeit:Reisen', 180, 'USD'), posting('Assets:Bank:Reisekonto', -180, 'USD')],
    });
    expect(foreign.amount).toBeNull();
    expect(foreign.category).toBe('Reisen');
    expect(foreign.postings).toEqual([
      { account: 'Expenses:Freizeit:Reisen', amount: 180, currency: 'USD' },
      { account: 'Assets:Bank:Reisekonto', amount: -180, currency: 'USD' },
    ]);
  });

  it('adds only the postings in the operating currency', () => {
    const exchange = row({
      postings: [
        posting('Expenses:Freizeit:Reisen', 180, 'USD'),
        posting('Assets:Bank:Giro', -165),
        posting('Assets:Bank:Reisekonto', -5, 'USD'),
      ],
    });
    expect(exchange.amount).toBe(-165);
  });

  it('gives no amount for a book without an operating currency, and for a posting without a number', () => {
    expect(row({}, '').amount).toBeNull();
    expect(row({ postings: [{ account: 'Expenses:Auto', amount: '', currency: '' }, { account: 'Assets:Bank:Giro', amount: '', currency: '' }] }).amount).toBeNull();
  });

  it('shows the narration as the payee of a transaction without a payee, and a text without both', () => {
    expect(row({ payee: '', narration: 'Bargeld' })).toMatchObject({ payee: 'Bargeld', memo: 'Bargeld' });
    expect(row({ payee: '', narration: '' })).toMatchObject({ payee: NO_PAYEE, memo: '' });
  });

  it('gives two category accounts with the same last part different labels (V-11)', () => {
    const rows = transactionRows(
      transactionList([
        transaction({ postings: [posting('Expenses:Auto:Versicherung', 58.4), posting('Assets:Bank:Giro', -58.4)] }),
        transaction({ postings: [posting('Expenses:Wohnen:Versicherung', 46.8), posting('Assets:Bank:Giro', -46.8)] }),
      ]),
    );
    expect(rows.map((item) => item.category)).toEqual(['Auto:Versicherung', 'Wohnen:Versicherung']);
  });

  it('has no write action (Q7)', () => {
    expect(buchungenConfig.headerActions).toBeUndefined();
    expect(buchungenConfig.rowActions).toBeUndefined();
    expect(buchungenConfig.bulkActions).toBeUndefined();
    expect(buchungenConfig.texts.firstUse.action).toBeUndefined();
  });
});

describe('column "Betrag" (F-6)', () => {
  it('gives the amount column the operating currency of the book, and the euro for a book without one', () => {
    const column = buchungenConfig.columns.find((item) => item.field === 'amount')!;
    expect(column.currency!(row({}, 'USD'))).toBe('USD');
    expect(column.currency!(row({}, ''))).toBe('EUR');
  });
});
