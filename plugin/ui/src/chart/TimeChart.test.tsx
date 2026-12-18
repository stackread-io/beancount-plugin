import { StrictMode } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { EuiProvider, useEuiTheme, type EuiThemeColorModeStandard, type EuiThemeComputed } from '@elastic/eui';
import { DARK_THEME, LIGHT_THEME } from '@elastic/charts';
import { stubChartSize } from '../test/chartSize';
import { contrastRatio } from '../test/contrast';
import {
  SERIES_CONTRAST,
  TimeChart,
  dayAxisTickFormat,
  dayAxisTicks,
  drawOrder,
  legendEntries,
  lineStyle,
  seriesParts,
  seriesColor,
  seriesHues,
  yearMarks,
  type SeriesColorTheme,
  type SeriesTone,
  type TimeChartProps,
  type TimeSeries,
} from './TimeChart';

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
    // The label does not wrap: an EUI utility class, not custom CSS (IM-2).
    expect(screen.getByText('Heute').closest('.euiText')).toHaveClass('eui-textNoWrap');
    expect(screen.getByText('Jahreswechsel').closest('.euiText')).toHaveClass('eui-textNoWrap');
  });

  it('gives the chart its height with the size prop of Chart (D-27, IM-2)', () => {
    const { container } = renderChart({ height: 320 });
    expect(container.querySelector('.echChart')).toHaveStyle({ height: '320px', width: '100%' });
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

const SPENT: TimeSeries = {
  id: 'spent',
  label: 'Ausgegeben',
  data: [
    { date: '2026-10', value: 2800 },
    { date: '2026-11', value: 2470 },
    { date: '2026-12', value: 2600 },
  ],
  projected: { from: '2026-12', label: 'Erwartet bis Monatsende' },
};

describe('the projected line and the rollover (D-37, D-38, ticket #273)', () => {
  it('draws a series without type as a line chart (C-4)', () => {
    const { container } = renderChart({ series: [{ id: 'balance', label: 'Gebucht', data: DAYS }] });
    expect(container.querySelector('.echChart')).toHaveTextContent(/line chart/i);
    expect(container.querySelector('.echChart')).not.toHaveTextContent(/bar/i);
  });

  it('connects the actual and the projected part with a joint that has no tooltip', () => {
    const parts = seriesParts(SPENT);
    expect(parts.map((part) => [part.id, part.inTooltip])).toEqual([
      ['spent', true],
      ['spent-projected', true],
      ['spent-joint', false],
    ]);
    expect(parts[2].points.map((point) => point.date)).toEqual(['2026-11', '2026-12']);
  });

  it('shows no projected value at the last actual date, and the projected value at the first projected date', () => {
    // The library shows a part in the tooltip when the part has a point at the date and its
    // filterSeriesInTooltip returns true (TimeChartSpecs.test.tsx).
    const shown = (date: string) =>
      seriesParts(SPENT)
        .filter((part) => part.inTooltip && part.points.some((point) => point.date === date))
        .map((part) => part.name);
    expect(shown('2026-11')).toEqual(['Ausgegeben']);
    expect(shown('2026-12')).toEqual(['Erwartet bis Monatsende']);
  });

  it('shows the point of a projected part with one point and no actual point', () => {
    const january: TimeSeries = { ...SPENT, data: [{ date: '2027-01', value: 900 }], projected: { from: '2027-01', label: 'Erwartet bis Monatsende' } };
    const parts = seriesParts(january);
    expect(parts.map((part) => part.id)).toEqual(['spent', 'spent-projected']);
    expect(lineStyle(january, parts[1], parts).points).toBe('always');
    // With a joint, the projected part is a dashed line without points.
    const linked = seriesParts(SPENT);
    expect(lineStyle(SPENT, linked[1], linked).points).toBe('never');
    expect(lineStyle(SPENT, linked[1], linked).dashed).toBe(true);
  });

  it('draws a bar series without a joint', () => {
    expect(seriesParts({ ...SPENT, type: 'bar' }).map((part) => part.id)).toEqual(['spent', 'spent-projected']);
  });

  it('draws a budget as a step line of 2.5 px after the other series (D-23)', () => {
    const budget: TimeSeries = { id: 'budget', label: 'Budget', type: 'dashedLine', tone: 'neutral', data: SPENT.data };
    const [part] = seriesParts(budget);
    expect(lineStyle(budget, part, [part])).toEqual({ step: true, strokeWidth: 2.5, dashed: true, points: 'never' });
    const [actual] = seriesParts({ ...SPENT, projected: undefined });
    expect(lineStyle(SPENT, actual, [actual])).toEqual({ step: false, strokeWidth: 2, dashed: false, points: 'theme' });
    expect(drawOrder([budget, SPENT, { ...SPENT, id: 'average', tone: 'dark' }])).toEqual([1, 2, 0]);
  });
});

/** One value for each month from `from`, for `count` months. */
function monthSeries(from: string, count: number): TimeSeries[] {
  const start = Number(from.slice(0, 4)) * 12 + Number(from.slice(5, 7)) - 1;
  const data = Array.from({ length: count }, (_, index) => {
    const month = start + index;
    return { date: `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}`, value: 100 * (count - index) };
  });
  return [{ id: 'debt', label: 'Kredit', type: 'line', data }];
}

describe('the second level of a time axis (D-12, review R8, #120)', () => {
  it('has one mark for each year of a period of more than 12 months, at its first month', () => {
    // Dezember 2026 to Dezember 2028: the first year has 1 month and no mark of its own.
    expect(yearMarks(monthSeries('2026-12', 25))).toEqual([
      { year: 2027, date: '2027-01' },
      { year: 2028, date: '2028-01' },
    ]);
  });

  it('marks the first year when it has 3 months or more', () => {
    expect(yearMarks(monthSeries('2026-10', 6))).toEqual([
      { year: 2026, date: '2026-10' },
      { year: 2027, date: '2027-01' },
    ]);
  });

  it('has no mark for one calendar year: the title names the year (D-14)', () => {
    expect(yearMarks(monthSeries('2026-01', 12))).toEqual([]);
    expect(yearMarks([])).toEqual([]);
  });

  it('marks the first day of each year on a day axis (#120)', () => {
    const days = (from: string, to: string) => {
      const data = [];
      for (let time = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8)); ; time += 86_400_000) {
        const date = new Date(time).toISOString().slice(0, 10);
        data.push({ date, value: 0 });
        if (date === to) break;
      }
      return [{ id: 'balance', label: 'Gebucht', type: 'line' as const, data }];
    };
    // The first year starts in the middle of October: its mark is at its first day.
    expect(yearMarks(days('2026-10-15', '2027-03-31'))).toEqual([
      { year: 2026, date: '2026-10-15' },
      { year: 2027, date: '2027-01-01' },
    ]);
    expect(yearMarks([{ id: 'balance', label: 'Gebucht', type: 'line', data: DAYS }])).toEqual([]);
  });

  it('renders a chart with year marks on each axis', () => {
    // jsdom has no canvas: the chart gets the marks as annotations, and the function above is their source.
    const month = renderChart({ unit: 'month', series: monthSeries('2026-12', 25) });
    expect(month.container.querySelector('.echChart')).not.toBeNull();
    month.unmount();
    const day = renderChart({ unit: 'day', series: monthSeries('2026-12', 25) });
    expect(day.container.querySelector('.echChart')).not.toBeNull();
  });
});

describe('the ticks of a day axis (F-9, D-12, #120)', () => {
  const line = (dates: string[]) => [{ id: 'a', label: 'A', type: 'line' as const, data: dates.map((date) => ({ date, value: 0 })) }];

  it('asks for one tick for each month of a period of about 2 months or more', () => {
    expect(dayAxisTicks(line(['2026-01-01', '2026-07-15', '2027-06-30']))).toEqual({ count: 18 });
    expect(dayAxisTicks(line(['2026-10-15', '2026-12-13']))).toEqual({ count: 3 });
  });

  it('leaves the days to the library for a shorter period, also across the end of a month', () => {
    expect(dayAxisTicks(line(['2026-11-25', '2026-12-09']))).toEqual({});
    expect(dayAxisTicks(line(['2026-10-15', '2026-12-12']))).toEqual({});
  });

  it('writes the month names over a long period and the days over a short period', () => {
    const march = Date.UTC(2027, 2, 1);
    const day = Date.UTC(2026, 10, 8);
    expect(dayAxisTickFormat(dayAxisTicks(line(['2026-01-01', '2027-06-30'])))(march)).toBe('März');
    expect(dayAxisTickFormat(dayAxisTicks(line(['2026-11-01', '2026-11-21'])))(day)).toBe('08.11.');
  });

  it('has no tick count in one month and without data', () => {
    expect(dayAxisTicks(line(['2026-11-01', '2026-11-30']))).toEqual({});
    expect(dayAxisTicks([])).toEqual({});
  });
});

const MODES = [
  { name: 'light', colorMode: 'light', highContrast: false },
  { name: 'dark', colorMode: 'dark', highContrast: false },
  { name: 'light high contrast', colorMode: 'light', highContrast: true },
  { name: 'dark high contrast', colorMode: 'dark', highContrast: true },
] as const;
const TONES: SeriesTone[] = ['normal', 'light', 'dark', 'neutral'];

/** The colors that TimeChart gives `seriesColor()` in a display mode. */
function colorTheme(mode: (typeof MODES)[number]): SeriesColorTheme {
  let theme: EuiThemeComputed | undefined;
  let colorMode: EuiThemeColorModeStandard | undefined;
  function Probe() {
    ({ euiTheme: theme, colorMode } = useEuiTheme());
    return null;
  }
  const { unmount } = render(
    <EuiProvider colorMode={mode.colorMode} highContrastMode={mode.highContrast}>
      <Probe />
    </EuiProvider>,
  );
  unmount();
  return {
    colorMode: colorMode!,
    palette: (colorMode === 'DARK' ? DARK_THEME : LIGHT_THEME).colors.vizColors ?? [],
    background: theme!.colors.backgroundBasePlain,
    neutral: theme!.colors.darkShade,
    fallback: theme!.colors.primary,
  };
}

describe.each(MODES)('colors of the series in the $name mode (PG-12, PG-14, D-20, review R7)', (mode) => {
  it('uses the theme of the display mode', () => {
    const theme = colorTheme(mode);
    expect(theme.colorMode).toBe(mode.colorMode === 'dark' ? 'DARK' : 'LIGHT');
    expect(seriesHues(theme.palette)).toHaveLength(5);
  });

  it('gives each of the 5 series a contrast of 3:1 on the panel, in each tone', () => {
    const theme = colorTheme(mode);
    for (const tone of TONES) {
      for (let index = 0; index < 5; index++) {
        const ratio = contrastRatio(seriesColor({ tone }, index, theme), theme.background);
        expect(ratio, `series ${index + 1}, tone ${tone}`).toBeGreaterThanOrEqual(SERIES_CONTRAST);
      }
    }
  });

  it('gives each of the 5 series its own hue, not the light color of a different series', () => {
    const theme = colorTheme(mode);
    const colors = [0, 1, 2, 3, 4].map((index) => seriesColor({}, index, theme));
    expect(new Set(colors).size).toBe(5);
    // The light colors of the palette are not the hue of a series (D-20).
    const light = theme.palette.filter((_, index) => index % 2 === 1);
    expect(seriesHues(theme.palette).some((hue) => light.includes(hue))).toBe(false);
    // `hue` selects the hue. Without it, the position of the series selects it.
    expect(seriesColor({ hue: 2 }, 0, theme)).toBe(colors[2]);
  });
});
