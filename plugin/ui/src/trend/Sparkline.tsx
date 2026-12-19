// Sparkline: a small line of 12 values or fewer in a table cell (pattern PT-7).
// EUI pages (read December 2026, CR-15, IM-1):
//   dataviz/ (the charts are one system), dataviz/theming/ (Settings baseTheme with LIGHT_THEME or
//   DARK_THEME), dataviz/types/time-series/ (a line chart for small changes over time),
//   dataviz/accessibility-features/ (ariaLabelledBy, ariaDescription,
//   ariaUseDefaultSummary={false}).
// @elastic/charts 74 renders no label element for `ariaLabel`: the figure points to an id that does
// not exist. So the name is a hidden text that `ariaLabelledBy` links (as in ThresholdChart).
// Rules: C-18 (a small summary), C-19 and BU-3 (one series, 12 values or fewer), C-20 (no ticks,
// labels, tooltips, grid, legend or dots: the chart has no Axis, the tooltip type "none",
// showLegend false and no visible points), D-2 and CR-7 (theme of the chart library), D-31 and
// CR-14 (accessible name), D-33 and CR-14 (accessible description with the main values), PG-6 (a
// fixed element takes its size in px).
import { Chart, DARK_THEME, LIGHT_THEME, LineSeries, ScaleType, Settings, Tooltip, TooltipType } from '@elastic/charts';
import { useId } from 'react';
import { EuiScreenReaderOnly, useEuiTheme } from '@elastic/eui';

/** The largest number of values of a sparkline (C-19, BU-3). */
export const SPARKLINE_MAX_VALUES = 12;

/** The size of the plot in px (PG-6). The column of a sparkline adds the padding of the cell. */
export const SPARKLINE_WIDTH_PX = 128;
export const SPARKLINE_HEIGHT_PX = 32;

/** C-20: a line without dots. */
export const SPARKLINE_STYLE = { point: { visible: 'never' as const } };

export interface SparklineProps {
  /** The values in time order, the oldest first. 12 values or fewer (C-19). */
  values: readonly number[];
  /** The accessible name of the chart (D-31): the group and the period. */
  ariaLabel: string;
  /** The accessible description of the chart (D-33, CR-14): the main values in one sentence. */
  ariaDescription: string;
  /** The width of the chart in px (PG-6). */
  widthPx?: number;
  /** The height of the chart in px (PG-6). */
  heightPx?: number;
}

export function Sparkline({
  values,
  ariaLabel,
  ariaDescription,
  widthPx = SPARKLINE_WIDTH_PX,
  heightPx = SPARKLINE_HEIGHT_PX,
}: SparklineProps) {
  const { colorMode } = useEuiTheme();
  const labelId = useId();
  if (values.length > SPARKLINE_MAX_VALUES) {
    throw new Error(`A sparkline has ${SPARKLINE_MAX_VALUES} values or fewer (C-19), not ${values.length}.`);
  }
  const data = values.map((value, index) => ({ x: index, y: value }));
  return (
    <>
      <EuiScreenReaderOnly>
        <span id={labelId}>{ariaLabel}</span>
      </EuiScreenReaderOnly>
      <Chart size={{ width: widthPx, height: heightPx }}>
        <Settings
          // D-2: the chart theme of the library for the light and the dark mode.
          baseTheme={colorMode === 'DARK' ? DARK_THEME : LIGHT_THEME}
          ariaLabelledBy={labelId}
          ariaDescription={ariaDescription}
          ariaUseDefaultSummary={false}
          showLegend={false}
        />
        <Tooltip type={TooltipType.None} />
        {/* C-20: no Axis component, so the chart has no ticks, labels and grid lines. */}
        <LineSeries
          id="sparkline"
          data={data}
          xAccessor="x"
          yAccessors={['y']}
          xScaleType={ScaleType.Linear}
          yScaleType={ScaleType.Linear}
          lineSeriesStyle={SPARKLINE_STYLE}
        />
      </Chart>
    </>
  );
}
