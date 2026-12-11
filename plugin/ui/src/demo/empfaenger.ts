// Demo data and configuration "Ausgaben nach Empfänger" (PT-7) for the catalog page.
// No EUI component: typed demo data for GroupedTrendTable. No real book data (AGENTS.md); the
// payees are invented.
// Period: the last 12 months, Jänner–Dezember 2026 (F-10). The value of a group is the sum of the
// 12 months. The change compares it with the 12 months before; a payee without expenses in the
// 12 months before is "Neu". A view of only expenses shows positive amounts (F-3).
import { formatMonth, formatMonthRange, formatWholeAmount } from '../format';
import type { HeaderAction } from '../list/types';
import type { GroupedTrendConfig, TrendEntry, TrendGroup } from '../trend/GroupedTrendTable';

const PERIOD_START = '2026-01';
const PERIOD_END = '2026-12';
const PERIOD_TEXT = formatMonthRange(PERIOD_START, PERIOD_END);

interface DemoPayee {
  name: string;
  /** Expenses of each month, Jänner to Dezember 2026, in euro. */
  months: number[];
  /** Sum of the 12 months before, in euro. 0: the payee is new. */
  previous: number;
}

const PAYEES: DemoPayee[] = [
  { name: 'Hausverwaltung', months: [890, 890, 890, 890, 890, 890, 890, 890, 890, 920, 920, 920], previous: 10380 },
  { name: 'Supermarkt Nord', months: [310, 285, 342, 298, 355, 330, 362, 301, 318, 344, 329, 412], previous: 3420 },
  { name: 'Stadtwerke', months: [148, 142, 131, 112, 98, 85, 82, 84, 96, 118, 135, 152], previous: 1420 },
  { name: 'Tankstelle Süd', months: [82, 71, 95, 64, 110, 88, 142, 120, 76, 69, 81, 90], previous: 1150 },
  { name: 'Elektromarkt West', months: [0, 0, 0, 0, 0, 0, 0, 0, 0, 189, 0, 649], previous: 0 },
  { name: 'Versicherung Ost', months: [46.8, 46.8, 46.8, 46.8, 46.8, 46.8, 46.8, 46.8, 46.8, 46.8, 46.8, 46.8], previous: 561.6 },
  { name: 'Bäckerei am Platz', months: [38, 42, 35, 47, 51, 44, 39, 36, 49, 52, 45, 58], previous: 260 },
  { name: 'Mobilfunk AG', months: [24.99, 24.99, 24.99, 24.99, 24.99, 24.99, 24.99, 24.99, 24.99, 24.99, 24.99, 24.99], previous: 299.88 },
  { name: 'Apotheke Mitte', months: [12, 0, 28, 9, 0, 18, 0, 22, 14, 31, 19, 40], previous: 236 },
  { name: 'Buchhandlung', months: [0, 18, 0, 25, 0, 0, 32, 0, 14, 0, 22, 68], previous: 215 },
  { name: 'Fahrradwerkstatt', months: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 85, 42], previous: 0 },
];

const pad = (n: number) => String(n).padStart(2, '0');
const round2 = (value: number) => Math.round(value * 100) / 100;

/** The transactions of one month: one, two or three parts of the sum of the month. */
function monthEntries(payee: DemoPayee, payeeIndex: number, month: number): TrendEntry[] {
  const total = payee.months[month];
  if (total === 0) return [];
  const parts = total >= 200 && !Number.isInteger(total / 10) ? 3 : total >= 100 && total < 800 ? 2 : 1;
  const entries: TrendEntry[] = [];
  let rest = total;
  for (let part = 0; part < parts; part++) {
    const amount = part === parts - 1 ? round2(rest) : round2(total / parts);
    rest -= amount;
    const day = 3 + ((payeeIndex * 5 + part * 9) % 25);
    entries.push({
      id: `${payeeIndex}-${month + 1}-${part + 1}`,
      date: `2026-${pad(month + 1)}-${pad(day)}`,
      payee: payee.name,
      amount,
    });
  }
  return entries;
}

/** The groups "Ausgaben nach Empfänger". The same data on each load. */
export function demoEmpfaenger(): TrendGroup[] {
  return PAYEES.map((payee, index) => {
    const value = round2(payee.months.reduce((sum, month) => sum + month, 0));
    return {
      id: `e-${pad(index + 1)}`,
      name: payee.name,
      value,
      trend: payee.months,
      change: payee.previous === 0 ? null : ((value - payee.previous) / payee.previous) * 100,
      entries: payee.months.flatMap((_, month) => monthEntries(payee, index, month)),
    };
  });
}

/** The configuration of the demo. `importAction` is the action of the empty state (ST-1). */
export const empfaengerConfig = (importAction: HeaderAction): GroupedTrendConfig => ({
  title: 'Ausgaben nach Empfänger',
  valueType: 'amount',
  columnNames: { group: 'Empfänger', value: 'Betrag', trend: 'Verlauf', change: 'Änderung' },
  entryColumnNames: { date: 'Datum', payee: 'Empfänger', amount: 'Betrag' },
  trendLabel: (group) => `Verlauf der Ausgaben bei ${group.name}, ${PERIOD_TEXT}`,
  // D-33: the main values of the line in one sentence, in whole euros (F-5).
  trendDescription: (group) =>
    `Niedrigster Monat ${formatWholeAmount(Math.min(...group.trend))}, höchster Monat ${formatWholeAmount(
      Math.max(...group.trend),
    )}, ${formatMonth(PERIOD_END)} ${formatWholeAmount(group.trend[group.trend.length - 1])}.`,
  texts: {
    singular: 'Empfänger',
    plural: 'Empfänger',
    searchPlaceholder: 'Empfänger durchsuchen',
    firstUse: {
      title: 'Noch keine Ausgaben',
      body: 'In den letzten 12 Monaten gibt es keine Ausgaben. Nach dem Import eines Kontoauszugs stehen die Ausgaben hier.',
      action: importAction,
    },
    noResults: {
      title: 'Keine Empfänger gefunden',
      body: 'Kein Empfänger passt zur Suche.',
    },
  },
});

/** The description of the catalog page: the period of the values (PG-1, D-7). */
export const EMPFAENGER_DESCRIPTION = `Summe der Ausgaben je Empfänger, ${PERIOD_TEXT}, mit der Änderung gegen die 12 Monate davor.`;
