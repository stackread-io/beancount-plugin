// The status of a payment of a schedule: the texts, the severities and the tooltips. No EUI
// component (IM-1). The list "Kommende Zahlungen" (ForecastTab.tsx) and the page
// "Daueraufträge" (src/app/dauerauftraege.ts) use the same objects (V-11, spec #136 Q8).
// Rules: CR-4, HS-1 to HS-5 with HS-9 (a badge with a text), HS-3 (the tooltip of "Überfällig"
// and "Fällig" tells what the user does), H-5 (fewer than 40 words), F-7 (no-break space in
// "7 Tagen").
import { NBSP } from '../format';
import type { StatusValue } from '../list/types';
import type { PaymentStatus } from './forecast';

/** The status of each payment, in the order of the status filter. */
export const PAYMENT_STATUS_VALUES: Readonly<Record<PaymentStatus, StatusValue>> = {
  overdue: {
    label: 'Überfällig',
    severity: 'danger',
    tooltip: 'Überfällig. Keine Buchung passt zu dieser Zahlung. Importiere im Chat den Kontoauszug.',
  },
  due: {
    label: 'Fällig',
    severity: 'warning',
    tooltip: `Fällig. Die Zahlung kommt in den nächsten 7${NBSP}Tagen. Prüfe den Kontostand danach.`,
  },
  planned: { label: 'Geplant', severity: 'neutral' },
  paid: { label: 'Bezahlt', severity: 'good' },
};
