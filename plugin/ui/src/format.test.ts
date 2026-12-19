import { describe, expect, it } from 'vitest';
import {
  formatMonthName,
  MINUS,
  NBSP,
  formatAmount,
  formatChange,
  formatChangeOrNew,
  formatMonthRange,
  formatCount,
  formatCountRange,
  formatDate,
  formatDateTime,
  formatRate,
  formatTime,
  formatUnits,
  formatWholeAmount,
  formatLongDate,
  dayTimestamp,
  formatMonth,
  formatSignedAmount,
  formatShortMonth,
  formatShortDate,
  formatAxisAmount,
  formatCurrencyAmount,
  formatMetricAmount,
  formatSignedMetricAmount,
  formatShare,
  changeArrow,
  formatChangeWithArrow,
} from './format';

describe('formatMetricAmount (F-1, F-5, C-23, C-30)', () => {
  it('shows whole euros below 100.000 €', () => {
    expect(formatMetricAmount(56480.4)).toBe(`56.480${NBSP}€`);
    expect(formatMetricAmount(-320)).toBe(`${MINUS}320${NBSP}€`);
    expect(formatMetricAmount(99_999.4)).toBe(`99.999${NBSP}€`);
  });
  it('shows the short form of the axis from 100.000 € on', () => {
    expect(formatMetricAmount(125_400)).toBe(`125,4${NBSP}Tsd.${NBSP}€`);
    expect(formatMetricAmount(-2_500_000)).toBe(`${MINUS}2,5${NBSP}Mio.${NBSP}€`);
  });
  it('shows "k. A." for a value that is not finite', () => {
    expect(formatMetricAmount(Number.NaN)).toBe('k. A.');
  });
});

describe('formatSignedMetricAmount (F-4, C-23)', () => {
  it('shows the sign of the value', () => {
    expect(formatSignedMetricAmount(1240)).toBe(`+1.240${NBSP}€`);
    expect(formatSignedMetricAmount(-320)).toBe(`${MINUS}320${NBSP}€`);
    expect(formatSignedMetricAmount(0.3)).toBe(`±0${NBSP}€`);
    expect(formatSignedMetricAmount(125_400)).toBe(`+125,4${NBSP}Tsd.${NBSP}€`);
    expect(formatSignedMetricAmount(Number.NaN)).toBe('k. A.');
  });
});

describe('formatShare (F-4, F-15, review R3)', () => {
  it('shows a share without "+" and a rate of 0 as "0 %"', () => {
    expect(formatShare(0)).toBe(`0${NBSP}%`);
    expect(formatShare(23.4)).toBe(`23${NBSP}%`);
    expect(formatShare(-0.3)).toBe(`0${NBSP}%`);
    expect(formatShare(-3)).toBe(`${MINUS}3${NBSP}%`);
    expect(formatShare(Number.POSITIVE_INFINITY)).toBe('k. A.');
  });
});

describe('formatChangeWithArrow (F-4, CR-4, C-26a)', () => {
  it('puts the arrow of the direction before the change', () => {
    expect(formatChangeWithArrow(-2)).toBe(`↓ ${MINUS}2${NBSP}%`);
    expect(formatChangeWithArrow(5.2)).toBe(`↑ +5${NBSP}%`);
    expect(formatChangeWithArrow(0.4)).toBe(`→ ±0${NBSP}%`);
  });
  it('rounds the arrow as the number', () => {
    expect(changeArrow(-0.5)).toBe('↓');
    expect(changeArrow(-0.4)).toBe('→');
  });
});

describe('formatMonthName', () => {
  it('gives the Austrian month name without the year (F-9)', () => {
    expect(formatMonthName('2026-01')).toBe('Jänner');
    expect(formatMonthName('2026-10-18')).toBe('Oktober');
  });
});

describe('formatUnits (F-6, F-7)', () => {
  it('writes an amount in euro as formatAmount', () => {
    expect(formatUnits(-1234.5, 'EUR')).toBe(formatAmount(-1234.5));
  });
  it('writes the code of a different currency after the number, with a no-break space', () => {
    expect(formatUnits(1234.56, 'USD')).toBe(`1.234,56${NBSP}USD`);
    expect(formatUnits(450.5, 'USD')).toBe(`450,50${NBSP}USD`);
    expect(formatUnits(-450, 'USD')).toBe(`${MINUS}450${NBSP}USD`);
  });
  it('keeps the decimal places of units, 6 at maximum, and shows a whole number without them', () => {
    expect(formatUnits(12, 'FONDS')).toBe(`12${NBSP}FONDS`);
    expect(formatUnits(0.125, 'FONDS')).toBe(`0,125${NBSP}FONDS`);
    expect(formatUnits(-0.0000001, 'FONDS')).toBe(`0${NBSP}FONDS`);
  });
  it('shows a number with a rest of the floating point as a whole number', () => {
    expect(formatUnits(3.0000000000000004, 'FONDS')).toBe(`3${NBSP}FONDS`);
    expect(formatUnits(0.1 + 0.2, 'FONDS')).toBe(`0,30${NBSP}FONDS`);
  });
  it('keeps a hyphen in the code', () => {
    expect(formatUnits(-2, 'BRK-B')).toBe(`${MINUS}2${NBSP}BRK-B`);
  });
});

describe('formatAmount (F-1, F-2, F-7)', () => {
  it('writes the euro sign after the number with a no-break space', () => {
    expect(formatAmount(1234.56)).toBe(`1.234,56${NBSP}€`);
  });
  it('uses the minus sign U+2212 for a negative amount', () => {
    expect(formatAmount(-1234.56)).toBe(`${MINUS}1.234,56${NBSP}€`);
    expect(formatAmount(-1234.56)).not.toContain('-');
  });
  it('always shows two decimal places', () => {
    expect(formatAmount(5)).toBe(`5,00${NBSP}€`);
  });
  it('does not show a negative zero', () => {
    expect(formatAmount(-0.001)).toBe(`0,00${NBSP}€`);
  });
});

describe('formatCount (F-1)', () => {
  it('groups thousands with a period', () => {
    expect(formatCount(1234)).toBe('1.234');
    expect(formatCount(1234567)).toBe('1.234.567');
  });
  it('uses the minus sign U+2212', () => {
    expect(formatCount(-12)).toBe(`${MINUS}12`);
  });
});

describe('formatRate (F-15, F-7, review R14)', () => {
  it('writes an interest rate with 1 decimal place at minimum and 2 at maximum', () => {
    expect(formatRate(4)).toBe(`4,0${NBSP}%`);
    expect(formatRate(12.9)).toBe(`12,9${NBSP}%`);
    expect(formatRate(7.25)).toBe(`7,25${NBSP}%`);
    expect(formatRate(7.254)).toBe(`7,25${NBSP}%`);
    expect(formatRate(0)).toBe(`0,0${NBSP}%`);
  });
  it('uses the minus sign and no negative zero', () => {
    expect(formatRate(-0.5)).toBe(`${MINUS}0,5${NBSP}%`);
    expect(formatRate(-0.001)).toBe(`0,0${NBSP}%`);
  });
});

describe('formatChange (F-4, F-7)', () => {
  it('always shows the sign', () => {
    expect(formatChange(105)).toBe(`+105${NBSP}%`);
    expect(formatChange(-12)).toBe(`${MINUS}12${NBSP}%`);
    expect(formatChange(0)).toBe(`±0${NBSP}%`);
  });
  it('rounds to whole percent', () => {
    expect(formatChange(0.4)).toBe(`±0${NBSP}%`);
    expect(formatChange(-11.6)).toBe(`${MINUS}12${NBSP}%`);
  });
  it('rounds half away from zero in both directions', () => {
    expect(formatChange(2.5)).toBe(`+3${NBSP}%`);
    expect(formatChange(-2.5)).toBe(`${MINUS}3${NBSP}%`);
    expect(formatChange(-0.4)).toBe(`±0${NBSP}%`);
    expect(formatChange(-0.5)).toBe(`${MINUS}1${NBSP}%`);
  });
  it('groups large changes', () => {
    expect(formatChange(1250)).toBe(`+1.250${NBSP}%`);
  });
});

describe('formatDate (F-8)', () => {
  it('writes two digits for day and month and four for the year', () => {
    expect(formatDate('2026-12-07')).toBe('07.12.2026');
  });
  it('accepts a Date object', () => {
    expect(formatDate(new Date(2026, 0, 3))).toBe('03.01.2026');
  });
  it('rejects a value that is not an ISO date', () => {
    expect(() => formatDate('7.12.2026')).toThrow();
  });
});

describe('formatMonth (F-9, F-10)', () => {
  it('uses the Austrian month name "Jänner"', () => {
    expect(formatMonth('2026-01')).toBe('Jänner 2026');
    expect(formatMonth('2026-01-15')).toBe('Jänner 2026');
  });
  it('rejects a month outside 1 to 12', () => {
    expect(() => formatMonth('2026-13')).toThrow();
    expect(() => formatMonth('2026-00')).toThrow();
  });
  it('writes the other months in full', () => {
    expect(formatMonth('2026-12-07')).toBe('Dezember 2026');
  });
});

describe('formatCountRange (F-10, F-13)', () => {
  it('joins two counts with an en dash without spaces', () => {
    expect(formatCountRange(1, 25)).toBe('1–25');
    expect(formatCountRange(1001, 1025)).toBe('1.001–1.025');
  });
});

describe('formatWholeAmount (F-1, F-5)', () => {
  it('writes whole euros with the euro sign after the number', () => {
    expect(formatWholeAmount(1012.4)).toBe(`1.012${NBSP}€`);
    expect(formatWholeAmount(412)).toBe(`412${NBSP}€`);
  });
  it('uses the minus sign U+2212 and no negative zero', () => {
    expect(formatWholeAmount(-412)).toBe(`${MINUS}412${NBSP}€`);
    expect(formatWholeAmount(-0.4)).toBe(`0${NBSP}€`);
  });
});

describe('dayTimestamp', () => {
  it('gives midnight UTC of the date', () => {
    expect(dayTimestamp('2026-11-18')).toBe(Date.UTC(2026, 10, 18));
  });
  it('rejects a text that is not an ISO date', () => {
    expect(() => dayTimestamp('18.11.2026')).toThrow();
  });
});

describe('formatLongDate (F-8, F-9)', () => {
  it('writes the day without a leading zero and the Austrian month name', () => {
    expect(formatLongDate('2026-11-18')).toBe('18. November 2026');
    expect(formatLongDate('2026-01-07')).toBe('7. Jänner 2026');
  });
});

describe('formatChangeOrNew (F-4, F-7, L-3)', () => {
  it('shows a change with sign and a no-break space, or "Neu"', () => {
    expect(formatChangeOrNew(105)).toBe(`+105${NBSP}%`);
    expect(formatChangeOrNew(-12)).toBe(`${MINUS}12${NBSP}%`);
    expect(formatChangeOrNew(0)).toBe(`±0${NBSP}%`);
    expect(formatChangeOrNew(null)).toBe('Neu');
  });
});

describe('formatMonthRange (F-9, F-10)', () => {
  it('writes a range of months with an en dash without spaces', () => {
    expect(formatMonthRange('2026-01', '2026-12')).toBe('Jänner–Dezember 2026');
    expect(formatMonthRange('2025-11', '2026-02')).toBe('November 2025–Februar 2026');
  });
});

describe('formatSignedAmount (F-4, F-2, F-5, F-7)', () => {
  it('always shows the sign of a difference in whole euros', () => {
    expect(formatSignedAmount(120)).toBe(`+120${NBSP}€`);
    expect(formatSignedAmount(-80)).toBe(`${MINUS}80${NBSP}€`);
    expect(formatSignedAmount(0)).toBe(`±0${NBSP}€`);
  });
  it('uses the minus sign U+2212, not the hyphen', () => {
    expect(formatSignedAmount(-80)).toBe('−80 €');
    expect(formatSignedAmount(-80)).not.toContain('-');
  });
  it('shows a value that rounds to zero as "±0 €"', () => {
    expect(formatSignedAmount(-0.4)).toBe(`±0${NBSP}€`);
    expect(formatSignedAmount(0.004, 2)).toBe(`±0,00${NBSP}€`);
  });
  it('gives 2 decimal places for exact values', () => {
    expect(formatSignedAmount(1234.5, 2)).toBe(`+1.234,50${NBSP}€`);
    expect(formatSignedAmount(-80.25, 2)).toBe(`${MINUS}80,25${NBSP}€`);
  });
});

describe('formatShortDate (F-8)', () => {
  it('gives day and month with two digits, without the year', () => {
    expect(formatShortDate('2026-11-08')).toBe('08.11.');
    expect(formatShortDate('2026-12-01')).toBe('01.12.');
  });
});

describe('formatShortMonth (F-9)', () => {
  it('gives the Austrian short forms', () => {
    const months = Array.from({ length: 12 }, (_, i) => formatShortMonth(`2026-${String(i + 1).padStart(2, '0')}`));
    expect(months).toEqual([
      'Jän.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.',
    ]);
  });
  it('accepts a full date', () => {
    expect(formatShortMonth('2026-01-15')).toBe('Jän.');
  });
});

describe('formatAxisAmount (F-5, D-15)', () => {
  it('shows whole euros below 1.000', () => {
    expect(formatAxisAmount(750)).toBe(`750${NBSP}€`);
    expect(formatAxisAmount(-412.4)).toBe(`${MINUS}412${NBSP}€`);
    expect(formatAxisAmount(0)).toBe(`0${NBSP}€`);
  });
  it('shows thousands as "Tsd." with one decimal place at maximum', () => {
    expect(formatAxisAmount(12000)).toBe(`12${NBSP}Tsd.${NBSP}€`);
    expect(formatAxisAmount(1500)).toBe(`1,5${NBSP}Tsd.${NBSP}€`);
    expect(formatAxisAmount(-1000)).toBe(`${MINUS}1${NBSP}Tsd.${NBSP}€`);
    expect(formatAxisAmount(999.6)).toBe(`1${NBSP}Tsd.${NBSP}€`);
  });
  it('shows millions as "Mio."', () => {
    expect(formatAxisAmount(3_400_000)).toBe(`3,4${NBSP}Mio.${NBSP}€`);
    expect(formatAxisAmount(3_364_726)).toBe(`3,4${NBSP}Mio.${NBSP}€`);
    expect(formatAxisAmount(999_960)).toBe(`1${NBSP}Mio.${NBSP}€`);
  });
});

describe('formatCurrencyAmount (F-6)', () => {
  it('writes an amount in euro as formatAmount', () => {
    expect(formatCurrencyAmount(-1234.56, 'EUR')).toBe(formatAmount(-1234.56));
  });
  it('writes the ISO code after the number for a different currency', () => {
    expect(formatCurrencyAmount(1234.5, 'USD')).toBe(`1.234,50${NBSP}USD`);
    expect(formatCurrencyAmount(-20, 'USD')).toBe(`${MINUS}20,00${NBSP}USD`);
    expect(formatCurrencyAmount(-0.001, 'CHF')).toBe(`0,00${NBSP}CHF`);
  });
});

describe('formatTime and formatDateTime (F-8, F-16)', () => {
  it('writes the time of day with a colon in the 24-hour form, without "Uhr"', () => {
    expect(formatTime(new Date(2026, 11, 13, 14, 5))).toBe('14:05');
    expect(formatTime(new Date(2026, 11, 13, 0, 0))).toBe('00:00');
  });
  it('writes the date and the time of an ISO value in the time zone of the browser', () => {
    const value = new Date(2026, 11, 3, 9, 15);
    expect(formatDateTime(value)).toBe('03.12.2026, 09:15');
    expect(formatDateTime(value.toISOString())).toBe('03.12.2026, 09:15');
  });
  it('rejects a value that is not a date', () => {
    expect(() => formatDateTime('gestern')).toThrow();
  });
});
