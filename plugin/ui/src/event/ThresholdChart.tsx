// ThresholdChart: a time series against a threshold, with a band above the threshold and a marker
// where the overrun starts (pattern PT-9).
// EUI pages (read December 2026, CR-15, IM-1):
//   dataviz/ (the charts are one system), dataviz/theming/ (Settings baseTheme with LIGHT_THEME or
//   DARK_THEME), dataviz/types/time-series/ (xScaleType "time"), dataviz/accessibility-features/
//   (ariaLabelledBy, ariaDescribedBy, ariaUseDefaultSummary={false}),
//   dataviz/dashboard-good-practices/, components/display/title/, components/display/text/.
// Rules: D-2 and CR-7 (chart theme), D-5 and D-7 (title with measure, unit and period),
// D-12 (time axis with two levels), D-17 (legend only for more than one series), BU-1 (2 series:
// actual and plan), D-31 and D-33 (accessible name and description), D-36 and CR-4 (the band and
// the marker have a text label, not only a color), F-1 and F-5 (whole euros through format.ts),
// D-27 (full width, horizontal format), D-23 and PG-12 (the plan line is dark and dashed).
import { useId } from 'react';
import {
  AnnotationDomainType,
  Axis,
  Chart,
  DARK_THEME,
  LIGHT_THEME,
  LineAnnotation,
  LineSeries,
  Position,
  RectAnnotation,
  ScaleType,
  Settings,
} from '@elastic/charts';
import {
  EuiFlexGroup,
  EuiFlexItem,
  EuiIcon,
  EuiScreenReaderOnly,
  EuiSpacer,
  EuiText,
  EuiTitle,
  useEuiTheme,
} from '@elastic/eui';
import { dayTimestamp, formatWholeAmount } from '../format';

/** One value of the time series: an ISO date "2026-11-18" and an amount in euro. */
export interface ThresholdPoint {
  date: string;
  value: number;
}

export interface ThresholdChartProps {
  /** Visible title with the measure, the unit and the period (D-7). It is the accessible name. */
  title: string;
  /** The main message of the chart in one or two sentences (D-33). Screen readers read it. */
  description: string;
  /** The name of the actual series in the legend, for example "Ist". */
  actualLabel: string;
  /** The name of the plan series in the legend, for example "Plan". */
  planLabel: string;
  /** The values of the actual series, in date order. */
  data: ThresholdPoint[];
  /** The threshold in euro. The plan series is a line at this value. */
  threshold: number;
  /** The text label of the band above the threshold (D-36), for example "Über Plan". */
  bandLabel: string;
  /**
   * The text under the chart that explains the band without color (CR-4), for example
   * "Über Plan: schattierter Bereich über der Linie „Plan“ (600 €)".
   */
  bandExplanation: string;
  /** The marker where the overrun starts: an ISO date and its text label (D-36). */
  marker?: { date: string; label: string };
  /** The height of the chart in pixels. A time series needs a horizontal format (D-27). */
  height?: number;
}

const ACTUAL_ID = 'actual';
const PLAN_ID = 'plan';

export function ThresholdChart({
  title,
  description,
  actualLabel,
  planLabel,
  data,
  threshold,
  bandLabel,
  bandExplanation,
  marker,
  height = 280,
}: ThresholdChartProps) {
  const { colorMode, euiTheme } = useEuiTheme();
  const titleId = useId();
  const descriptionId = useId();

  // BU-1: 2 series at maximum. The plan is a series, so the legend explains its line (D-17).
  // Room above the largest value, so the line does not touch the top edge: the next 100 € above
  // 110 % of the largest value.
  const largest = Math.max(threshold, ...data.map((point) => point.value));
  const valueMax = Math.ceil((largest * 1.1) / 100) * 100;

  const points = data.map((point) => ({
    x: dayTimestamp(point.date),
    [ACTUAL_ID]: point.value,
    [PLAN_ID]: threshold,
  }));

  return (
    <div>
      <EuiTitle size="xs">
        <h2 id={titleId}>{title}</h2>
      </EuiTitle>
      <EuiScreenReaderOnly>
        <p id={descriptionId}>{description}</p>
      </EuiScreenReaderOnly>
      <EuiSpacer size="s" />
      <div style={{ height }}>
        <Chart>
          <Settings
            // D-2: the chart theme of the library for the light and the dark mode. The app loads the
            // CSS file of the same mode (plugin/ui/README.md).
            baseTheme={colorMode === 'DARK' ? DARK_THEME : LIGHT_THEME}
            // D-36: room above the plot for the label of the marker. No other theme value changes.
            theme={{ chartMargins: { top: 28 } }}
            ariaLabelledBy={titleId}
            ariaDescribedBy={descriptionId}
            ariaUseDefaultSummary={false}
            showLegend
            // The labels of the time axis in German: "November 2026" (F-9, F-10).
            locale="de-AT"
          />
          <RectAnnotation
            id="band"
            // The band starts at the threshold and ends at the top of the value axis.
            dataValues={[{ coordinates: { y0: threshold }, details: bandLabel }]}
          />
          {marker && (
            <LineAnnotation
              id="marker"
              domainType={AnnotationDomainType.XDomain}
              dataValues={[{ dataValue: dayTimestamp(marker.date), details: marker.label }]}
              marker={<EuiIcon type="flag" aria-hidden />}
              markerBody={
                <EuiText size="xs">
                  <span>{marker.label}</span>
                </EuiText>
              }
              markerPosition={Position.Top}
            />
          )}
          {/* D-12: two levels on the time axis, the days and under them the month. */}
          <Axis
            id="time"
            position={Position.Bottom}
            timeAxisLayerCount={2}
            gridLine={{ visible: true }}
          />
          <Axis
            id="amount"
            position={Position.Left}
            tickFormat={formatWholeAmount}
            gridLine={{ visible: true }}
            domain={{ min: 0, max: valueMax }}
          />
          <LineSeries
            id={ACTUAL_ID}
            name={actualLabel}
            data={points}
            xAccessor="x"
            yAccessors={[ACTUAL_ID]}
            xScaleType={ScaleType.Time}
            yScaleType={ScaleType.Linear}
            timeZone="UTC"
          />
          <LineSeries
            id={PLAN_ID}
            name={planLabel}
            data={points}
            xAccessor="x"
            yAccessors={[PLAN_ID]}
            xScaleType={ScaleType.Time}
            yScaleType={ScaleType.Linear}
            timeZone="UTC"
            // The plan is a reference line: a dark neutral theme color and dashed (D-23), with a
            // contrast of 3:1 at minimum (PG-12). The legend shows the same color.
            color={euiTheme.colors.darkShade}
            lineSeriesStyle={{ line: { dash: [6, 4], strokeWidth: 2 }, point: { visible: 'never' } }}
          />
        </Chart>
      </div>
      {/* CR-4, D-36: the band and the marker are explained in text, not by color alone. */}
      <EuiSpacer size="s" />
      <div>
        <EuiFlexGroup gutterSize="m" responsive={false} wrap>
          <EuiFlexItem grow={false}>
            <EuiText size="xs">
              <span>{bandExplanation}</span>
            </EuiText>
          </EuiFlexItem>
          {marker && (
            <EuiFlexItem grow={false}>
              <EuiText size="xs">
                <span>
                  <EuiIcon type="flag" size="s" aria-hidden /> {marker.label}
                </span>
              </EuiText>
            </EuiFlexItem>
          )}
        </EuiFlexGroup>
      </div>
    </div>
  );
}
