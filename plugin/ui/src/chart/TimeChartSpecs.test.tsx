// The props that TimeChart gives the spec components of Elastic Charts. jsdom has no canvas, so the
// test replaces the spec components with functions that record their props (ticket #273).
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { EuiProvider } from '@elastic/eui';
import { CurveType } from '@elastic/charts';
import { stubChartSize } from '../test/chartSize';
import { TimeChart, type TimeSeries } from './TimeChart';

const specs = vi.hoisted(() => ({ calls: [] as { kind: string; props: Record<string, unknown> }[] }));

vi.mock('@elastic/charts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@elastic/charts')>();
  const record = (kind: string) => (props: Record<string, unknown>) => {
    specs.calls.push({ kind, props });
    return null;
  };
  return {
    ...actual,
    LineSeries: record('LineSeries'),
    BarSeries: record('BarSeries'),
    Tooltip: record('Tooltip'),
    Settings: record('Settings'),
  };
});

stubChartSize();

function renderSeries(series: TimeSeries[]) {
  specs.calls = [];
  render(
    <EuiProvider colorMode="light">
      <TimeChart title="Ausgaben in € je Monat, 2026" description="Die Ausgaben steigen." unit="month" series={series} />
    </EuiProvider>,
  );
  // The last render of each spec component.
  const last = new Map<string, Record<string, unknown>>();
  for (const call of specs.calls) last.set(`${call.kind}:${String(call.props.id ?? call.kind)}`, call.props);
  return [...last.entries()].map(([key, props]) => ({ kind: key.split(':')[0], props }));
}

const MONTHS = [
  { date: '2026-10', value: 2800 },
  { date: '2026-11', value: 2470 },
];

describe('the spec components of TimeChart (ticket #273)', () => {
  it('draws a series without type as a LineSeries (C-4)', () => {
    const drawn = renderSeries([{ id: 'spent', label: 'Ausgegeben', data: MONTHS }]);
    expect(drawn.filter((spec) => spec.kind === 'LineSeries').map((spec) => spec.props.id)).toEqual(['spent']);
    expect(drawn.some((spec) => spec.kind === 'BarSeries')).toBe(false);
  });

  it('keeps a bar when the caller selects it', () => {
    const drawn = renderSeries([{ id: 'spent', label: 'Ausgegeben', type: 'bar', data: MONTHS }]);
    expect(drawn.filter((spec) => spec.kind === 'BarSeries').map((spec) => spec.props.id)).toEqual(['spent']);
  });

  it('gives the tooltip the type vertical and hides the crosshair line and band (D-38)', () => {
    const drawn = renderSeries([{ id: 'spent', label: 'Ausgegeben', data: MONTHS }]);
    const tooltip = drawn.find((spec) => spec.kind === 'Tooltip')!.props;
    expect(tooltip.type).toBe('vertical');
    const theme = drawn.find((spec) => spec.kind === 'Settings')!.props.theme as { crosshair: unknown };
    expect(theme.crosshair).toEqual({ line: { visible: false }, band: { visible: false } });
  });

  it('draws a budget as a step line of 2.5 px after the other series, and keeps the legend order in the tooltip (D-23)', () => {
    const drawn = renderSeries([
      { id: 'budget', label: 'Budget', type: 'dashedLine', tone: 'neutral', data: MONTHS },
      { id: 'spent', label: 'Ausgegeben', data: MONTHS },
    ]);
    const lines = drawn.filter((spec) => spec.kind === 'LineSeries');
    expect(lines.map((spec) => spec.props.id)).toEqual(['spent', 'budget']);
    const budget = lines[1].props;
    expect(budget.curve).toBe(CurveType.CURVE_STEP);
    expect((budget.lineSeriesStyle as { line: { strokeWidth: number } }).line.strokeWidth).toBe(2.5);
    expect(lines[0].props.curve).toBeUndefined();
    // The tooltip lists "Budget" first, as the legend does.
    const sort = drawn.find((spec) => spec.kind === 'Tooltip')!.props.sort as (a: unknown, b: unknown) => number;
    expect(sort({ specId: 'budget' }, { specId: 'spent' })).toBeLessThan(0);
  });

  it('gives the joint of a projected line no tooltip (D-37)', () => {
    const drawn = renderSeries([
      {
        id: 'spent',
        label: 'Ausgegeben',
        data: [...MONTHS, { date: '2026-12', value: 2600 }],
        projected: { from: '2026-12', label: 'Erwartet bis Monatsende' },
      },
    ]);
    const filter = (id: string) =>
      (drawn.find((spec) => spec.props.id === id)!.props.filterSeriesInTooltip as () => boolean)();
    expect(filter('spent')).toBe(true);
    expect(filter('spent-projected')).toBe(true);
    expect(filter('spent-joint')).toBe(false);
  });
});
