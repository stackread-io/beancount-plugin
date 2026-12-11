// Contrast of the status dot and the status badge, computed from the theme tokens (PG-12, CR-14,
// ticket #67). The dot is a mark that carries a meaning: 3:1 against the row background. The badge
// text: 4.5:1 against the badge background. Both in the light and the dark mode.
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { EuiPageTemplate, EuiProvider, useEuiTheme, type EuiThemeComputed } from '@elastic/eui';
import { contrastRatio, toRgb } from '../test/contrast';
import { EventDetailPage, type EventDetailPageProps } from '../event/EventDetailPage';
import { SEVERITY_BADGE_COLOR, SEVERITY_TOKEN, StatusCell } from './columns';
import type { Severity, StatusConfig } from './types';

const SEVERITIES: Severity[] = ['unknown', 'good', 'neutral', 'warning', 'risk', 'danger'];
const MODES = ['light', 'dark'] as const;

const STATUS = (display: 'health' | 'badge'): StatusConfig<{ status: Severity }> => ({
  field: 'status',
  display,
  values: Object.fromEntries(SEVERITIES.map((severity) => [severity, { label: `Status ${severity}`, severity }])),
});

/** Renders the children with the theme of the mode and gives back the computed theme. */
function renderInMode(mode: (typeof MODES)[number], children: (theme: EuiThemeComputed) => React.ReactNode) {
  let theme: EuiThemeComputed | undefined;
  function Probe() {
    theme = useEuiTheme().euiTheme;
    return <>{children(theme)}</>;
  }
  const result = render(
    <EuiProvider colorMode={mode}>
      <Probe />
    </EuiProvider>,
  );
  return { ...result, theme: theme! };
}

function badgeContrast(badge: Element): number {
  const style = getComputedStyle(badge);
  return contrastRatio(
    style.getPropertyValue('--euiBadgeTextColor'),
    style.getPropertyValue('--euiBadgeBackgroundColor'),
  );
}

describe.each(MODES)('status colors in the %s mode (PG-12)', (mode) => {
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

  it('gives each status badge text of EventDetailPage a contrast of 4.5:1 (CR-14)', () => {
    const props: Omit<EventDetailPageProps, 'status'> = {
      title: 'Test',
      primaryAction: { label: 'Plan anpassen' },
      facts: [],
      chart: null,
      history: {
        title: 'Frühere Überschreitungen',
        columns: { period: 'Zeitraum', event: 'Ereignis', value: 'Über Plan' },
        items: [],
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
