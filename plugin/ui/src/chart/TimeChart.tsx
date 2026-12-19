// TimeChart: the base of each chart over time (pattern PT-12). One typed configuration object sets
// the series, the bands, the reference lines and the markers. The theme, the title and the
// accessible text are set here once, so each chart over time looks and behaves the same (D-1).
// EUI pages (read December 2026, CR-15, IM-1):
//   dataviz/ (the charts are one system), dataviz/theming/ (Settings baseTheme with LIGHT_THEME or
//   DARK_THEME), dataviz/types/time-series/ (xScaleType "time"; LineSeries; the tooltip with the
//   values of all series at one date, Tooltip type "vertical"), dataviz/types/categorical/ (bars),
//   dataviz/accessibility-features/ (ariaLabelledBy, ariaDescribedBy, ariaUseDefaultSummary={false};
//   ariaLabelHeadingLevel applies only to ariaLabel, so the visible heading gets its level here; no
//   keyboard access to the tooltip, no hidden data table for XY charts), dataviz/sizing/ (horizontal format,
//   legend under the chart), dataviz/dashboard-good-practices/ (panel header, titles),
//   components/display/title/, components/navigation/link/, components/display/icon/.
// Elastic Charts 74.1.0 has no page on eui.elastic.co for these props; their source is the type
// declarations of the library: Tooltip `sort` (SeriesCompareFn), `filterSeriesInTooltip` of a
// series (FilterPredicate), LineSeries `curve` (CurveType), the theme `crosshair` (CrosshairStyle).
// Rules: D-1 and D-1a (one system: the same panel, palette, fonts and grid), D-2 and CR-7 (theme of
// the library, only the margins change), D-3 (no decoration: no axis titles, no time range bar),
// D-6a (panel header: bold title, subtitle, a link with verb and noun and an arrow icon at the
// upper right), D-7 and D-14 (the title tells measure, unit, period and split,
// so the axes have no title), D-12 and D-12a (two levels on the time axis: the
// ticks of format.ts and the year marks), D-15 and F-5 (short
// amounts on the value axis through format.ts), D-17 (legend only from 2 entries), D-23 (the
// average dark, its value light in the same hue; a budget or plan dark, neutral, a dashed step
// line on top), D-38 (the rollover: the date and each series at that date, no crosshair line and
// no band), C-4 (a series over time is a line by default),
// FL-8 (the control of a period that applies only to this chart is in its panel),
// D-24 and D-37 (a projected part in the hue of its series, with a texture or a dash and its own
// name in the legend), D-27 (horizontal format), D-29 (the legend stays under the
// chart at each width), D-31 to D-33 (accessible name, heading
// level and description), D-35 (texture on projected bars), D-36 and CR-4 (each band, reference
// line and marker has a text label, not only a color), A-10 (a count is text, not a colored
// badge), F-13 (the caller formats each text; the axes use format.ts).
import { useId, type ReactNode } from 'react';
import {
  AnnotationDomainType,
  Axis,
  BarSeries,
  Chart,
  CurveType,
  DARK_THEME,
  LIGHT_THEME,
  LineAnnotation,
  LineSeries,
  Position,
  RectAnnotation,
  ScaleType,
  Settings,
  TextureShape,
  Tooltip,
  TooltipType,
  type RecursivePartial,
  type SeriesIdentifier,
  type Theme,
} from '@elastic/charts';
import {
  EuiFlexGroup,
  EuiFlexItem,
  EuiIcon,
  EuiLink,
  EuiPanel,
  EuiScreenReaderOnly,
  EuiSpacer,
  EuiText,
  EuiTitle,
  makeHighContrastColor,
  shade,
  tint,
  useEuiTheme,
  type EuiThemeColorModeStandard,
  type IconType,
} from '@elastic/eui';
import {
  dayTimestamp,
  formatAxisAmount,
  formatDate,
  formatMonth,
  formatShortDate,
  formatShortMonth,
  formatWholeAmount,
} from '../format';

/** One value: an ISO date ("2026-11-18", or "2026-11" for a month) and an amount in euro. */
export interface TimePoint {
  date: string;
  value: number;
}

/**
 * The look of a series (D-23):
 * - `normal`: the color of the palette.
 * - `light`: a light line of the hue, for the values next to their average.
 * - `dark`: a dark line of the hue, for the average.
 * - `neutral`: a dark neutral color, for a budget or a plan. The line is a step line, one level for
 *   each period, 2.5 px wide, and the chart draws it after the other series. Use it with
 *   `dashedLine`.
 */
export type SeriesTone = 'normal' | 'light' | 'dark' | 'neutral';

export interface TimeSeries {
  /** A unique id in the chart. */
  id: string;
  /** The name in the legend and in the tooltip, for example "Ausgegeben". */
  label: string;
  /**
   * Default: `line`, for each series over time (C-4). `dashedLine` for a budget or a plan. `bar`
   * only with a reason in a code comment at the caller, for example stacked parts (C-5).
   */
  type?: 'bar' | 'line' | 'dashedLine';
  /** The values in date order. */
  data: TimePoint[];
  /**
   * The index of the hue: 0 to 4, the 5 hues of the palette of the theme (BU-1, D-20). Default:
   * the order of the series. Each series has its own hue, with a contrast of 3:1 on the panel in
   * each display mode (PG-12).
   */
  hue?: number;
  tone?: SeriesTone;
  /**
   * The values from this date on are projected (D-37): the same hue, with a texture (bars) or a
   * dash (lines), and their own name in the legend, for example "Erwartet bis Monatsende".
   */
  projected?: { from: string; label: string };
}

/** A band above or below a threshold, from a date on (D-36). */
export interface TimeBand {
  side: 'above' | 'below';
  threshold: number;
  /** The first date of the band. Without a date, the band covers the whole time axis. */
  from?: string;
  /** The text label of the band, for example "Über Plan" (D-36, CR-4). */
  label: string;
}

/** A horizontal line at a value, or a vertical line at a date, with a text label (D-36). */
export type ReferenceLine =
  | { axis: 'value'; value: number; label: string }
  | {
      axis: 'time';
      date: string;
      label: string;
      /**
       * Where the label is at its line. `center` (default): centered on the line. `start`: the
       * label starts at the line (D-10a). `end`: the label ends at the line. Use `end` and `start`
       * for two lines with near dates, so that their labels do not overlap.
       */
      labelAlign?: 'center' | 'start' | 'end';
    };

/** A vertical marker at a date with an icon and a text label (D-36). */
export interface TimeMarker {
  date: string;
  /** The text label, for example "Plan überschritten am 18.11.2026". */
  label: string;
  /** An EUI icon. Default: "flag". */
  icon?: IconType;
  /** A count as text, for example "8 Überschreitungen" (CR-4, A-10). Above the plot, it replaces the label. */
  count?: string;
}

export interface TimeChartProps {
  /** Visible title with the measure, the unit, the period and the split (D-7). It is the accessible name. */
  title: string;
  /** The heading level of the title (D-32). Default: 2. */
  titleLevel?: 2 | 3 | 4;
  /** Optional subtitle under the title in regular text (D-6a), for example "Jänner–Dezember 2026". */
  subtitle?: string;
  /** Optional link at the upper right of the header: verb and noun, for example "Verlauf ansehen" (D-6a, CR-2). */
  link?: { label: string; href: string };
  /**
   * A control that applies only to this chart, at the upper right of the header: for example the
   * `EuiButtonGroup` for the period of the chart (FL-8). The title tells the selected period (D-7).
   */
  control?: ReactNode;
  /** The main message of the chart in one or two sentences (D-33). Screen readers read it. */
  description: string;
  series: TimeSeries[];
  /** The unit of the time axis: one value per day or per month. */
  unit: 'day' | 'month';
  bands?: TimeBand[];
  referenceLines?: ReferenceLine[];
  markers?: TimeMarker[];
  /**
   * The text line under the chart (CR-4, D-36). Without it, the line shows the label of each band.
   * With it, name each band in this text.
   */
  explanation?: string;
  /** The range of the value axis. Default: the range of the data. */
  valueDomain?: { min: number; max: number };
  /** The format of the value axis. Default: `formatAxisAmount()` (F-5). The tooltip shows whole euros. */
  valueFormat?: (value: number) => string;
  /** The height of the plot in pixels. A time series needs a horizontal format (D-27). */
  height?: number;
  /** `false` when the page already puts the chart into a panel. Default: `true`. */
  panel?: boolean;
}

// The library centers the label of a date line on the line. `markerPosition` of `LineAnnotation`
// (Elastic Charts 74) sets only the side of the marker (top, bottom, left or right), not its
// alignment at the line. A shift by half of the width of the label and a gap of the theme puts the
// label after or before the line, so that the labels of two near lines do not overlap (D-36,
// `labelAlign`). The label does not wrap (`eui-textNoWrap`).
function labelShift(align: 'center' | 'start' | 'end', gap: string) {
  if (align === 'center') return undefined;
  return { transform: align === 'start' ? `translateX(calc(50% + ${gap}))` : `translateX(calc(-50% - ${gap}))` };
}

// The label of a year starts at its line and is one line below the tick labels (D-12a). The
// gap after the line is the same as for a date line. The label does not wrap (`eui-textNoWrap`).
function yearLabelShift(gap: string) {
  return { transform: `translate(calc(50% + ${gap}), 2em)` };
}

/** The labels of the legend entries: each series and each projected part. */
export function legendEntries(series: TimeSeries[]): string[] {
  return series.flatMap((item) => (item.projected ? [item.label, item.projected.label] : [item.label]));
}

/** The smallest contrast of a mark that carries a meaning on its background (PG-12). */
export const SERIES_CONTRAST = 3;

/**
 * The hues of the series: each second color of the palette of the chart theme. The palette has
 * pairs of one hue, a strong color and a light color. The light color of a pair suggests an
 * order with its strong color, so it is not the hue of a different series (D-20).
 */
export function seriesHues(palette: readonly string[]): string[] {
  return palette.filter((_, index) => index % 2 === 0);
}

/** The colors that `seriesColor()` needs from the theme of the display mode. */
export interface SeriesColorTheme {
  colorMode: EuiThemeColorModeStandard;
  /** The palette of the chart theme: `LIGHT_THEME.colors.vizColors` or `DARK_THEME.colors.vizColors`. */
  palette: readonly string[];
  /** The background of the panel: `euiTheme.colors.backgroundBasePlain`. */
  background: string;
  /** The color of a budget or a plan: `euiTheme.colors.darkShade` (D-23). */
  neutral: string;
  /** The color of a chart without a palette: `euiTheme.colors.primary`. */
  fallback: string;
}

/**
 * The color of a series: its hue in its tone (D-23), changed until it has a contrast of 3:1 on
 * the panel (PG-12). EUI moves the color away from the background and keeps the hue. `index` is
 * the position of the series in the chart.
 */
export function seriesColor(item: Pick<TimeSeries, 'hue' | 'tone'>, index: number, theme: SeriesColorTheme): string {
  const hues = seriesHues(theme.palette);
  let color = theme.neutral;
  if (item.tone !== 'neutral') {
    const hue = hues[(item.hue ?? index) % Math.max(hues.length, 1)] ?? theme.fallback;
    // D-23: the average has more contrast to the background than its values. On a dark
    // background, the lighter color has more contrast.
    const strong = theme.colorMode === 'DARK' ? tint : shade;
    const weak = theme.colorMode === 'DARK' ? shade : tint;
    color = item.tone === 'light' ? weak(hue, 0.45) : item.tone === 'dark' ? strong(hue, 0.35) : hue;
  }
  return makeHighContrastColor(color, SERIES_CONTRAST)(theme.background);
}

/** One label of the second level of a time axis: a year and the date of its line. */
export interface YearMark {
  year: number;
  /** The first value of the year on the axis: "2027-01" on a month axis, "2027-01-01" on a day axis. */
  date: string;
}

/** The smallest number of months of the first year for its own label: the next label needs room. */
const FIRST_YEAR_MONTHS = 3;

/**
 * The second level of a time axis (D-12, D-12a): one mark for each calendar year of the values,
 * at its first value, when the values cover more than one year. On a month axis the first value
 * is a month ("2027-01"), on a day axis a day ("2027-01-01"). A first year with fewer than 3
 * months has no mark: the title of the chart names the first month. One year or no value: an
 * empty list, and the title names the year (D-14).
 */
export function yearMarks(series: TimeSeries[]): YearMark[] {
  const dates = [...new Set(series.flatMap((item) => item.data.map((point) => point.date)))].sort();
  const months = [...new Set(dates.map((date) => date.slice(0, 7)))];
  const years = [...new Set(months.map((month) => Number(month.slice(0, 4))))];
  if (years.length < 2) return [];
  return years
    .map((year) => ({ year, date: dates.find((date) => Number(date.slice(0, 4)) === year)! }))
    .filter((mark, index) => index > 0 || months.filter((month) => month.startsWith(`${mark.year}-`)).length >= FIRST_YEAR_MONTHS);
}

/** The shortest period of a day axis, in days, with one tick for each month (about 2 months). */
const MONTH_TICKS_FROM_DAYS = 59;

/**
 * The tick count of a time axis with one value per day (F-9, D-12). The library writes the labels
 * of a time axis with two levels itself and ignores a tick format, so the day axis has one level
 * and the year marks are its second level. For a period of about 2 months or more, `count` asks
 * the library for one tick for each month of the period. The library uses fewer ticks when the
 * labels do not fit, for example every 3 months on a narrow chart. For a shorter period, `count`
 * is undefined: the library selects the days.
 */
export function dayAxisTicks(series: TimeSeries[]): { count?: number } {
  const dates = series.flatMap((item) => item.data.map((point) => point.date)).sort();
  if (dates.length === 0) return {};
  const first = dates[0];
  const last = dates[dates.length - 1];
  if ((dayTimestamp(last) - dayTimestamp(first)) / 86_400_000 < MONTH_TICKS_FROM_DAYS) return {};
  const months = (Number(last.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(last.slice(5, 7)) - Number(first.slice(5, 7)) + 1;
  return { count: months };
}

/**
 * The label of a tick of a day axis: the short month name "März" (F-9) with one tick for each
 * month, or the day "08.11." (D-14, F-8) on a shorter period.
 */
export function dayAxisTickFormat(ticks: { count?: number }): (value: number) => string {
  return (value) => (ticks.count === undefined ? formatShortDate(isoDate(value)) : formatShortMonth(isoDate(value)));
}

/** The date of a timestamp of the time axis, as an ISO date "2026-11-18". */
function isoDate(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

/** One drawn part of a series: its actual part, its projected part, or the joint between them. */
export interface SeriesPart {
  id: string;
  name: string;
  points: { date: string; x: number; y: number }[];
  projected: boolean;
  /**
   * `false` for the joint: the dashed segment from the last actual value to the first projected
   * value of a line. It has no tooltip and no legend entry (D-37).
   */
  inTooltip: boolean;
}

/**
 * Split a series into its actual part and its projected part (D-37). A projected line also gets a
 * joint from the last actual value to the first projected value, so that the two parts touch. The
 * joint has no tooltip: the rollover shows a projected value only from its first projected date,
 * not a second value at the last actual date.
 */
export function seriesParts(item: TimeSeries): SeriesPart[] {
  const points = item.data.map((point) => ({ date: point.date, x: dayTimestamp(point.date), y: point.value }));
  if (!item.projected) return [{ id: item.id, name: item.label, points, projected: false, inTooltip: true }];
  const from = dayTimestamp(item.projected.from);
  const actual = points.filter((point) => point.x < from);
  const projected = points.filter((point) => point.x >= from);
  const parts: SeriesPart[] = [
    { id: item.id, name: item.label, points: actual, projected: false, inTooltip: true },
    { id: `${item.id}-projected`, name: item.projected.label, points: projected, projected: true, inTooltip: true },
  ];
  if (item.type !== 'bar' && actual.length > 0 && projected.length > 0) {
    parts.push({
      id: `${item.id}-joint`,
      name: item.projected.label,
      points: [actual[actual.length - 1], projected[0]],
      projected: true,
      inTooltip: false,
    });
  }
  return parts;
}

/** How a part of a line series looks (D-23, D-37). */
export interface LineStyle {
  /**
   * A step line: one level for each value, with the step halfway between two dates
   * (`CurveType.CURVE_STEP`). For a budget or a plan (tone `neutral`).
   */
  step: boolean;
  strokeWidth: number;
  dashed: boolean;
  /**
   * `theme`: the library draws the points as in its theme. `never`: no points, for a dashed line.
   * `always`: a projected part that is only one point.
   */
  points: 'theme' | 'never' | 'always';
}

/** The look of a part of a line series (D-23, D-37). */
export function lineStyle(item: TimeSeries, part: SeriesPart, parts: SeriesPart[]): LineStyle {
  const plan = item.tone === 'neutral';
  const dashed = item.type === 'dashedLine' || part.projected;
  // D-37: a projected part with one point and no joint is only a point. Without its point, it is
  // invisible.
  const alone = part.projected && part.inTooltip && part.points.length === 1 && !parts.some((other) => !other.inTooltip);
  const points = alone ? 'always' : dashed || plan ? 'never' : 'theme';
  return { step: plan, strokeWidth: plan ? 2.5 : 2, dashed, points };
}

/**
 * The order in which the chart draws the series: each series in its order, a budget or a plan
 * (tone `neutral`) after the others, so that its line is on top (D-23). The legend and the tooltip
 * keep the order of `series`.
 */
export function drawOrder(series: TimeSeries[]): number[] {
  const indexes = series.map((_, index) => index);
  return [...indexes.filter((index) => series[index].tone !== 'neutral'), ...indexes.filter((index) => series[index].tone === 'neutral')];
}

/**
 * The rollover (D-38): the tooltip shows the date and each series at that date
 * (dataviz/types/time-series/). The theme hides the vertical line and the band of the crosshair:
 * the pointer stays the normal pointer, and the highlighted points show the date.
 */
export const ROLLOVER_TOOLTIP = TooltipType.VerticalCursor;
export const ROLLOVER_CROSSHAIR: RecursivePartial<Theme['crosshair']> = {
  line: { visible: false },
  band: { visible: false },
};

export function TimeChart({
  title,
  titleLevel = 2,
  subtitle,
  link,
  control,
  description,
  series,
  unit,
  bands = [],
  referenceLines = [],
  markers = [],
  explanation,
  valueDomain,
  valueFormat = formatAxisAmount,
  height = 280,
  panel = true,
}: TimeChartProps) {
  const { colorMode, euiTheme } = useEuiTheme();
  const titleId = useId();
  const descriptionId = useId();
  const baseTheme = colorMode === 'DARK' ? DARK_THEME : LIGHT_THEME;
  const palette = baseTheme.colors.vizColors ?? [];
  const Heading = `h${titleLevel}` as const;

  // D-17: a legend only for 2 entries or more. It is under the chart at each width (D-29).
  const showLegend = legendEntries(series).length >= 2;
  // D-12: a time axis that covers more than one calendar year has the year as its second level.
  const years = yearMarks(series);
  const dayTicks = dayAxisTicks(series);
  // D-36: room above the plot for the labels of the markers and the date lines. Room at the right
  // for the labels of the value lines. Room below the plot for the years of the time axis
  // (D-12a). No other theme value changes (D-2).
  const hasTopLabels = markers.length > 0 || referenceLines.some((line) => line.axis === 'time');
  const hasRightLabels = referenceLines.some((line) => line.axis === 'value');
  const theme: RecursivePartial<Theme> = {
    chartMargins: { top: hasTopLabels ? 28 : 0, right: hasRightLabels ? 56 : 0, bottom: years.length > 0 ? 20 : 0 },
    crosshair: ROLLOVER_CROSSHAIR,
  };

  const colorTheme: SeriesColorTheme = {
    colorMode,
    palette,
    background: euiTheme.colors.backgroundBasePlain,
    neutral: euiTheme.colors.darkShade,
    fallback: euiTheme.colors.primary,
  };
  const colorOf = (item: TimeSeries, index: number): string => seriesColor(item, index, colorTheme);

  const tooltipHeader = ({ value }: { value: unknown }) =>
    unit === 'month' ? formatMonth(isoDate(Number(value))) : formatDate(isoDate(Number(value)));

  const legendItems: LegendItem[] = series.flatMap((item, index) => {
    const color = colorOf(item, index);
    const shape = item.type === 'bar' ? 'bar' : 'line';
    const main = { label: item.label, color, shape, pattern: item.type === 'dashedLine' } as const;
    return item.projected ? [main, { label: item.projected.label, color, shape, pattern: true }] : [main];
  });

  // A new spec in a mounted chart can leave the plot empty: under StrictMode (src/mount.tsx), React
  // runs the effects of a new component twice. The cleanup of the first run removes the spec, and
  // @elastic/charts then drops each other spec at the next upsert and never parses them again (its
  // useSpecFactory). So the chart mounts again when its set of specs changes: a series, a part,
  // a band, a reference line or a marker. A change of the values only keeps the chart.
  const specKey = [
    ...series.flatMap((item) => seriesParts(item).map((part) => part.id)),
    `bands:${bands.length}`,
    `lines:${referenceLines.length}`,
    `markers:${markers.length}`,
  ].join('|');

  // D-38: the tooltip lists the series in the order of the legend, also when a budget is drawn
  // last (drawOrder). The library sorts by the order of the specs without this function.
  const legendRank = new Map(series.flatMap((item) => seriesParts(item)).map((part, rank) => [part.id, rank]));
  const tooltipSort = (a: SeriesIdentifier, b: SeriesIdentifier) =>
    (legendRank.get(a.specId) ?? 0) - (legendRank.get(b.specId) ?? 0);

  const seriesElements = drawOrder(series).flatMap((index) => {
    const item = series[index];
    const color = colorOf(item, index);
    const parts = seriesParts(item);
    return parts.map((part) => {
      const common = {
        id: part.id,
        name: part.name,
        data: part.points,
        xAccessor: 'x',
        yAccessors: ['y'],
        xScaleType: ScaleType.Time,
        yScaleType: ScaleType.Linear,
        timeZone: 'UTC',
        color,
        // F-5: the tooltip shows whole euros: "2.812 €", not the short value of the axis.
        tickFormat: formatWholeAmount,
        // D-37: the joint of a projected line has no tooltip.
        filterSeriesInTooltip: () => part.inTooltip,
      };
      if (item.type === 'bar') {
        return (
          <BarSeries
            key={part.id}
            {...common}
            // The actual and the projected part share one slot of the time axis: they have no
            // common date, so the stack puts each bar at its full width on its date.
            stackAccessors={['x']}
            // D-35, D-37: the projected bars have a light fill with a texture in the same hue.
            barSeriesStyle={
              part.projected
                ? {
                    rect: {
                      opacity: 0.25,
                      texture: { shape: TextureShape.Line, rotation: 45, spacing: 5, stroke: color, strokeWidth: 1.5, opacity: 1 },
                    },
                  }
                : undefined
            }
          />
        );
      }
      const style = lineStyle(item, part, parts);
      return (
        <LineSeries
          key={part.id}
          {...common}
          // D-23: a budget or a plan is a step line, one level for each period, so it differs in
          // shape from an actual line with the same values (CR-4).
          curve={style.step ? CurveType.CURVE_STEP : undefined}
          lineSeriesStyle={{
            line: { strokeWidth: style.strokeWidth, ...(style.dashed ? { dash: [6, 4] } : {}) },
            ...(style.points === 'theme' ? {} : { point: { visible: style.points } }),
          }}
        />
      );
    });
  });

  const chart = (
    <>
      {/* D-6a: the bold title at the upper left, the link at the upper right. */}
      <EuiFlexGroup gutterSize="m" alignItems="flexStart" justifyContent="spaceBetween" responsive={false} wrap>
        <EuiFlexItem
          style={{ minWidth: '16em' }} // ui-standard-ignore: IM-2 c: the chart title needs 16em, else it wraps beside the link at 375 px; EuiFlexItem has no minimum width prop
        >
          <EuiTitle size="xs">
            <Heading id={titleId}>{title}</Heading>
          </EuiTitle>
          {subtitle && (
            <EuiText size="s">
              <p>{subtitle}</p>
            </EuiText>
          )}
        </EuiFlexItem>
        {control && <EuiFlexItem grow={false}>{control}</EuiFlexItem>}
        {link && (
          <EuiFlexItem grow={false}>
            <EuiText size="s">
              <EuiLink href={link.href}>
                {link.label} <EuiIcon type="arrowRight" size="s" aria-hidden />
              </EuiLink>
            </EuiText>
          </EuiFlexItem>
        )}
      </EuiFlexGroup>
      <EuiScreenReaderOnly>
        <p id={descriptionId}>{description}</p>
      </EuiScreenReaderOnly>
      <EuiSpacer size="s" />
      <Chart size={{ height }} key={specKey}>
        <Settings
          // D-2: the chart theme of the library for the light and the dark mode. The app loads the
          // CSS file of the same mode (plugin/ui/README.md).
          baseTheme={baseTheme}
          theme={theme}
          // D-31, D-33: the visible title is the name, the hidden text is the description.
          ariaLabelledBy={titleId}
          ariaDescribedBy={descriptionId}
          ariaUseDefaultSummary={false}
          // TimeChart draws its own legend under the chart (TimeLegend): it shows the dash and the
          // texture of each entry, so a projected part differs from its series without color
          // (CR-4, D-37). The legend of the library shows only a colored dot, and in React
          // StrictMode it stays at the right side.
          showLegend={false}
          // The labels of the time axis in German: "November 2026" (F-9, F-10).
          locale="de-AT"
        />
        {/* D-38: the rollover shows each series at the date of the pointer. F-8, F-10: the date
            in the tooltip as "18.11.2026" or "November 2026". */}
        <Tooltip type={ROLLOVER_TOOLTIP} headerFormatter={tooltipHeader} sort={tooltipSort} />
        {bands.map((band, index) => (
          <RectAnnotation
            key={`band-${index}`}
            id={`band-${index}`}
            // The band goes from the threshold to the top (above) or to the bottom (below) of the
            // value axis, from its date to the end of the time axis.
            dataValues={[
              {
                coordinates: {
                  ...(band.side === 'above' ? { y0: band.threshold } : { y1: band.threshold }),
                  ...(band.from ? { x0: dayTimestamp(band.from) } : {}),
                },
                details: band.label,
              },
            ]}
          />
        ))}
        {years.map((mark) => (
          // D-12, D-12a: the second level of the time axis. It is drawn before the reference lines,
          // so that a date line at the same date ("Jahreswechsel") stays on top. A darker line at the first value of
          // each year, and the year under the labels of the first level, at the right side of its
          // line.
          <LineAnnotation
            key={`year-${mark.year}`}
            id={`year-${mark.year}`}
            domainType={AnnotationDomainType.XDomain}
            dataValues={[{ dataValue: dayTimestamp(mark.date), details: String(mark.year) }]}
            style={{ line: { stroke: euiTheme.colors.mediumShade, strokeWidth: 1, opacity: 1 } }}
            marker={
              <EuiText
                size="xs"
                color={euiTheme.colors.textParagraph}
                className="eui-textNoWrap"
                style={yearLabelShift(euiTheme.size.xs)} // ui-standard-ignore: IM-2 e: D-12a puts the year after its line and below the month labels; LineAnnotation has no prop for it
                data-test-subj="timeChartYear"
              >
                <span>{mark.year}</span>
              </EuiText>
            }
            markerPosition={Position.Bottom}
          />
        ))}
        {referenceLines.map((line, index) => (
          <LineAnnotation
            key={`reference-${index}`}
            id={`reference-${index}`}
            domainType={line.axis === 'value' ? AnnotationDomainType.YDomain : AnnotationDomainType.XDomain}
            dataValues={[
              { dataValue: line.axis === 'value' ? line.value : dayTimestamp(line.date), details: line.label },
            ]}
            style={{ line: { stroke: euiTheme.colors.darkShade, strokeWidth: 1, opacity: 1 } }}
            // The library draws a label only with a marker, so the label is the marker.
            marker={
              <EuiText
                size="xs"
                className={line.axis === 'time' && (line.labelAlign ?? 'center') !== 'center' ? 'eui-textNoWrap' : undefined}
                style={line.axis === 'time' ? labelShift(line.labelAlign ?? 'center', euiTheme.size.xs) : undefined} // ui-standard-ignore: IM-2 e: D-36 and labelAlign put the label of a date line after or before the line, so that near labels do not overlap; LineAnnotation has no prop for it
              >
                <span>{line.label}</span>
              </EuiText>
            }
            markerPosition={line.axis === 'value' ? Position.Right : Position.Top}
          />
        ))}
        {markers.map((marker, index) => (
          <LineAnnotation
            key={`marker-${index}`}
            id={`marker-${index}`}
            domainType={AnnotationDomainType.XDomain}
            dataValues={[{ dataValue: dayTimestamp(marker.date), details: marker.label }]}
            marker={<EuiIcon type={marker.icon ?? 'flag'} aria-hidden />}
            markerBody={
              <EuiText size="xs">
                <span>{marker.count ?? marker.label}</span>
              </EuiText>
            }
            markerPosition={Position.Top}
          />
        ))}
        {unit === 'day' ? (
          // F-9: the short month names "Jän.", "März" through format.ts, or the days "08.11." under
          // about 2 months (D-14, F-8). The library ignores a tick format on an axis with two levels,
          // so this axis has one level (see dayAxisTicks). The year marks are the second level
          // (D-12). Under about 2 months, the month is in the day label: no second level for it.
          <Axis
            id="time"
            position={Position.Bottom}
            timeAxisLayerCount={0}
            ticks={dayTicks.count}
            gridLine={{ visible: true }}
            tickFormat={dayAxisTickFormat(dayTicks)}
          />
        ) : (
          // F-9: the short month names "Jän.", "März" through format.ts. The library ignores a
          // tick format on an axis with two levels (its default), so this axis has one level.
          // One calendar year: the title tells the year (D-7, D-14). More than one year: the
          // year marks below are the second level (D-12).
          <Axis
            id="time"
            position={Position.Bottom}
            timeAxisLayerCount={0}
            gridLine={{ visible: true }}
            tickFormat={(value: number) => formatShortMonth(isoDate(value))}
          />
        )}
        <Axis
          id="value"
          position={Position.Left}
          tickFormat={valueFormat}
          gridLine={{ visible: true }}
          domain={valueDomain}
        />
        {seriesElements}
      </Chart>
      {showLegend && <TimeLegend entries={legendItems} />}
      <Notes explanation={explanation} bands={bands} markers={markers} />
    </>
  );

  return panel ? <EuiPanel hasBorder>{chart}</EuiPanel> : <div>{chart}</div>;
}

interface LegendItem {
  label: string;
  color: string;
  shape: 'bar' | 'line';
  /** A dash (line) or a texture (bar). */
  pattern: boolean;
}

/** D-17, D-37, CR-4: the legend under the chart. Each entry shows the color and the line style or fill. */
function TimeLegend({ entries }: { entries: LegendItem[] }) {
  const patternId = useId();
  return (
    <>
      <EuiSpacer size="s" />
      <EuiFlexGroup gutterSize="m" responsive={false} wrap component="ul" aria-label="Legende">
        {entries.map((entry, index) => (
          <EuiFlexItem key={index} grow={false} component="li">
            <EuiFlexGroup gutterSize="xs" alignItems="center" responsive={false}>
              <EuiFlexItem grow={false}>
                <svg width="16" height="10" aria-hidden="true">
                  {entry.shape === 'line' ? (
                    <line
                      x1="0"
                      y1="5"
                      x2="16"
                      y2="5"
                      stroke={entry.color}
                      strokeWidth="2"
                      strokeDasharray={entry.pattern ? '4 2' : undefined}
                    />
                  ) : entry.pattern ? (
                    <>
                      <defs>
                        <pattern
                          id={`${patternId}-${index}`}
                          width="4"
                          height="4"
                          patternUnits="userSpaceOnUse"
                          patternTransform="rotate(45)"
                        >
                          <line x1="0" y1="0" x2="0" y2="4" stroke={entry.color} strokeWidth="1.5" />
                        </pattern>
                      </defs>
                      <rect width="16" height="10" fill={entry.color} fillOpacity="0.25" />
                      <rect width="16" height="10" fill={`url(#${patternId}-${index})`} />
                    </>
                  ) : (
                    <rect width="16" height="10" fill={entry.color} />
                  )}
                </svg>
              </EuiFlexItem>
              <EuiFlexItem grow={false}>
                <EuiText size="xs">
                  <span>{entry.label}</span>
                </EuiText>
              </EuiFlexItem>
            </EuiFlexGroup>
          </EuiFlexItem>
        ))}
      </EuiFlexGroup>
    </>
  );
}

/** CR-4, D-36: the text line under the chart explains the bands and the markers without color. */
function Notes({
  explanation,
  bands,
  markers,
}: {
  explanation?: string;
  bands: TimeBand[];
  markers: TimeMarker[];
}) {
  const items: ReactNode[] = [];
  if (explanation) items.push(<span>{explanation}</span>);
  else bands.forEach((band) => items.push(<span>{band.label}</span>));
  markers.forEach((marker) =>
    items.push(
      <span>
        <EuiIcon type={marker.icon ?? 'flag'} size="s" aria-hidden /> {marker.label}
        {marker.count ? `: ${marker.count}` : ''}
      </span>,
    ),
  );
  if (items.length === 0) return null;
  return (
    <>
      <EuiSpacer size="s" />
      <EuiFlexGroup gutterSize="m" responsive={false} wrap>
        {items.map((item, index) => (
          <EuiFlexItem key={index} grow={false}>
            <EuiText size="xs">{item}</EuiText>
          </EuiFlexItem>
        ))}
      </EuiFlexGroup>
    </>
  );
}
