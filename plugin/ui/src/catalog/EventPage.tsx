// Catalog page "Ereignis": EventDetailPage with ThresholdChart (PT-9) and demo data.
// EUI pages (CR-15, IM-1): see EventDetailPage.tsx and ThresholdChart.tsx;
// components/navigation/buttons/button/ (the action of the empty state).
// Rules: CR-6, F-1, F-5, F-8 (long date in running text), F-10 (all values through format.ts), D-7 (chart title), D-36 (labels).
import { EuiButtonEmpty, EuiDescriptionList } from '@elastic/eui';
import { EventDetailPage, OVERVIEW_TAB_ID } from '../event/EventDetailPage';
import { ThresholdChart } from '../event/ThresholdChart';
import { formatDate, formatLongDate, formatMonth, formatWholeAmount } from '../format';
import { DEMO_ACTUAL, DEMO_HISTORY, DEMO_OVERRUN_DATE, DEMO_PLAN, DEMO_SPENDING } from '../demo/event';

export const EVENT_HASH = '#ereignis';

/** The hash of a tab: the first tab has no own segment, so "#ereignis" opens it. */
export function eventTabHref(tabId: string): string {
  return tabId === OVERVIEW_TAB_ID ? EVENT_HASH : `${EVENT_HASH}/${tabId}`;
}

export function EventPage({
  subPath,
  withoutHistory = false,
}: {
  subPath?: string;
  /** Shows the empty state of the history (tests). */
  withoutHistory?: boolean;
}) {
  const month = formatMonth('2026-11');
  const overrun = formatWholeAmount(DEMO_ACTUAL - DEMO_PLAN);
  const markerLabel = `Plan überschritten am ${formatDate(DEMO_OVERRUN_DATE)}`;

  return (
    <EventDetailPage
      title={`Lebensmittel: ${overrun} über Plan im ${month}`}
      status={{ label: 'Über Plan', severity: 'warning' }}
      primaryAction={{ label: 'Plan anpassen', href: eventTabHref('plan') }}
      facts={[
        { title: 'Ist', description: formatWholeAmount(DEMO_ACTUAL) },
        { title: 'Plan', description: formatWholeAmount(DEMO_PLAN) },
        { title: 'Zeitraum', description: month },
      ]}
      chart={
        <ThresholdChart
          // D-7: each point is the sum up to its day, so the title says "Summe bis zum Tag".
          title={`Ausgaben für Lebensmittel in €, Summe bis zum Tag, ${month}`}
          description={`Die Summe der Ausgaben für Lebensmittel steigt im ${month} auf ${formatWholeAmount(
            DEMO_ACTUAL,
          )}. Sie liegt ab dem ${formatLongDate(DEMO_OVERRUN_DATE)} über dem Plan von ${formatWholeAmount(
            DEMO_PLAN,
          )}.`}
          actualLabel="Ist"
          planLabel="Plan"
          data={DEMO_SPENDING}
          threshold={DEMO_PLAN}
          bandLabel="Über Plan"
          bandExplanation={`Über Plan: schattierter Bereich über der Linie „Plan“ (${formatWholeAmount(DEMO_PLAN)})`}
          marker={{ date: DEMO_OVERRUN_DATE, label: markerLabel }}
        />
      }
      history={{
        title: 'Frühere Überschreitungen',
        columns: { period: 'Zeitraum', event: 'Ereignis', value: 'Über Plan' },
        texts: {
          singular: 'Überschreitung',
          plural: 'Überschreitungen',
          searchPlaceholder: 'Überschreitungen durchsuchen',
        },
        items: (withoutHistory ? [] : DEMO_HISTORY).map((item) => ({
          id: item.id,
          period: item.month,
          event: 'Lebensmittel über Plan',
          value: item.overrun,
        })),
        empty: {
          title: 'Keine früheren Überschreitungen',
          body: 'In keinem früheren Monat lagen die Ausgaben für Lebensmittel über dem Plan.',
          action: <EuiButtonEmpty href={eventTabHref('plan')}>Plan anzeigen</EuiButtonEmpty>,
        },
        noResults: { title: 'Keine Überschreitungen gefunden', body: 'Keine Überschreitung passt zur Suche.' },
      }}
      tabs={[
        {
          id: 'plan',
          label: 'Plan',
          content: (
            <EuiDescriptionList
              type="responsiveColumn"
              columnWidths={[1, 3]}
              listItems={[
                { title: 'Kategorie', description: 'Lebensmittel' },
                { title: 'Plan pro Monat', description: formatWholeAmount(DEMO_PLAN) },
                { title: 'Zeitraum', description: month },
              ]}
            />
          ),
        },
      ]}
      selectedTabId={subPath}
      tabHref={eventTabHref}
    />
  );
}
