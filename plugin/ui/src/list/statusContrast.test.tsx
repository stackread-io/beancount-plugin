// Contrast of the status dot and the status badge, computed from the theme tokens (PG-12, PG-14,
// CR-14, HS-9, tickets #67 and #141). The dot is a mark that carries a meaning: 3:1 against the
// row background. The badge text: 4.5:1 against the badge background. Both in each of the four
// display modes: the light and the dark mode, each with and without the high contrast mode.
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { EuiPageTemplate, EuiProvider, useEuiTheme, type EuiThemeComputed, type UseEuiTheme } from '@elastic/eui';
import { GroupedPeriodTable } from '../budget/GroupedPeriodTable';
import { demoHousehold } from '../demo/haushalt';
import { periodRows } from '../budget/model';
import { BUDGET_STATUS, overviewTables } from '../budget/overview';
import { contrastRatio, toRgb } from '../test/contrast';
import { EventDetailPage, type EventDetailPageProps } from '../event/EventDetailPage';
import { metricBadgeColors, type MetricStatus } from '../kennzahlen/MetricGrid';
import { SEVERITY_BADGE_COLOR, SEVERITY_TOKEN, StatusCell } from './columns';
import type { Severity, StatusConfig } from './types';

const SEVERITIES: Severity[] = ['unknown', 'good', 'neutral', 'warning', 'risk', 'danger'];
const MODES = [
  { name: 'light', colorMode: 'light', highContrast: false },
  { name: 'dark', colorMode: 'dark', highContrast: false },
  { name: 'light high contrast', colorMode: 'light', highContrast: true },
  { name: 'dark high contrast', colorMode: 'dark', highContrast: true },
] as const;

const STATUS = (display: 'health' | 'badge'): StatusConfig<{ status: Severity }> => ({
  field: 'status',
  display,
  values: Object.fromEntries(SEVERITIES.map((severity) => [severity, { label: `Status ${severity}`, severity }])),
});

/** Renders the children with the theme of the mode and gives back the computed theme. */
function renderInMode(mode: (typeof MODES)[number], children: (theme: EuiThemeComputed) => React.ReactNode) {
  let theme: EuiThemeComputed | undefined;
  let highContrastMode: UseEuiTheme['highContrastMode'] | undefined;
  function Probe() {
    ({ euiTheme: theme, highContrastMode } = useEuiTheme());
    return <>{children(theme)}</>;
  }
  const result = render(
    <EuiProvider colorMode={mode.colorMode} highContrastMode={mode.highContrast}>
      <Probe />
    </EuiProvider>,
  );
  return { ...result, theme: theme!, highContrastMode: highContrastMode! };
}

function badgeContrast(badge: Element): number {
  const style = getComputedStyle(badge);
  return contrastRatio(
    style.getPropertyValue('--euiBadgeTextColor'),
    style.getPropertyValue('--euiBadgeBackgroundColor'),
  );
}

describe.each(MODES)('status colors in the $name mode (PG-12, PG-14)', (mode) => {
  it('renders with the theme of the display mode', () => {
    const { theme, highContrastMode } = renderInMode(mode, () => null);
    expect(highContrastMode).toBe(mode.highContrast ? 'preferred' : false);
    // The page background is light in the light mode and dark in the dark mode.
    const onWhite = contrastRatio(theme.colors.backgroundBasePlain, theme.colors.plainLight);
    if (mode.colorMode === 'light') expect(onWhite).toBeLessThan(1.5);
    else expect(onWhite).toBeGreaterThan(10);
  });

  it('gives each status dot a contrast of 3:1 against the row background, also when selected or hovered', () => {
    const { theme } = renderInMode(mode, () => null);
    const rowBackgrounds = {
      plain: theme.colors.backgroundBasePlain,
      hover: theme.components.tableRowBackgroundHover,
      selected: theme.components.tableRowBackgroundSelected,
    };
    for (const severity of SEVERITIES) {
      const dot = theme.colors[SEVERITY_TOKEN[severity]];
      for (const [row, background] of Object.entries(rowBackgrounds)) {
        const ratio = contrastRatio(dot, background, rowBackgrounds.plain);
        expect(ratio, `${severity} on ${row} row`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('draws the dot of EuiHealth with the token of the mapping (HS-7)', () => {
    const { container, theme } = renderInMode(mode, (euiTheme) =>
      SEVERITIES.map((severity) => (
        <StatusCell key={severity} value={severity} status={STATUS('health')} colors={euiTheme.colors} />
      )),
    );
    const dots = container.querySelectorAll<SVGElement>('.euiHealth svg.euiIcon');
    expect(dots).toHaveLength(SEVERITIES.length);
    dots.forEach((dot, index) => {
      expect(dot.style.color).toBe(toRgb(theme.colors[SEVERITY_TOKEN[SEVERITIES[index]]]));
    });
  });

  it('gives each status badge text of ListTable a contrast of 4.5:1 (CR-14)', () => {
    const { container } = renderInMode(mode, (euiTheme) =>
      SEVERITIES.map((severity) => (
        <StatusCell key={severity} value={severity} status={STATUS('badge')} colors={euiTheme.colors} />
      )),
    );
    const badges = container.querySelectorAll('.euiBadge');
    expect(badges).toHaveLength(SEVERITIES.length);
    badges.forEach((badge, index) => {
      expect(badgeContrast(badge), `${SEVERITIES[index]} badge`).toBeGreaterThanOrEqual(4.5);
    });
  });

  it('gives each status badge of the page "Budget > Übersicht" a contrast of 4.5:1, also with an icon (CR-14, spec #132)', () => {
    // The badges of the rows and of the group rows in the expense table of the demo household.
    const period = { from: '2026-01', to: '2026-12' };
    const config = overviewTables(periodRows([demoHousehold()], period), period).expenses!;
    const { container } = renderInMode(mode, () => (
      <GroupedPeriodTable config={config} collapsed={new Set()} onToggleGroup={() => undefined} />
    ));
    const badges = [...container.querySelectorAll('.euiBadge')];
    const texts = new Set(badges.map((badge) => badge.textContent));
    expect(texts).toContain(BUDGET_STATUS.in.label);
    expect(texts).toContain(BUDGET_STATUS.over.label);
    expect(texts).toContain('2 über Budget');
    // The warning badges have an icon. It has the text color of the badge (`currentColor`).
    expect(badges.filter((badge) => badge.querySelector('svg')).length).toBeGreaterThan(0);
    for (const badge of badges) {
      expect(badgeContrast(badge), `${badge.textContent} badge`).toBeGreaterThanOrEqual(4.5);
    }
    // Each status of the page has a badge color of the one mapping (HS-9).
    const { container: cells } = renderInMode(mode, (euiTheme) =>
      Object.keys(BUDGET_STATUS).map((value) => (
        <StatusCell
          key={value}
          value={value}
          status={{ field: 'status', display: 'badge', values: BUDGET_STATUS }}
          colors={euiTheme.colors}
          item={{ status: value }}
        />
      )),
    );
    const statusBadges = cells.querySelectorAll('.euiBadge');
    expect(statusBadges).toHaveLength(3);
    statusBadges.forEach((badge) => {
      expect(badgeContrast(badge), `${badge.textContent} badge`).toBeGreaterThanOrEqual(4.5);
    });
  });

  it('gives each status badge of a metric card a contrast of 4.5:1 (CR-14, HS-9, ticket #280)', () => {
    let context: UseEuiTheme | undefined;
    function Probe() {
      context = useEuiTheme();
      return null;
    }
    render(
      <EuiProvider colorMode={mode.colorMode} highContrastMode={mode.highContrast}>
        <Probe />
      </EuiProvider>,
    );
    for (const severity of SEVERITIES.filter((item): item is MetricStatus => item !== 'unknown')) {
      const { badgeColor, badgeTextColor } = metricBadgeColors(context!, severity);
      expect(contrastRatio(badgeTextColor, badgeColor), `${severity} metric badge`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives each status badge text of EventDetailPage a contrast of 4.5:1 (CR-14)', () => {
    const props: Omit<EventDetailPageProps, 'status'> = {
      title: 'Test',
      primaryAction: { label: 'Plan anpassen' },
      facts: [],
      chart: null,
      history: {
        title: 'Frühere Überschreitungen',
        columns: { period: 'Zeitraum', event: 'Ereignis', value: 'Über Plan' },
        texts: { singular: 'Überschreitung', plural: 'Überschreitungen', searchPlaceholder: 'Überschreitungen durchsuchen' },
        items: [],
        noResults: { title: 'Keine Überschreitungen gefunden', body: 'Text.' },
        empty: { title: 'Keine früheren Überschreitungen', body: 'Text.' },
      },
      tabHref: (id) => `#t/${id}`,
    };
    for (const severity of SEVERITIES) {
      const { container, unmount } = renderInMode(mode, () => (
        <EuiPageTemplate>
          <EventDetailPage {...props} status={{ label: `Status ${severity}`, severity }} />
        </EuiPageTemplate>
      ));
      const badges = container.querySelectorAll('.euiBadge');
      expect(badges.length).toBeGreaterThan(0);
      badges.forEach((badge) => {
        expect(badgeContrast(badge), `${severity} badge`).toBeGreaterThanOrEqual(4.5);
      });
      unmount();
    }
  });
});

describe('one mapping for the status colors (HS-9)', () => {
  it('maps the dot to a text token and the badge to a named badge color, not to a color value', () => {
    for (const severity of SEVERITIES) {
      expect(SEVERITY_TOKEN[severity]).toMatch(/^text[A-Z]/);
      expect(SEVERITY_BADGE_COLOR[severity]).not.toMatch(/^#|^rgb/);
    }
  });
});
