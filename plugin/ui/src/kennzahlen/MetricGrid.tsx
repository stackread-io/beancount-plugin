// MetricGrid: one row of metric cards with the heading of the row (pattern PT-19 "Metric grid",
// spec #135, ADR 0135, ticket #279). Put it below the chart of an overview page (AP-1, B-3). The
// component holds each use of the `@alpha` metric API of @elastic/charts.
// EUI pages (read December 2026, CR-15, IM-1): dataviz/types/metric-chart/ (one `Metric` in a
// `Chart`, a number value with `valueFormatter`, a trend or a progress bar but not both, "N/A" for
// a value that is not finite, the card in an `EuiPanel` without padding and with overflow hidden),
// components/layout/flex/ (EuiFlexGrid: `columns` 1 to 4, `gutterSize`, responsive by default: one
// column on small screens), components/containers/panel/ (`hasBorder`, `paddingSize="none"`),
// components/display/title/ (EuiTitle `size="m"` around an `h2`).
// Rules: PT-19 and the IM-1 row "Metric card" (dev/design-standard/components-charts.md, section 22),
// V10 and D-32 (the heading of the row is an h2 with EuiTitle "m", EuiSpacer "xxl" above and "m"
// below), C-29 and V11 (each card 140 px high; 4 columns from the breakpoint "xl", 2 below, 1 below
// "m"; no raw CSS grid, IM-2), C-21a, C-24 and C-24a (a plain background; the trend is a light gray
// area), C-26 (the arrow of a negative value is the first character of the extra text; the caller
// gives it in `extra.icon`), C-26a and HS-9 (only a comparison with a budget has a status: the
// extra is then a badge in the named badge color of its severity from the one mapping
// SEVERITY_BADGE_COLOR, with the colors of the base EuiBadge from `getEuiButtonColorValues` as
// EuiBadge does, and its icon inside; components/display/badge/, ticket #280; known limit: the
// library draws the icon as text without aria-hidden, so a screen reader reads it), C-27a (no
// tooltip on a trend),
// C-30 ("k. A."), C-24 and the metric-chart page (a card with `progress` has a horizontal
// progress bar from 0 instead of a trend; the bar and a trend cannot be in one card; its labels for
// screen readers are German, ticket #281; known limit: the library adds the title "0 to 100" and builds the name of the bar as
// "Fortschritt of <title>"), PG-12, A-13 and Q12 (a card with a target has the arrow icon and sets the hash on
// a click; a card without a target has no `onElementClick` and is not a button: each card has its
// own chart), D-31 and D-33 (the row has the heading as its name and a description for screen
// readers), AP-15 (colors are tokens of the theme), F-13 (the values through format.ts).
import { useId } from 'react';
import { Chart, DARK_THEME, LayoutDirection, LIGHT_THEME, Metric, Settings, type MetricDatum, type PartialTheme } from '@elastic/charts';
import {
  EuiFlexGrid,
  EuiFlexGroup,
  EuiFlexItem,
  EuiIcon,
  EuiPanel,
  EuiScreenReaderOnly,
  EuiSpacer,
  EuiTitle,
  getEuiButtonColorValues,
  useEuiTheme,
  useIsWithinBreakpoints,
  type UseEuiTheme,
} from '@elastic/eui';
import { formatMetricAmount, NOT_AVAILABLE } from '../format';
import { TermsPopover } from '../grid/MonthGrid';
import { TERMS, TERMS_LINK } from '../help/terms';
import { SEVERITY_BADGE_COLOR } from '../list/columns';
import type { Severity } from '../list/types';

/** The height of a card in pixels (C-29). */
export const METRIC_CARD_HEIGHT = 140;

/** C-30: a value that is not finite shows "k. A.". */
const METRIC_THEME: PartialTheme = { metric: { nonFiniteText: NOT_AVAILABLE } };

/** The panel of a card cuts the chart at its round corners, as on the metric-chart page (IM-2 a). */
const PANEL_STYLE = { overflow: 'hidden' } as const;

/** The severity of a status badge of a card (HS-9). */
export type MetricStatus = Exclude<Severity, 'unknown'>;

/**
 * The colors of the status badge of a card: the colors of the base `EuiBadge` in the named badge
 * color of the severity (HS-9, one mapping: `SEVERITY_BADGE_COLOR`).
 */
export function metricBadgeColors(theme: UseEuiTheme, status: MetricStatus): { badgeColor: string; badgeTextColor: string } {
  const values = getEuiButtonColorValues(theme, SEVERITY_BADGE_COLOR[status] as Exclude<(typeof SEVERITY_BADGE_COLOR)[Severity], 'default'>);
  return { badgeColor: values.backgroundColor, badgeTextColor: values.color };
}

/** One card of a row. */
export interface MetricCard {
  /** The title of the card. It is unique in its row. */
  title: string;
  /** What the value is exactly (C-22, C-31a). */
  subtitle?: string;
  /**
   * The value. A number uses `format` as `valueFormatter` (F-13); NaN shows "k. A." (C-30). A text
   * shows as it is.
   */
  value: number | string;
  /** The format function of `plugin/ui/src/format.ts`. Default: `formatMetricAmount`. */
  format?: (value: number) => string;
  /** A second fact above the value, for example "Sparquote 23 %". `icon` is the arrow (C-26). */
  extra?: {
    value: string;
    label?: string;
    icon?: string;
    /**
     * Only a comparison with a budget or a target (C-26a, HS-9): the extra is a status badge in the
     * badge color of the severity (`SEVERITY_BADGE_COLOR`), with `icon` in it. HS-0 (`unknown`) has
     * no named badge color and is not allowed here.
     */
    status?: MetricStatus;
  };
  /**
   * A progress bar below the value, from 0 to `max` (Q21). Only with a number value, not with a
   * trend: the metric chart has one or the other.
   */
  progress?: { max: number };
  /** The values of the complete months for the trend in the background (C-24, C-27). */
  trend?: number[];
  /** The text of the trend for screen readers: it names the months (D-33). */
  trendDescription?: string;
  /** The hash of the page that explains the value (Q17). Without it, the card is not a button. */
  href?: string;
}

export interface MetricGridProps {
  /** The heading of the row. It names the period (PT-19). */
  heading: string;
  /** The main message of the row for screen readers (D-33). */
  description?: string;
  cards: MetricCard[];
  /** Called with the hash of a card on a click. Default: it sets `location.hash` (PG-12). */
  onNavigate?: (hash: string) => void;
}

function setLocationHash(hash: string): void {
  window.location.hash = hash;
}

/** The labels of a progress bar for screen readers, in German (L-1). */
const PROGRESS_VALUE_LABELS = { value: 'Fortschritt', target: 'Ziel' };

/** The arrow in the upper-right corner of a card with a target (PT-19, metric-chart page "Grid"). */
function TargetIcon({ color }: { color: string }) {
  return <EuiIcon type="sortRight" color={color} aria-hidden />;
}

export function MetricGrid({ heading, description, cards, onNavigate = setLocationHash }: MetricGridProps) {
  // PROTOTYPE of spec #450: the terms of the cards of this row that have a definition.
  const terms = Object.values(TERMS).filter((item) =>
    cards.some((card) => card.title === item.term || card.extra?.label === item.term),
  );
  const theme = useEuiTheme();
  const { colorMode, euiTheme } = theme;
  const headingId = useId();
  const descriptionId = useId();
  const columns = useIsWithinBreakpoints(['xl']) ? 4 : 2;
  const baseTheme = colorMode === 'DARK' ? DARK_THEME : LIGHT_THEME;

  const datum = (card: MetricCard): MetricDatum => {
    const base = {
      // C-24a: the plain background; the library draws the trend as a light gray area on it.
      color: euiTheme.colors.backgroundBasePlain,
      title: card.title,
      subtitle: card.subtitle,
      // C-26: the arrow comes before the text of the extra. The library draws `extra.icon` only in a
      // badge (secondary_metric.js); a neutral extra has no badge, so the arrow is part of its text.
      extra: card.extra?.status
        ? {
            // HS-9, CR-4: the colors of the base `EuiBadge` of the level, the icon before the text.
            value: card.extra.value,
            label: card.extra.label,
            labelPosition: 'before' as const,
            ...metricBadgeColors(theme, card.extra.status),
            icon: card.extra.icon,
            iconPosition: 'before' as const,
          }
        : card.extra
        ? {
            value: card.extra.icon ? `${card.extra.icon} ${card.extra.value}` : card.extra.value,
            label: card.extra.label,
            labelPosition: 'before' as const,
          }
        : undefined,
      ...(card.href ? { icon: TargetIcon } : {}),
    };
    const value =
      typeof card.value === 'number'
        ? { ...base, value: card.value, valueFormatter: card.format ?? formatMetricAmount }
        : { ...base, value: card.value };
    if (card.progress && typeof card.value === 'number' && Number.isFinite(card.value)) {
      return {
        ...base,
        value: card.value,
        valueFormatter: card.format ?? formatMetricAmount,
        progressBarDirection: LayoutDirection.Horizontal,
        domainMin: 0,
        domainMax: card.progress.max,
        progressValueLabels: PROGRESS_VALUE_LABELS,
      };
    }
    if (!card.trend) return value;
    return {
      ...value,
      trend: card.trend.map((y, x) => ({ x, y })),
      trendShape: 'area',
      trendA11yTitle: `Verlauf von ${card.title}`,
      trendA11yDescription: card.trendDescription,
    };
  };

  return (
    <section aria-labelledby={headingId} aria-describedby={description ? descriptionId : undefined}>
      <EuiSpacer size="xxl" />
      {/* PROTOTYPE of spec #450: the legend of definitions at the upper right of the row (H-25). */}
      <EuiFlexGroup alignItems="center" justifyContent="spaceBetween" gutterSize="m" responsive={false}>
        <EuiFlexItem grow={false}>
          <EuiTitle size="m">
            <h2 id={headingId}>{heading}</h2>
          </EuiTitle>
        </EuiFlexItem>
        {terms && terms.length > 0 && (
          <EuiFlexItem grow={false}>
            <TermsPopover label={TERMS_LINK} items={terms} />
          </EuiFlexItem>
        )}
      </EuiFlexGroup>
      {description && (
        <EuiScreenReaderOnly>
          <p id={descriptionId}>{description}</p>
        </EuiScreenReaderOnly>
      )}
      <EuiSpacer size="m" />
      <EuiFlexGrid columns={columns} gutterSize="m" data-test-subj="metricGrid">
        {cards.map((card) => (
          <EuiFlexItem key={card.title}>
            <EuiPanel hasBorder paddingSize="none" style={PANEL_STYLE} /* ui-standard-ignore: IM-2 a: dataviz/types/metric-chart/ shows the card panel with overflow hidden */>
              <Chart size={{ height: METRIC_CARD_HEIGHT }}>
                <Settings
                  baseTheme={baseTheme}
                  theme={METRIC_THEME}
                  locale="de-AT"
                  ariaLabelledBy={headingId}
                  onElementClick={card.href ? () => onNavigate(card.href!) : undefined}
                />
                <Metric id={`${headingId}-${card.title}`} data={[[datum(card)]]} />
              </Chart>
            </EuiPanel>
          </EuiFlexItem>
        ))}
      </EuiFlexGrid>
    </section>
  );
}
