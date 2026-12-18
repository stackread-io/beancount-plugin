import { describe, expect, it } from 'vitest';
import type { ScheduleEntry, ScheduleList } from '../data/DataSource';
import { demoSchedules } from '../data/demoSource';
import { paymentsConfig } from '../report/ForecastTab';
import { PAYMENT_STATUS_VALUES } from '../report/paymentStatus';
import { dauerauftraegeConfig, ENDED_STATUS, isFound, repetitionText, scheduleRows } from './dauerauftraege';

const TODAY = '2026-12-14';

function schedule(changes: Partial<ScheduleEntry>): ScheduleEntry {
  return {
    account: 'Expenses:Wohnen:Miete',
    payee: 'Hausverwaltung',
    amount: 950,
    day: 3,
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    year: null,
    source: 'book',
    ...changes,
  };
}

function list(schedules: ScheduleEntry[], transactions: ScheduleList['transactions'] = []): ScheduleList {
  return { today: TODAY, schedules, transactions };
}

describe('scheduleRows: the next payment and its status (spec #136 R6, R7, Q8)', () => {
  it('shows the oldest overdue payment first, before a later payment', () => {
    // 3. Dezember is not booked: overdue, although 3. Jänner 2027 comes later.
    const [row] = scheduleRows(list([schedule({})]));
    expect(row).toMatchObject({ nextDate: '2026-12-03', status: 'overdue', amount: -950 });
  });

  it('shows the first payment from the last booked day on when the payment of the month is booked', () => {
    const booked = [{ date: '2026-12-03', account: 'Expenses:Wohnen:Miete', payee: 'Hausverwaltung', amount: 950 }];
    const [row] = scheduleRows(list([schedule({})], booked));
    expect(row).toMatchObject({ nextDate: '2027-01-03', status: 'planned', amount: -950 });
  });

  it('gives "Fällig" for a payment in the next 7 days', () => {
    const [row] = scheduleRows(list([schedule({ day: 20 })]));
    expect(row).toMatchObject({ nextDate: '2026-12-20', status: 'due' });
  });

  it('gives "Bezahlt" for a payment that is booked before its date, with the booked amount', () => {
    const booked = [{ date: '2026-12-14', account: 'Expenses:Wohnen:Energie', payee: 'Stadtwerke', amount: 82.5 }];
    const [row] = scheduleRows(
      list([schedule({ account: 'Expenses:Wohnen:Energie', payee: 'Stadtwerke', amount: 80, day: 16 })], booked),
    );
    expect(row).toMatchObject({ nextDate: '2026-12-16', status: 'paid', amount: -82.5 });
  });

  it('gives "Beendet" and no date for a single payment of a past year', () => {
    const [row] = scheduleRows(list([schedule({ months: [9], year: 2025 })]));
    expect(row).toMatchObject({ nextDate: null, status: 'ended', amount: -950 });
  });

  it('gives "Beendet" for a single payment of this year before the running month', () => {
    const [row] = scheduleRows(list([schedule({ months: [3], year: 2026 })]));
    expect(row).toMatchObject({ nextDate: null, status: 'ended' });
  });

  it('plans a single payment after the horizon of 12 months on its first date', () => {
    const [row] = scheduleRows(list([schedule({ months: [5, 2], day: 31, year: 2028 })]));
    expect(row).toMatchObject({ nextDate: '2028-02-29', status: 'planned', amount: -950 });
  });

  it('gives income a positive amount (F-3)', () => {
    const [row] = scheduleRows(
      list([schedule({ account: 'Income:Gehalt', payee: 'Arbeitgeber GmbH', amount: 2840, day: 28 })]),
    );
    expect(row).toMatchObject({ nextDate: '2026-12-28', status: 'planned', amount: 2840 });
  });

  it('shows the short name of the account and keeps the full account (F-12)', () => {
    const [row] = scheduleRows(list([schedule({})]));
    expect(row).toMatchObject({ category: 'Miete', account: 'Expenses:Wohnen:Miete', payee: 'Hausverwaltung' });
  });
});

describe('repetitionText (spec #136 Q7)', () => {
  it('has a text for each repetition', () => {
    expect(repetitionText({ months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] })).toBe('Monatlich');
    expect(repetitionText({ months: [3] })).toBe('Jährlich');
    expect(repetitionText({ months: [1, 4, 7, 10] })).toBe('4-mal im Jahr');
    expect(repetitionText({ months: [6, 11] })).toBe('2-mal im Jahr');
    expect(repetitionText({ months: [3], year: 2027 })).toBe('Einmalig');
    expect(repetitionText({ months: [3], year: null })).toBe('Jährlich');
  });
});

describe('the status configuration (V-11)', () => {
  it('uses the same objects as the list "Kommende Zahlungen" of "Budget > Prognose"', () => {
    const forecast = paymentsConfig(6).status!.values;
    const schedules = dauerauftraegeConfig.status!.values;
    for (const key of ['overdue', 'due', 'planned', 'paid'] as const) {
      expect(schedules[key]).toBe(PAYMENT_STATUS_VALUES[key]);
      expect(forecast[key]).toBe(PAYMENT_STATUS_VALUES[key]);
    }
    expect(schedules.ended).toBe(ENDED_STATUS);
    expect(ENDED_STATUS).toEqual({ label: 'Beendet', severity: 'unknown' });
  });
});

describe('isFound (spec #136 R10)', () => {
  it('is true only for schedules that the plugin found in the transactions', () => {
    expect(isFound(list([schedule({ source: 'found' })]))).toBe(true);
    expect(isFound(list([schedule({})]))).toBe(false);
    expect(isFound(list([]))).toBe(false);
  });
});

describe('the demo schedules', () => {
  it('have the 12 schedules of the demo household and one single payment that is over', () => {
    const rows = scheduleRows(demoSchedules());
    expect(rows).toHaveLength(13);
    expect(rows.filter((row) => row.status === 'ended').map((row) => row.payee)).toEqual(['Elektrohandel']);
  });
});
