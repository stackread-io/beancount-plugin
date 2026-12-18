// Shared format functions for all components of plugin/ui (CR-6, F-13).
// No EUI page: this module has no EUI component (dev/design-standard/components.md, section 21; IM-1).
//
// Rules: F-1 (amount "1.234,56 €"), F-2 (minus sign U+2212), F-4 (sign of a change),
// F-5 (whole euros, "Tsd." and "Mio." on axes), F-6 (the code of a different currency after the
// number), F-7 (no-break space before the unit),
// F-8 (date "07.12.2026", date and time "07.12.2026, 18:42 Uhr"), F-9 ("Jänner", "Jän."),
// F-13 (one function for each type of value), F-14 (no de-AT number format),
// F-15 (percent: "4,0 %"), F-16 (time of day: "14:05"),
// F-6 (the ISO code after the number for a currency that is not the euro).

/** Minus sign U+2212 (F-2). */
export const MINUS = '−';
/** No-break space U+00A0 between a number and its unit (F-7). */
export const NBSP = ' ';

// de-DE gives "1.234,56 €" with a no-break space before "€" (F-1). de-AT does not (F-14).
const amountFormat = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
// F-5: charts, metrics and summaries show whole euros.
const wholeAmountFormat = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
// F-6: the number of an amount in a different currency, with 2 decimal places.
const plainAmountFormat = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const countFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

// F-9: the Austrian month names. A fixed list gives the same text in each browser.
const MONTHS = [
  'Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
] as const;

// F-9: the short forms of the month names on axes and in narrow columns.
const SHORT_MONTHS = [
  'Jän.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni',
  'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.',
] as const;

// F-5: "3,4 Mio. €": one decimal place at maximum.
const shortFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

/** Replace the hyphen-minus of Intl with the minus sign U+2212 (F-2). */
function withMinusSign(text: string): string {
  return text.replace(/-/g, MINUS);
}

/** Avoid "−0,00 €" and "−0": a negative zero shows as zero. */
function noNegativeZero(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) === 0 ? 0 : value;
}

/** Amount in euro: "1.234,56 €", "−1.234,56 €" (F-1, F-2, F-7). */
export function formatAmount(value: number): string {
  return withMinusSign(amountFormat.format(noNegativeZero(value, 2)));
}

/** The currency of a book. An amount in it shows with the euro sign (F-1). */
export const BOOK_CURRENCY = 'EUR';

// F-6: a number of units keeps its decimal places, 6 at maximum.
const unitsFormat = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 6 });
const unitsWithCentsFormat = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 6 });

/**
 * Units of a posting with their currency or commodity (F-6, F-7): "1.234,56 €" for euro, else the
 * number, a no-break space and the code: "1.234,56 USD", "450 USD", "12 FONDS", "−0,125 FONDS".
 * A whole number has no decimal places; each other number has 2 at minimum. The UI does not
 * convert a currency.
 */
export function formatUnits(value: number, currency: string): string {
  if (currency === BOOK_CURRENCY) return formatAmount(value);
  // Round first, so that a rest of the floating point ("3.0000000000000004") is a whole number.
  const units = noNegativeZero(Math.round(value * 1e6) / 1e6, 6);
  const format = Number.isInteger(units) ? unitsFormat : unitsWithCentsFormat;
  // The minus sign only for the number: a code can have a hyphen ("BRK-B").
  return `${withMinusSign(format.format(units))}${NBSP}${currency}`;
}

/**
 * Amount in the currency `currency`: "1.234,56 €" for "EUR", else the ISO code after the number:
 * "1.234,56 USD", "−20,00 USD" (F-6, F-2, F-7). The function does not convert the amount.
 */
export function formatCurrencyAmount(value: number, currency: string): string {
  if (currency === 'EUR') return formatAmount(value);
  return `${withMinusSign(plainAmountFormat.format(noNegativeZero(value, 2)))}${NBSP}${currency}`;
}

/** Amount in whole euros for charts, metrics and summaries: "1.012 €", "−412 €" (F-1, F-5). */
export function formatWholeAmount(value: number): string {
  return withMinusSign(wholeAmountFormat.format(noNegativeZero(value, 0)));
}

/**
 * Difference with a sign: "+120 €", "−80 €", "±0 €" (F-4, F-2, F-7). Whole euros by default
 * (F-5); `digits` 2 gives "+120,50 €" for tables with exact values.
 */
export function formatSignedAmount(value: number, digits: 0 | 2 = 0): string {
  const rounded = noNegativeZero(value, digits);
  const text = digits === 2 ? formatAmount(Math.abs(rounded)) : formatWholeAmount(Math.abs(rounded));
  if (rounded === 0) return `±${text}`;
  return `${rounded > 0 ? '+' : MINUS}${text}`;
}

/**
 * Amount on a value axis (F-5, D-15): whole euros below 1.000 ("750 €"), then "Tsd." and "Mio."
 * with one decimal place at maximum: "12 Tsd. €", "3,4 Mio. €", "−1,5 Tsd. €".
 */
export function formatAxisAmount(value: number): string {
  const size = Math.abs(value);
  if (Math.round(size) < 1000) return formatWholeAmount(value);
  // 999.960 € rounds to "1.000 Tsd. €": show it as "1 Mio. €".
  const [divisor, unit] = Math.round(size / 100) < 10_000 ? [1000, 'Tsd.'] : [1_000_000, 'Mio.'];
  return withMinusSign(`${shortFormat.format(noNegativeZero(value / divisor, 1))}${NBSP}${unit}${NBSP}€`);
}

/** Count or whole number: "1.234", "−12" (F-1, F-2). */
export function formatCount(value: number): string {
  return withMinusSign(countFormat.format(noNegativeZero(value, 0)));
}

/** Range of counts with an en dash without spaces: "1–25", "1.001–1.025" (F-10, F-13). */
export function formatCountRange(from: number, to: number): string {
  return `${formatCount(from)}–${formatCount(to)}`;
}

/** Change in percent, always with a sign: "+105 %", "−12 %", "±0 %" (F-4, F-7). */
export function formatChange(percent: number): string {
  // Round half away from zero, the same as Intl, so the sign does not depend on the direction.
  const rounded = Math.sign(percent) * Math.round(Math.abs(percent));
  if (rounded === 0) return `±0${NBSP}%`;
  const sign = rounded > 0 ? '+' : MINUS;
  return `${sign}${countFormat.format(Math.abs(rounded))}${NBSP}%`;
}

// F-15: an interest rate has 1 decimal place at minimum and 2 at maximum.
const rateFormat = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

/**
 * Percent value of an interest rate: "4,0 %", "7,25 %", "12,9 %" (F-15, F-7). `percent` is the
 * rate in percent: 4 gives "4,0 %". For a change with a sign, use `formatChange()`.
 */
export function formatRate(percent: number): string {
  return `${withMinusSign(rateFormat.format(noNegativeZero(percent, 2)))}${NBSP}%`;
}

/** The text of a value that cannot be calculated (C-30). */
export const NOT_AVAILABLE = 'k. A.';

/**
 * Amount of a metric card in whole euros: "56.480 €", "−320 €"; from 100.000 € on the short form
 * of the axis, "125,4 Tsd. €" (F-1, F-5, C-23: 6 digits at maximum). A value that is not finite is
 * "k. A." (C-30).
 */
export function formatMetricAmount(value: number): string {
  if (!Number.isFinite(value)) return NOT_AVAILABLE;
  return Math.round(Math.abs(value)) >= 100_000 ? formatAxisAmount(value) : formatWholeAmount(value);
}

/**
 * Amount of a metric card with a sign: "+1.240 €", "−320 €", "±0 €"; from 100.000 € on the short
 * form, "+125,4 Tsd. €" (F-4, F-5, C-23). A value that is not finite is "k. A." (C-30).
 */
export function formatSignedMetricAmount(value: number): string {
  if (!Number.isFinite(value)) return NOT_AVAILABLE;
  const text = formatMetricAmount(Math.abs(value));
  const rounded = Math.round(value);
  if (rounded === 0) return `±${text}`;
  return `${rounded > 0 ? '+' : MINUS}${text}`;
}

/**
 * Share in percent, in whole percent and without "+": "0 %", "23 %", "−3 %" (F-4, F-7, F-15). Only
 * a negative share has a sign. A share that is not finite is "k. A." (C-30). For a change, use
 * `formatChange()`.
 */
export function formatShare(percent: number): string {
  if (!Number.isFinite(percent)) return NOT_AVAILABLE;
  return `${formatCount(Math.sign(percent) * Math.round(Math.abs(percent)))}${NBSP}%`;
}

/** The arrow of a change, the second signal next to the sign (CR-4, C-26a): "↑", "↓" or "→". */
export function changeArrow(percent: number): string {
  const rounded = Math.round(Math.abs(percent));
  if (rounded === 0) return '→';
  return percent > 0 ? '↑' : '↓';
}

/** Change in percent with its arrow: "↑ +5 %", "↓ −2 %", "→ ±0 %" (F-4, F-7, CR-4, C-26a). */
export function formatChangeWithArrow(percent: number): string {
  return `${changeArrow(percent)} ${formatChange(percent)}`;
}

/**
 * Change of a group against the last period, or "Neu" for a group without a value in the last
 * period: "+105 %", "−12 %", "±0 %", "Neu" (F-4, F-7, L-3). `null` means new.
 */
export function formatChangeOrNew(percent: number | null): string {
  return percent === null ? 'Neu' : formatChange(percent);
}

/** Split an ISO date "2026-12-07" into numbers. A Date object uses its local date. */
function dateParts(value: string | Date): { year: number; month: number; day: number } {
  if (value instanceof Date) {
    return { year: value.getFullYear(), month: value.getMonth() + 1, day: value.getDate() };
  }
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(value);
  if (!match) throw new Error(`Not an ISO date: ${value}`);
  const month = Number(match[2]);
  const day = Number(match[3] ?? '1');
  if (month < 1 || month > 12 || day < 1 || day > 31) throw new Error(`Not an ISO date: ${value}`);
  return { year: Number(match[1]), month, day };
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** Date in a table or a list: "07.12.2026" (F-8). */
export function formatDate(value: string | Date): string {
  const { year, month, day } = dateParts(value);
  return `${pad(day)}.${pad(month)}.${year}`;
}

/** Day and month on a time axis, when the axis or the title tells the year: "08.11." (D-14, F-8). */
export function formatShortDate(value: string | Date): string {
  const { month, day } = dateParts(value);
  return `${pad(day)}.${pad(month)}.`;
}

/** Time of day in the 24-hour form, in the time zone of the browser: "14:05" (F-16). */
export function formatTime(value: Date): string {
  return `${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

/**
 * Date and time of day of an event, for example in the header of a message: "13.12.2026, 09:15"
 * (F-8, F-16). Accepts an ISO date with a time and a time zone, or a `Date`. The result is in the
 * time zone of the browser.
 */
export function formatDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) throw new Error(`Not an ISO date with a time: ${String(value)}`);
  return `${formatDate(date)}, ${formatTime(date)}`;
}

/** Date in running text and titles: "18. November 2026" (F-8, F-9). */
export function formatLongDate(value: string | Date): string {
  const { year, month, day } = dateParts(value);
  return `${day}. ${MONTHS[month - 1]} ${year}`;
}

/** Month and year: "Jänner 2026" (F-9, F-10). Accepts "2026-01" or a full date. */
export function formatMonth(value: string | Date): string {
  const { year, month } = dateParts(value);
  return `${MONTHS[month - 1]} ${year}`;
}

/** Month name without the year, when the text already tells the year: "Jänner", "Oktober" (F-9). */
export function formatMonthName(value: string | Date): string {
  return MONTHS[dateParts(value).month - 1];
}

/** Short month name on an axis or in a narrow column: "Jän.", "März", "Dez." (F-9). */
export function formatShortMonth(value: string | Date): string {
  return SHORT_MONTHS[dateParts(value).month - 1];
}

/**
 * Range of months with an en dash without spaces (F-10): "Jänner–Dezember 2026" in one year,
 * "November 2025–Februar 2026" across two years. Accepts "2026-01" or a full date.
 */
export function formatMonthRange(from: string | Date, to: string | Date): string {
  const start = dateParts(from);
  const end = dateParts(to);
  if (start.year === end.year) return `${MONTHS[start.month - 1]}–${formatMonth(to)}`;
  return `${formatMonth(from)}–${formatMonth(to)}`;
}

/** Midnight UTC of an ISO date "2026-11-18", in milliseconds: the x value of a time chart. */
export function dayTimestamp(value: string): number {
  const { year, month, day } = dateParts(value);
  return Date.UTC(year, month - 1, day);
}
