// ThresholdChart: a time series against a threshold, with a band above the threshold and a marker
// where the overrun starts (pattern PT-9). It is a configuration of TimeChart (PT-12): the theme,
// the title, the accessible text, the axes and the text line come from TimeChart.
// EUI pages (read December 2026, CR-15, IM-1): see TimeChart.tsx.
// Rules: D-5 and D-7 (title with measure, unit and period), BU-1 (2 series: actual and plan),
// D-17 (legend for the 2 series), D-23 and PG-12 (the plan line is dark, neutral and dashed),
// D-36 and CR-4 (the band and the marker have a text label), F-1 and F-5 (whole euros through
// format.ts), D-27 (full width, horizontal format; the page puts the chart into its panel).
import { TimeChart } from '../chart/TimeChart';
import { formatWholeAmount } from '../format';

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
  // Room above the largest value, so the line does not touch the top edge: the next 100 € above
  // 110 % of the largest value.
  const largest = Math.max(threshold, ...data.map((point) => point.value));
  const valueMax = Math.ceil((largest * 1.1) / 100) * 100;

  return (
    <TimeChart
      title={title}
      description={description}
      unit="day"
      series={[
        { id: 'actual', label: actualLabel, type: 'line', data },
        {
          id: 'plan',
          label: planLabel,
          // The plan is a reference line: dark, neutral and dashed (D-23).
          type: 'dashedLine',
          tone: 'neutral',
          data: data.map((point) => ({ date: point.date, value: threshold })),
        },
      ]}
      bands={[{ side: 'above', threshold, label: bandLabel }]}
      markers={marker ? [{ date: marker.date, label: marker.label }] : []}
      explanation={bandExplanation}
      valueDomain={{ min: 0, max: valueMax }}
      valueFormat={formatWholeAmount}
      height={height}
      panel={false}
    />
  );
}
