import { StrictMode } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { EuiProvider } from '@elastic/eui';
import { stubChartSize } from '../test/chartSize';
import { TimeChart, legendEntries, type TimeChartProps } from './TimeChart';

stubChartSize();

const TITLE = 'Kontostand des Girokontos in € je Tag, Oktober 2026–März 2027: gebucht und erwartet';
const DESCRIPTION = 'Der Kontostand sinkt bis März 2027 auf −786 € und bleibt über dem Überziehungsrahmen.';

const DAYS = [
  { date: '2026-12-10', value: 400 },
  { date: '2026-12-11', value: 350 },
  { date: '2026-12-12', value: 300 },
  { date: '2026-12-13', value: -200 },
  { date: '2026-12-14', value: -700 },
];

function renderChart(props: Partial<TimeChartProps> = {}) {
  return render(
    <EuiProvider colorMode="light">
      <TimeChart
        title={TITLE}
        description={DESCRIPTION}
        unit="day"
        series={[{ id: 'balance', label: 'Gebucht', type: 'line', data: DAYS }]}
        {...props}
      />
    </EuiProvider>,
  );
}

function legend() {
  return screen.queryByRole('list', { name: 'Legende' });
}

describe('TimeChart', () => {
  it('shows the title as a heading of the given level, the subtitle and the link (D-6a, D-7, D-32)', () => {
    renderChart({
      titleLevel: 3,
      subtitle: 'Buchungen bis 12. Dezember 2026',
      link: { label: 'Buchungen ansehen', href: '#buchungen' },
    });
    expect(screen.getByRole('heading', { name: TITLE, level: 3 })).toBeInTheDocument();
    expect(screen.getByText('Buchungen bis 12. Dezember 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buchungen ansehen' })).toHaveAttribute('href', '#buchungen');
  });

  it('gives the chart its title as accessible name and its main message as description (D-31, D-33)', () => {
    const { container } = renderChart();
    const title = screen.getByRole('heading', { name: TITLE, level: 2 });
    const chart = container.querySelector(`[aria-labelledby="${title.id}"]`);
    expect(chart).not.toBeNull();
    expect(chart).toHaveAccessibleName(TITLE);
    expect(chart).toHaveAccessibleDescription(DESCRIPTION);
  });

  it('renders each series type and a projected part, and names each in the legend (D-24, D-37)', () => {
    const { container } = renderChart({
      unit: 'month',
      series: [
        {
          id: 'expenses',
          label: 'Ausgegeben',
          type: 'bar',
          data: [
            { date: '2026-10', value: 2800 },
            { date: '2026-11', value: 2470 },
            { date: '2026-12', value: 2520 },
          ],
          projected: { from: '2026-12', label: 'Erwartet bis Monatsende' },
        },
        { id: 'average', label: 'Durchschnitt', type: 'line', tone: 'dark', data: [{ date: '2026-10', value: 2500 }] },
        { id: 'budget', label: 'Budget', type: 'dashedLine', tone: 'neutral', data: [{ date: '2026-10', value: 2400 }] },
      ],
    });
    const items = within(legend()!).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Ausgegeben',
      'Erwartet bis Monatsende',
      'Durchschnitt',
      'Budget',
    ]);
    // The legend shows the line style and the texture, not only the color (CR-4).
    expect(items[1].querySelector('pattern')).not.toBeNull();
    expect(items[3].querySelector('line')).toHaveAttribute('stroke-dasharray', '4 2');
    expect(items[2].querySelector('line')).not.toHaveAttribute('stroke-dasharray');
    // The chart has a bar chart and a line chart.
    expect(container.querySelector('.echChart')).toHaveTextContent(/bar and line chart/i);
  });

  it('shows the label of a band above and of a band below in the text line (D-36, CR-4)', () => {
    renderChart({
      bands: [
        { side: 'above', threshold: 300, label: 'Über Plan' },
        { side: 'below', threshold: -1000, from: '2026-12-12', label: 'Unter dem Überziehungsrahmen (−1.000 €)' },
      ],
    });
    expect(screen.getByText('Über Plan')).toBeInTheDocument();
    expect(screen.getByText('Unter dem Überziehungsrahmen (−1.000 €)')).toBeInTheDocument();
  });

  it('shows the explanation in place of the band labels', () => {
    renderChart({
      bands: [{ side: 'below', threshold: -1000, label: 'Unter dem Überziehungsrahmen' }],
      explanation: 'Die Fläche zeigt den Bereich unter dem Überziehungsrahmen (−1.000 €).',
    });
    expect(screen.getByText('Die Fläche zeigt den Bereich unter dem Überziehungsrahmen (−1.000 €).')).toBeInTheDocument();
    expect(screen.queryByText('Unter dem Überziehungsrahmen')).toBeNull();
  });

  it('shows the label of each reference line at the line (D-36)', () => {
    renderChart({
      referenceLines: [
        { axis: 'value', value: 0, label: '0 €' },
        { axis: 'time', date: '2026-12-13', label: 'Jahreswechsel' },
      ],
    });
    expect(screen.getByText('0 €')).toBeInTheDocument();
    expect(screen.getByText('Jahreswechsel')).toBeInTheDocument();
  });

  it('puts the label of a date line before or after the line, so that near labels do not overlap', () => {
    renderChart({
      referenceLines: [
        { axis: 'time', date: '2026-12-12', label: 'Heute', labelAlign: 'end' },
        { axis: 'time', date: '2026-12-13', label: 'Jahreswechsel', labelAlign: 'start' },
      ],
    });
    expect(screen.getByText('Heute').closest('.euiText')).toHaveStyle({ transform: 'translateX(calc(-50% - 4px))' });
    expect(screen.getByText('Jahreswechsel').closest('.euiText')).toHaveStyle({ transform: 'translateX(calc(50% + 4px))' });
  });

  it('shows a control of the chart in its header (FL-8)', () => {
    renderChart({ control: <button type="button">3 Monate</button> });
    const panel = screen.getByRole('heading', { name: TITLE }).closest('.euiPanel')!;
    expect(within(panel as HTMLElement).getByRole('button', { name: '3 Monate' })).toBeInTheDocument();
  });

  it('shows the label of a marker and its count as text, not as a colored badge (D-36, A-10)', () => {
    renderChart({
      markers: [
        { date: '2026-12-12', label: 'Heute', icon: 'calendar' },
        { date: '2026-12-14', label: 'Über Plan am 14.12.2026', count: '8 Überschreitungen' },
      ],
    });
    // The label is above the plot and in the text line under the chart.
    expect(screen.getAllByText('Heute')).toHaveLength(2);
    // Above the plot, the count replaces the label. The text line has both.
    expect(screen.getByText('8 Überschreitungen')).toBeInTheDocument();
    expect(screen.getByText(/Über Plan am 14\.12\.2026: 8 Überschreitungen/)).toBeInTheDocument();
  });

  it('shows no legend for 1 series (D-17)', () => {
    renderChart();
    expect(legend()).toBeNull();
  });

  it('shows the legend under the chart for 2 series (D-17, D-29)', () => {
    const { container } = renderChart({
      series: [
        { id: 'daily', label: 'Ausgaben je Tag', type: 'line', tone: 'light', hue: 0, data: DAYS },
        { id: 'average', label: 'Durchschnitt', type: 'line', tone: 'dark', hue: 0, data: DAYS },
      ],
    });
    const list = legend();
    expect(list).not.toBeNull();
    expect(within(list!).getAllByRole('listitem')).toHaveLength(2);
    // The legend comes after the chart in the document order, so it is under the chart.
    const chart = container.querySelector('.echChart')!;
    expect(chart.compareDocumentPosition(list!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The legend of the library is off.
    expect(container.querySelector('.echLegend')).toBeNull();
  });

  it('counts a projected part as a legend entry', () => {
    expect(
      legendEntries([{ id: 'a', label: 'Gebucht', type: 'line', data: [], projected: { from: '2026-12-13', label: 'Erwartet' } }]),
    ).toEqual(['Gebucht', 'Erwartet']);
  });

  it('puts the chart into a panel, or not with panel={false}', () => {
    const { container, unmount } = renderChart();
    expect(container.querySelector('.euiPanel')).not.toBeNull();
    unmount();
    const second = renderChart({ panel: false });
    expect(second.container.querySelector('.euiPanel')).toBeNull();
  });

  it('draws new series after a change of the series, also in StrictMode (ticket #205)', () => {
    const chartOf = (ids: string[]) => (
      <StrictMode>
        <EuiProvider colorMode="light">
          <TimeChart
            title={TITLE}
            description={DESCRIPTION}
            unit="day"
            series={ids.map((id) => ({ id, label: id, type: 'line' as const, data: DAYS }))}
          />
        </EuiProvider>
      </StrictMode>
    );
    const { container, rerender } = render(chartOf(['Fixkosten', 'Variabel']));
    // The chart has parsed its specs: it renders the canvas and the summary of the chart type.
    expect(container.querySelector('.echChart canvas')).not.toBeNull();
    rerender(chartOf(['Lebensmittel', 'Urlaub', 'Auto']));
    expect(container.querySelector('.echChart canvas')).not.toBeNull();
    expect(container.querySelector('.echChart')).toHaveTextContent(/line chart/i);
    rerender(chartOf(['Lebensmittel']));
    expect(container.querySelector('.echChart canvas')).not.toBeNull();
    // The same series with other values keep the chart: it does not mount again.
    const chart = container.querySelector('.echChart');
    rerender(chartOf(['Lebensmittel']));
    expect(container.querySelector('.echChart')).toBe(chart);
  });
});
