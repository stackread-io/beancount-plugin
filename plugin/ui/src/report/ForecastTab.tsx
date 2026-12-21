// Tab "Forecast" of the page "Bericht": the control of the horizon for the balance chart, and the
// lists "Kommende Zahlungen" (PT-4) and "Variable Ausgaben laut Budget" through ListTable (PT-10).
// EUI pages (read December 2026, CR-15, IM-1): components/navigation/buttons/group/ (children API
// of EUI 124.0.0: `variant="selection"` and `type="single"`; `legend` is required and is the
// accessible name; one EuiButton child with an id that is unique on the page for each option;
// `idSelected`, `onChange(id)`; no deprecated `options`, `color` or `name`),
// components/tables/basic/ (ListTable: `nameTooltip` for the help of a column),
// components/display/tooltip/ (short plain text), components/display/badge/ and
// components/display/health/ (status through ListTable), components/display/empty-prompt/.
// Rules: PG-3 (the view and the horizon are in the hash), FL-8 and C-31 (the horizon is in the panel
// of the chart, exception Q7 of spec #73; the ranges "Nächste 3 Monate", "Nächste 6 Monate" and
// "Nächste 12 Monate"), F-7 (no-break space in "Nächste 3 Monate"), PG-4 and PG-9 (planned
// payments by date, the soonest first), F-3 (a list of both directions: outflows with "−"), F-5
// (2 decimal places for a payment and "Kontostand danach", whole euros for the sums of a month),
// F-8 (date "07.12.2026"), F-10 (month with its year), CR-13 and HS-1 to HS-5 with HS-9 (statuses
// through StatusConfig as badges; HS-3: a tooltip on "Fällig" and "Überfällig"), H-4 to H-6 (help of "Im Forecast"), ST-1 and ST-2 (empty
// states without a button: the schedules change only in the chat), V-11 and the glossary
// (Empfänger, Kategorie, Budget).
import { useMemo } from 'react';
import { EuiButton, EuiButtonGroup, EuiEmptyPrompt, EuiSpacer } from '@elastic/eui';
import { NBSP, formatMonth } from '../format';
import { protoVariant, TERMS, TERMS_LINK, tooltipOf } from '../help/terms';
import { ListTable } from '../list/ListTable';
import type { ListConfig } from '../list/types';
import { PAYMENT_STATUS_VALUES } from './paymentStatus';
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

// The children API of EuiButtonGroup puts the id of each button into the DOM, so each id is
// unique on the page.
const HORIZON_ID_PREFIX = 'reportForecastHorizon-';
const VIEW_ID_PREFIX = 'reportForecastView-';

/**
 * The control of the horizon (FL-8). Put it into the panel of the balance chart: it sets the
 * period of the chart and of the list of payments.
 */
export function HorizonControl({ months, onChange }: { months: Horizon; onChange: (months: Horizon) => void }) {
  return (
    <EuiButtonGroup
      legend="Zeitraum des Forecasts"
      variant="selection"
      type="single"
      idSelected={`${HORIZON_ID_PREFIX}${months}`}
      onChange={(id) => onChange(Number(id.slice(HORIZON_ID_PREFIX.length)) as Horizon)}
    >
      {HORIZONS.map((value) => (
        <EuiButton key={value} id={`${HORIZON_ID_PREFIX}${value}`}>
          {horizonLabel(value)}
        </EuiButton>
      ))}
    </EuiButtonGroup>
  );
}

type PaymentRow = UpcomingPayment;

export function paymentsConfig(months: Horizon): ListConfig<PaymentRow> {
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
      // PROTOTYPE of spec #450: a table with one term has a tooltip in both variants (H-4).
      { field: 'balanceAfter', name: 'Kontostand danach', type: 'amount', sortable: false, help: tooltipOf(TERMS.balanceAfter) },
    ],
    searchFields: ['payee', 'category'],
    filters: [{ field: 'status', label: 'Status' }],
    status: {
      field: 'status',
      display: 'badge',
      // The same objects as on the page "Daueraufträge" (V-11, src/report/paymentStatus.ts).
      values: PAYMENT_STATUS_VALUES,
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
const TIPS = protoVariant() === 'B';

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
      body: 'Der Forecast hat keinen Monat für variable Ausgaben.',
    },
    noResults: { title: 'Keine Monate gefunden', body: 'Kein Monat passt zur Suche.' },
  },
  columns: [
    { field: 'label', name: 'Monat', type: 'text', widthEm: 10, sortable: false },
    // PROTOTYPE of spec #450. Variant B: one tooltip for each term. Variant A: the legend.
    { field: 'budget', name: 'Budget', type: 'wholeAmount', sortable: false, ...(TIPS ? { help: tooltipOf(TERMS.budgetVariable) } : {}) },
    { field: 'spent', name: 'Schon ausgegeben', type: 'wholeAmount', sortable: false, ...(TIPS ? { help: tooltipOf(TERMS.alreadySpent) } : {}) },
    { field: 'inForecast', name: 'Im Forecast', type: 'wholeAmount', sortable: false, ...(TIPS ? { help: tooltipOf(TERMS.inForecast) } : {}) },
  ],
  ...(TIPS ? {} : { terms: { label: TERMS_LINK, items: [TERMS.budgetVariable, TERMS.alreadySpent, TERMS.inForecast] } }),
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
      // PG-17, PG-20: the first heading in a tab is h2, 16 px in the panel of the tabs.
      <EuiEmptyPrompt
        titleSize="xs"
        title={<h2>Kein Forecast für {book.year}</h2>}
        body={<p>Den Forecast gibt es nur für das laufende Jahr.</p>}
      />
    );
  }

  return (
    <>
      <EuiButtonGroup
        legend="Ansicht des Forecasts"
        variant="selection"
        type="single"
        idSelected={`${VIEW_ID_PREFIX}${view}`}
        onChange={(id) => onViewChange(id.slice(VIEW_ID_PREFIX.length) as ForecastViewId)}
      >
        {FORECAST_VIEWS.map((item) => (
          <EuiButton key={item.id} id={`${VIEW_ID_PREFIX}${item.id}`}>
            {item.label}
          </EuiButton>
        ))}
      </EuiButtonGroup>
      <EuiSpacer size="m" />
      {view === 'zahlungen' ? (
        <ListTable key="zahlungen" config={config} items={payments} query={query} onQueryChange={onQueryChange} />
      ) : (
        <ListTable key="variabel" config={VARIABLE_CONFIG} items={variableRows} query={query} onQueryChange={onQueryChange} />
      )}
    </>
  );
}
