// Catalog page "Zeitverlauf": four configurations of TimeChart (PT-12) with demo data in euro,
// after the four panels of the model REF-E5 (research.md, section "Model of TimeChart").
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/,
// components/layout/page-header/, components/layout/flex/; see TimeChart.tsx for the chart.
// Rules: PG-1 (title and a description of one sentence), D-1 and D-1a (one system), D-7 (titles
// with measure, unit, period and split), D-23 (value and average), D-27 (full and half width,
// horizontal format), D-33 (descriptions), D-36 (labels of bands, lines and markers), D-37
// (projected values), F-4, F-5, F-8 to F-10, F-13 (each text through format.ts).
import { EuiFlexGroup, EuiFlexItem, EuiPageTemplate, EuiSpacer } from '@elastic/eui';
import { TimeChart } from '../chart/TimeChart';
import {
  formatCount,
  formatLongDate,
  formatMonth,
  formatMonthRange,
  formatSignedAmount,
  formatWholeAmount,
} from '../format';
import {
  DEMO_BALANCE,
  DEMO_BALANCE_LOW,
  DEMO_EXPENSES,
  DEMO_FOOD_AVERAGE,
  DEMO_FOOD_DAILY,
  DEMO_LEISURE,
  DEMO_LEISURE_BUDGET,
  DEMO_MONTH_BUDGET,
  DEMO_OVERDRAFT_LIMIT,
  DEMO_OVERRUNS,
  DEMO_TODAY,
} from '../demo/zeitverlauf';

export const TIME_CHART_HASH = '#zeitverlauf';

/** The day after an ISO date: the first expected day. */
function nextDay(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

export function TimeChartPage(_: { subPath?: string }) {
  const balancePeriod = formatMonthRange(DEMO_BALANCE[0].date, DEMO_BALANCE[DEMO_BALANCE.length - 1].date);
  const booked = `Buchungen bis ${formatLongDate(DEMO_TODAY)}`;
  const limit = formatWholeAmount(DEMO_OVERDRAFT_LIMIT);
  const leisureOver = DEMO_LEISURE.filter((point) => point.value > DEMO_LEISURE_BUDGET).length;
  const largestOverrun = DEMO_EXPENSES.slice(0, -1).reduce((max, point) => (point.value > max.value ? point : max));

  return (
    <>
      <EuiPageTemplate.Header
        pageTitle="Zeitverlauf"
        description="Vier Diagramme über die Zeit mit einer Komponente, mit Testdaten eines Haushalts."
      />
      <EuiPageTemplate.Section>
        <TimeChart
          title={`Kontostand des Girokontos in € je Tag, ${balancePeriod}: gebucht und erwartet`}
          subtitle={booked}
          link={{ label: 'Buchungen ansehen', href: '#buchungen' }}
          description={`Der Kontostand sinkt bis ${formatMonth(DEMO_BALANCE_LOW.date)} auf ${formatWholeAmount(
            DEMO_BALANCE_LOW.value,
          )} und bleibt über dem Überziehungsrahmen von ${limit}.`}
          unit="day"
          series={[
            {
              id: 'balance',
              label: 'Gebucht',
              type: 'line',
              data: DEMO_BALANCE,
              projected: { from: nextDay(DEMO_TODAY), label: 'Erwartet' },
            },
          ]}
          bands={[{ side: 'below', threshold: DEMO_OVERDRAFT_LIMIT, label: `Unter dem Überziehungsrahmen (${limit})` }]}
          referenceLines={[
            { axis: 'value', value: 0, label: formatWholeAmount(0) },
            { axis: 'time', date: '2027-01-01', label: 'Jahreswechsel' },
          ]}
          markers={[{ date: DEMO_TODAY, label: 'Heute', icon: 'calendar' }]}
          explanation={`Die Fläche zeigt den Bereich unter dem Überziehungsrahmen (${limit}). „Heute“ trennt gebuchte und erwartete Werte.`}
          valueDomain={{ min: -1500, max: 3500 }}
        />
        <EuiSpacer size="l" />
        <EuiFlexGroup gutterSize="l">
          <EuiFlexItem>
            <TimeChart
              title={`Ausgaben für Lebensmittel in € je Tag, ${formatMonth('2026-11')}: Tageswert und Durchschnitt`}
              subtitle="Durchschnitt der letzten 7 Tage"
              link={{ label: 'Ereignis ansehen', href: '#ereignis' }}
              description={`Die Ausgaben für Lebensmittel schwanken zwischen ${formatWholeAmount(0)} und ${formatWholeAmount(
                72,
              )} am Tag. Der Durchschnitt der letzten 7 Tage steigt ab dem 16. November.`}
              unit="day"
              series={[
                { id: 'daily', label: 'Ausgaben je Tag', type: 'line', tone: 'light', hue: 0, data: DEMO_FOOD_DAILY },
                { id: 'average', label: 'Durchschnitt', type: 'line', tone: 'dark', hue: 0, data: DEMO_FOOD_AVERAGE },
              ]}
            />
          </EuiFlexItem>
          <EuiFlexItem>
            <TimeChart
              title={`Ausgaben für Freizeit in € je Monat, ${formatMonthRange('2026-01', '2026-11')}`}
              subtitle={`Budget ${formatWholeAmount(DEMO_LEISURE_BUDGET)} im Monat`}
              description={`Die Ausgaben für Freizeit liegen in ${formatCount(leisureOver)} von ${formatCount(
                DEMO_LEISURE.length,
              )} Monaten über dem Budget von ${formatWholeAmount(DEMO_LEISURE_BUDGET)}.`}
              unit="month"
              series={[{ id: 'leisure', label: 'Ausgegeben', type: 'line', data: DEMO_LEISURE }]}
              referenceLines={[{ axis: 'value', value: DEMO_LEISURE_BUDGET, label: 'Budget' }]}
              valueDomain={{ min: 0, max: 250 }}
            />
          </EuiFlexItem>
        </EuiFlexGroup>
        <EuiSpacer size="l" />
        <TimeChart
          title="Ausgaben in € je Monat, 2026: ausgegeben, erwartet und Budget"
          subtitle={booked}
          link={{ label: 'Unterschiede ansehen', href: '#ereignis' }}
          description={`Ausgaben je Monat 2026 gegen das Budget von ${formatWholeAmount(DEMO_MONTH_BUDGET)}. ${formatCount(
            DEMO_OVERRUNS.length,
          )} Monate liegen über dem Budget, am meisten der ${formatMonth(largestOverrun.date)} mit ${formatSignedAmount(
            largestOverrun.value - DEMO_MONTH_BUDGET,
          )}.`}
          unit="month"
          series={[
            {
              id: 'expenses',
              label: 'Ausgegeben',
              // C-4: bars with a reason. The catalog shows here the only example of projected
              // bars with a texture (D-35, D-37).
              type: 'bar',
              data: DEMO_EXPENSES,
              projected: { from: DEMO_TODAY.slice(0, 7), label: 'Erwartet bis Monatsende' },
            },
            {
              id: 'budget',
              label: 'Budget',
              type: 'dashedLine',
              tone: 'neutral',
              data: DEMO_EXPENSES.map((point) => ({ date: point.date, value: DEMO_MONTH_BUDGET })),
            },
          ]}
          markers={DEMO_OVERRUNS.map((overrun) => ({
            date: overrun.month,
            label: `Über Budget im ${formatMonth(overrun.month)}`,
            icon: 'warning',
            count: `${formatCount(overrun.categories)} Kategorien`,
          }))}
          valueDomain={{ min: 0, max: 3000 }}
        />
      </EuiPageTemplate.Section>
    </>
  );
}
