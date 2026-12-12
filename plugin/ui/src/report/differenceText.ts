// The UI texts of one difference to the budget, for the list, DetailFlyout and the event page.
// No EUI component (IM-1). Rules: F-4 and F-5 (signed whole euros; a sentence with "über" or
// "unter" has the amount without a sign), F-10 (the period in full), F-13 (each value through
// format.ts), HS-3 (the warning status tells where the user writes the note), V-11 and the glossary
// (Ausgaben, Budget, Notiz; "Mit Notiz" as in the year grid).
import { formatMonth, formatWholeAmount } from '../format';
import type { StatusValue } from '../list/types';
import type { Difference } from './differences';

/** The status of a difference without a note (HS-3). */
export const NOTE_MISSING_STATUS: StatusValue = {
  label: 'Notiz fehlt',
  severity: 'warning',
  tooltip: 'Schreib die Notiz im Chat.',
};
/** The status of a difference with a note (HS-2). */
export const WITH_NOTE_STATUS: StatusValue = { label: 'Mit Notiz', severity: 'neutral' };

export function statusOf(difference: Difference): StatusValue {
  return difference.note === null ? NOTE_MISSING_STATUS : WITH_NOTE_STATUS;
}

/** `over`, `under` or `equal`: the side of the budget in whole euros (F-5). */
export function sideOf(difference: Difference): 'over' | 'under' | 'equal' {
  const rounded = Math.round(difference.difference);
  return rounded > 0 ? 'over' : rounded < 0 ? 'under' : 'equal';
}

/** "Lebensmittel im Oktober 2026": the title of the details. */
export function detailTitle(difference: Difference): string {
  return `${difference.label} im ${formatMonth(difference.monthKey)}`;
}

/**
 * "Lebensmittel: 412 € über Budget im Oktober 2026": the title of the event page (PT-9). A month
 * without a budget: "Urlaub: 120 € ohne Budget im Februar 2026".
 */
export function eventTitle(difference: Difference): string {
  const month = formatMonth(difference.monthKey);
  if (difference.budget <= 0) return `${difference.label}: ${formatWholeAmount(difference.spent)} ohne Budget im ${month}`;
  const side = sideOf(difference);
  if (side === 'equal') return `${difference.label}: genau im Budget im ${month}`;
  const amount = formatWholeAmount(Math.abs(difference.difference));
  return `${difference.label}: ${amount} ${side === 'over' ? 'über' : 'unter'} Budget im ${month}`;
}

/** "Die Ausgaben für Lebensmittel liegen im Oktober 2026 412 € über dem Budget." */
export function differenceSentence(difference: Difference): string {
  const start = `Die Ausgaben für ${difference.label} liegen im ${formatMonth(difference.monthKey)}`;
  if (difference.budget <= 0) return `${start} bei ${formatWholeAmount(difference.spent)}. Der Monat hat kein Budget.`;
  const side = sideOf(difference);
  if (side === 'equal') return `${start} genau im Budget.`;
  const amount = formatWholeAmount(Math.abs(difference.difference));
  return `${start} ${amount} ${side === 'over' ? 'über' : 'unter'} dem Budget.`;
}

/** The sentence about the note: the note of the user, or where the user writes it (HS-3). */
export function noteSentence(difference: Difference): string {
  return difference.note === null
    ? 'Die Notiz fehlt. Schreib die Notiz im Chat.'
    : `Notiz: „${difference.note}“`;
}
