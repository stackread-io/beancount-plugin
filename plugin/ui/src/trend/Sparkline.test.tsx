import { describe, expect, it, vi } from 'vitest';
import { stubChartSize } from '../test/chartSize';
import { renderWithEui } from '../test/renderWithEui';
import { SPARKLINE_MAX_VALUES, SPARKLINE_STYLE, Sparkline } from './Sparkline';

stubChartSize(128, 32);

const LABEL = 'Verlauf der Ausgaben bei Supermarkt Nord, Jänner–Dezember 2026';
const DESCRIPTION = 'Niedrigster Monat 285 €, höchster Monat 412 €, Dezember 2026 412 €.';

describe('Sparkline', () => {
  it('has an accessible name (D-31)', () => {
    const { container } = renderWithEui(<Sparkline values={[1, 2, 3]} ariaLabel={LABEL} ariaDescription={DESCRIPTION} />);
    const chart = container.querySelector('figure[aria-labelledby]');
    expect(chart).not.toBeNull();
    expect(chart).toHaveAccessibleName(LABEL);
  });

  it('has an accessible description (D-33, CR-14)', () => {
    const { container } = renderWithEui(<Sparkline values={[1, 2, 3]} ariaLabel={LABEL} ariaDescription={DESCRIPTION} />);
    expect(container.querySelector('figure[aria-labelledby]')).toHaveAccessibleDescription(DESCRIPTION);
  });

  it('has its size in em, also with other values (IM-2, Chart size)', () => {
    const { container } = renderWithEui(<Sparkline values={[1, 2, 3]} ariaLabel={LABEL} ariaDescription={DESCRIPTION} />);
    // jsdom 31 computes `em` to `px` in getComputedStyle, so the test reads the inline style of the
    // chart, where the unit stays as written.
    const size = (chart: Element | null) => {
      const { width, height } = (chart as HTMLElement).style;
      return { width, height };
    };
    expect(size(container.querySelector('.echChart'))).toEqual({ width: '8em', height: '2em' });
    const other = renderWithEui(
      <Sparkline values={[1, 2, 3]} ariaLabel={LABEL} ariaDescription={DESCRIPTION} widthEm={6} heightEm={1.5} />,
    );
    expect(size(other.container.querySelector('.echChart'))).toEqual({ width: '6em', height: '1.5em' });
  });

  it('draws the line without dots (C-20)', () => {
    expect(SPARKLINE_STYLE.point.visible).toBe('never');
  });

  it('shows no legend, axis, grid or tooltip (C-20)', () => {
    const { container } = renderWithEui(<Sparkline values={[1, 2, 3]} ariaLabel={LABEL} ariaDescription={DESCRIPTION} />);
    expect(container.querySelector('.echLegend')).toBeNull();
    expect(container.querySelector('.echAxis')).toBeNull();
    expect(container.querySelector('.echTooltip')).toBeNull();
  });

  it('accepts 12 values (C-19, BU-3)', () => {
    expect(SPARKLINE_MAX_VALUES).toBe(12);
    expect(() => renderWithEui(<Sparkline values={Array.from({ length: 12 }, (_, i) => i)} ariaLabel={LABEL} ariaDescription={DESCRIPTION} />)).not.toThrow();
  });

  it('throws for 13 values (C-19, BU-3)', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderWithEui(<Sparkline values={Array.from({ length: 13 }, (_, i) => i)} ariaLabel={LABEL} ariaDescription={DESCRIPTION} />)).toThrow(
      /12 values or fewer/,
    );
    error.mockRestore();
  });
});

describe('sparkline column of ListTable', () => {
  it('throws without an accessible name and description (D-31, D-33)', async () => {
    const { toEuiColumn } = await import('../list/columns');
    const colors = { textSubdued: '', textSuccess: '', textNeutral: '', textWarning: '', textRisk: '', textDanger: '' };
    expect(() => toEuiColumn<{ trend: number[] }>({ field: 'trend', name: 'Verlauf', type: 'sparkline' }, undefined, colors)).toThrow(
      /ariaLabel and ariaDescription/,
    );
  });
});
