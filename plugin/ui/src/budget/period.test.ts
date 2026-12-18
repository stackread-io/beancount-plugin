import { describe, expect, it } from 'vitest';
import { NBSP } from '../format';
import {
  actualRanges,
  addMonths,
  clampMonth,
  fieldMonths,
  isIsoMonth,
  parsePeriod,
  periodQuery,
  withFirstMonth,
  withLastMonth,
} from './period';

const YEAR = { from: '2026-01', to: '2026-12' };

describe('addMonths', () => {
  it('counts across the years', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-12', -11)).toBe('2026-01');
    expect(addMonths('2026-03', -27)).toBe('2023-12');
  });
});

describe('isIsoMonth', () => {
  it('accepts only "YYYY-MM" with a month from 01 to 12', () => {
    expect(isIsoMonth('2026-03')).toBe(true);
    for (const value of ['2026-13', '2026-00', '2026-3', '2026-03-01', 'xyz', '']) expect(isIsoMonth(value)).toBe(false);
  });
});

describe('actualRanges (FL-8, Q11)', () => {
  it('gives the 5 ranges of FL-8, each up to the running month at the latest', () => {
    expect(actualRanges('2026-12')).toEqual([
      { id: 'dieser-monat', label: 'Dieser Monat', period: { from: '2026-12', to: '2026-12' } },
      { id: 'letzter-monat', label: 'Letzter Monat', period: { from: '2026-11', to: '2026-11' } },
      { id: 'dieses-jahr', label: 'Dieses Jahr', period: { from: '2026-01', to: '2026-12' } },
      { id: 'letztes-jahr', label: 'Letztes Jahr', period: { from: '2025-01', to: '2025-12' } },
      { id: 'letzte-12-monate', label: `Letzte 12${NBSP}Monate`, period: { from: '2026-01', to: '2026-12' } },
    ]);
  });

  it('gives "Letzter Monat" of the year before in Jänner', () => {
    const ranges = actualRanges('2026-01');
    expect(ranges[1].period).toEqual({ from: '2025-12', to: '2025-12' });
    expect(ranges[2].period).toEqual({ from: '2026-01', to: '2026-01' });
    expect(ranges[4].period).toEqual({ from: '2025-02', to: '2026-01' });
  });

  it('has a no-break space in "Letzte 12 Monate" (F-7)', () => {
    expect(actualRanges('2026-12')[4].label).toBe('Letzte 12 Monate');
  });
});

describe('parsePeriod (PG-3)', () => {
  it('reads "von" and "bis" of the query', () => {
    expect(parsePeriod('?von=2026-03&bis=2026-05', YEAR, '2026-12')).toEqual({ from: '2026-03', to: '2026-05' });
    expect(parsePeriod('?q=miete&von=2025-01&bis=2025-12', YEAR, '2026-12')).toEqual({ from: '2025-01', to: '2025-12' });
  });

  it('keeps a period before the books', () => {
    expect(parsePeriod('?von=2019-01&bis=2019-12', YEAR, '2026-12')).toEqual({ from: '2019-01', to: '2019-12' });
  });

  it('gives the default period for a wrong value', () => {
    for (const query of [
      undefined,
      '',
      '?von=2026-03',
      '?bis=2026-03',
      '?von=2026-13&bis=2026-12',
      '?von=xyz&bis=2026-12',
      '?von=2026-05&bis=2026-03',
      '?von=2026-01&bis=2027-01',
      '?von=1900-01&bis=2026-12',
    ]) {
      expect(parsePeriod(query, YEAR, '2026-12')).toBe(YEAR);
    }
  });
});

describe('periodQuery (PG-3)', () => {
  it('writes "von" and "bis" and keeps each other parameter', () => {
    expect(periodQuery({ from: '2026-11', to: '2026-11' })).toBe('?von=2026-11&bis=2026-11');
    expect(periodQuery({ from: '2026-11', to: '2026-12' }, '?q=miete&von=2026-01&bis=2026-12')).toBe(
      '?q=miete&von=2026-11&bis=2026-12',
    );
  });
});

describe('the two month fields', () => {
  it('give a period of one month when the first month is after the last month', () => {
    expect(withFirstMonth({ from: '2026-01', to: '2026-03' }, '2026-06')).toEqual({ from: '2026-06', to: '2026-06' });
    expect(withFirstMonth({ from: '2026-01', to: '2026-03' }, '2026-02')).toEqual({ from: '2026-02', to: '2026-03' });
    expect(withLastMonth({ from: '2026-05', to: '2026-08' }, '2026-02')).toEqual({ from: '2026-02', to: '2026-02' });
    expect(withLastMonth({ from: '2026-05', to: '2026-08' }, '2026-12')).toEqual({ from: '2026-05', to: '2026-12' });
  });

  it('offer the months from the first month of the books to the last month', () => {
    expect(fieldMonths(YEAR, { first: '2026-01', last: '2026-12' })).toHaveLength(12);
    expect(fieldMonths(YEAR, { first: '2025-01', last: '2026-12' })[0]).toBe('2025-01');
  });

  it('keep a period before the books in the fields (R22)', () => {
    const months = fieldMonths({ from: '2025-01', to: '2025-12' }, { first: '2026-01', last: '2026-12' });
    expect(months[0]).toBe('2025-01');
    expect(months).toHaveLength(24);
  });

  it('clamp a month to the months of a field', () => {
    const months = ['2025-06', '2025-07', '2025-08'];
    expect(clampMonth('2025-07', months)).toBe('2025-07');
    expect(clampMonth('2025-01', months)).toBe('2025-06');
    expect(clampMonth('2026-01', months)).toBe('2025-08');
  });
});
