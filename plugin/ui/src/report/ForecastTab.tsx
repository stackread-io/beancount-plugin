// Tab "Prognose" of the page "Bericht": the control of the horizon for the balance chart, and the
// lists "Kommende Zahlungen" (PT-4) and "Variable Ausgaben laut Budget" through ListTable (PT-10).
// EUI pages (read December 2026, CR-15, IM-1): components/navigation/buttons/group/ (options API
// for a single selection; `legend` is required and visibly hidden; each option has a unique id;
// no `color`), components/tables/basic/ (ListTable: `nameTooltip` for the help of a column),
// components/display/tooltip/ (short plain text), components/display/badge/ and
// components/display/health/ (status through ListTable), components/display/empty-prompt/.
// Rules: PG-3 (the view and the horizon are in the hash), FL-8 and C-31 (the horizon is in the panel
// of the chart, exception Q7 of spec #73; the ranges "Nächste 3 Monate", "Nächste 6 Monate" and
// "Nächste 12 Monate"), F-7 (no-break space in "Nächste 3 Monate"), PG-4 and PG-9 (planned
// payments by date, the soonest first), F-3 (a list of both directions: outflows with "−"), F-5
// (2 decimal places for a payment and "Kontostand danach", whole euros for the sums of a month),
// F-8 (date "07.12.2026"), F-10 (month with its year), CR-13 and HS-1 to HS-5 with HS-9 (statuses
// through StatusConfig as badges; HS-3: a tooltip on "Fällig" and "Überfällig"), H-4 to H-6 (help of "In der Prognose"), ST-1 and ST-2 (empty
// states without a button: the schedules change only in the chat), V-11 and the glossary
// (Empfänger, Kategorie, Budget).
import { useMemo } from 'react';
import { EuiButtonGroup, EuiEmptyPrompt, EuiSpacer } from '@elastic/eui';
import { NBSP, formatMonth } from '../format';
import { ListTable } from '../list/ListTable';
import type { ListConfig } from '../list/types';
import { HORIZONS, hasForecast, type Horizon, type UpcomingPayment, type VariableMonth } from './forecast';
import type { Book } from './types';

/** The two views of the tab. The id is the part of the hash (PG-3). */
export const FORECAST_VIEWS = [
  { id: 'zahlungen', label: 'Kommende Zahlungen' },
  { id: 'variabel', label: 'Variable Ausgaben laut Budget' },
] as const;

export type ForecastViewId = (typeof FORECAST_VIEWS)[number]['id'];
export const DEFAULT_FORECAST_VIEW: ForecastViewId = 'zahlungen';

/** "Nächste 3 Monate" with a no-break space: the ranges of a forecast (FL-8, F-7). */
export const horizonLabel = (months: Horizon): string => `Nächste ${months}${NBSP}Monate`;

/**
 * The control of the horizon (FL-8). Put it into the panel of the balance chart: it sets the
 * period of the chart and of the list of payments.
 */
export function HorizonControl({ months, onChange }: { months: Horizon; onChange: (months: Horizon) => void }) {
  return (
    <EuiButtonGroup
      legend="Zeitraum der Prognose"
      options={HORIZONS.map((value) => ({ id: `horizon-${value}`, label: horizonLabel(value) }))}
      idSelected={`horizon-${months}`}
      onChange={(id) => onChange(Number(id.replace('horizon-', '')) as Horizon)}
    />
  );
}

type PaymentRow = UpcomingPayment;

function paymentsConfig(months: Horizon): ListConfig<PaymentRow> {
  return {
    title: 'Kommende Zahlungen',
    itemId: 'id',
    texts: {
      singular: 'Zahlung',
      plural: 'Zahlungen',
      searchPlaceholder: 'Zahlungen durchsuchen',
      firstUse: {
        title: 'Keine kommenden Zahlungen',
        body: `In den nächsten ${months}${NBSP}Monaten ist keine Zahlung geplant.`,
      },
      noResults: { title: 'Keine Zahlungen gefunden', body: 'Keine Zahlung passt zum Filter.' },
    },
    columns: [
      { field: 'date', name: 'Datum', type: 'date' },
      { field: 'payee', name: 'Empfänger', type: 'text', widthEm: 12 },
      { field: 'category', name: 'Kategorie', type: 'text', widthEm: 12 },
      { field: 'amount', name: 'Betrag', type: 'amount' },
      { field: 'status', name: 'Status', type: 'status' },
      // The balance after a payment depends on the order by date, so the column does not sort.
      { field: 'balanceAfter', name: 'Kontostand danach', type: 'amount', sortable: false },
    ],
    searchFields: ['payee', 'category'],
    filters: [{ field: 'status', label: 'Status' }],
    status: {
      field: 'status',
      display: 'badge',
      values: {
        // HS-3: the tooltip tells where the user repairs the object.
        overdue: {
          label: 'Überfällig',
          severity: 'danger',
          tooltip: 'Überfällig. Keine Buchung passt zu dieser Zahlung. Importiere im Chat den Kontoauszug.',
        },
        due: {
          label: 'Fällig',
          severity: 'warning',
          tooltip: 'Fällig. Die Zahlung kommt in den nächsten 7 Tagen. Prüfe den Kontostand danach.',
        },
        planned: { label: 'Geplant', severity: 'neutral' },
        paid: { label: 'Bezahlt', severity: 'good' },
      },
    },
    // PG-9: planned items by date, the soonest first.
    defaultSort: { field: 'date', direction: 'asc' },
  };
}

interface VariableRow extends VariableMonth {
  /** "Dezember 2026" (F-10). */
  label: string;
}

// The months have a natural order, so no column sorts (PG-9).
const VARIABLE_CONFIG: ListConfig<VariableRow> = {
  title: 'Variable Ausgaben laut Budget',
  itemId: 'month',
  texts: {
    singular: 'Monat',
    plural: 'Monate',
    pluralDative: 'Monaten',
    searchPlaceholder: 'Monate durchsuchen',
    firstUse: {
      title: 'Keine variablen Ausgaben',
      body: 'Die Prognose hat keinen Monat für variable Ausgaben.',
    },
    noResults: { title: 'Keine Monate gefunden', body: 'Kein Monat passt zur Suche.' },
  },
  columns: [
    { field: 'label', name: 'Monat', type: 'text', widthEm: 10, sortable: false },
    { field: 'budget', name: 'Budget', type: 'wholeAmount', sortable: false },
    { field: 'spent', name: 'Schon ausgegeben', type: 'wholeAmount', sortable: false },
    {
      field: 'inForecast',
      name: 'In der Prognose',
      type: 'wholeAmount',
      sortable: false,
      help: 'In der Prognose: das Budget minus die schon gebuchten Ausgaben des Monats. Die Prognose verteilt den Betrag gleichmäßig auf die restlichen Tage.',
    },
  ],
  searchFields: ['label'],
};

export interface ForecastTabProps {
  book: Book;
  view: ForecastViewId;
  months: Horizon;
  /** The result of `upcomingPayments()` for the book and the horizon. */
  payments: UpcomingPayment[];
  /** The result of `variableBudget()` for the book and the horizon. */
  variable: VariableMonth[];
  onViewChange: (view: ForecastViewId) => void;
  /**
   * The search text of the list of the view (PG-3: the page keeps it in the hash). Give it together
   * with `onQueryChange`. Without it, ListTable keeps the search text itself.
   */
  query?: string;
  onQueryChange?: (query: string) => void;
}

export function ForecastTab({ book, view, months, payments, variable, onViewChange, query, onQueryChange }: ForecastTabProps) {
  const config = useMemo(() => paymentsConfig(months), [months]);
  const variableRows = useMemo(
    () => variable.map((item): VariableRow => ({ ...item, label: formatMonth(item.month) })),
    [variable],
  );

  // A book whose `today` is not in its year has no forecast: the control of the view has no
  // content to switch.
  if (!hasForecast(book)) {
    return (
      <EuiEmptyPrompt
        title={<h2>Keine Prognose für {book.year}</h2>}
        body={<p>Die Prognose gibt es nur für das laufende Jahr.</p>}
      />
    );
  }

  return (
    <>
      <EuiButtonGroup
        legend="Ansicht der Prognose"
        options={FORECAST_VIEWS.map((item) => ({ id: item.id, label: item.label }))}
        idSelected={view}
        onChange={(id) => onViewChange(id as ForecastViewId)}
      />
      <EuiSpacer size="m" />
      {view === 'zahlungen' ? (
        <ListTable key="zahlungen" config={config} items={payments} query={query} onQueryChange={onQueryChange} />
      ) : (
        <ListTable key="variabel" config={VARIABLE_CONFIG} items={variableRows} query={query} onQueryChange={onQueryChange} />
      )}
    </>
  );
}
