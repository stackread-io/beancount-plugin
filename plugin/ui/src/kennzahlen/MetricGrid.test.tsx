// Tests of the component MetricGrid (pattern PT-19, spec #135, ticket #279): the heading of the row,
// the cards, the buttons of the cards with a target, the accessible text and the columns.
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { formatShare, formatSignedMetricAmount, NBSP } from '../format';
import { stubChartSize } from '../test/chartSize';
import { renderWithEui } from '../test/renderWithEui';
import { MetricGrid, type MetricCard } from './MetricGrid';

stubChartSize(300, 140);

const CARDS: MetricCard[] = [
  { title: 'Einnahmen', value: 56480, href: '#bericht/einnahmen', trend: [1, 2, 3], trendDescription: 'Einnahmen je abgeschlossenem Monat, Jänner–März 2026.' },
  { title: 'Überschuss', value: -320, format: formatSignedMetricAmount, extra: { label: 'Sparquote', value: formatShare(0), icon: '↓' } },
  { title: 'Ausgaben pro Monat', subtitle: 'Noch kein Monat abgeschlossen', value: Number.NaN },
];

function renderGrid(onNavigate = vi.fn()) {
  const result = renderWithEui(
    <MetricGrid heading="Kennzahlen Jänner–Dezember 2026" description="Überschuss −320 €." cards={CARDS} onNavigate={onNavigate} />,
  );
  return { ...result, onNavigate };
}

describe('MetricGrid (PT-19)', () => {
  it('names the row with its heading and its description (D-31, D-33)', () => {
    renderGrid();
    const heading = screen.getByRole('heading', { name: 'Kennzahlen Jänner–Dezember 2026', level: 2 });
    const region = screen.getByRole('region', { name: 'Kennzahlen Jänner–Dezember 2026' });
    expect(region).toContainElement(heading);
    expect(region).toHaveAccessibleDescription('Überschuss −320 €.');
  });

  it('shows one card for each item, with the values of format.ts', () => {
    const { container } = renderGrid();
    expect(container.querySelectorAll('[data-test-subj="metricGrid"] > .euiFlexItem')).toHaveLength(3);
    expect(screen.getByText('Einnahmen')).toBeInTheDocument();
    expect(container.textContent).toContain('56.480');
    expect(container.textContent).toContain(`−320`);
    expect(container.textContent).toContain(`0${NBSP}%`);
    expect(container.textContent).toContain('↓');
  });

  it('shows "k. A." for a value that cannot be calculated (C-30)', () => {
    const { container } = renderGrid();
    expect(container.textContent).toContain('k. A.');
  });

  it('makes only a card with a target a button and sets its hash on a click (PG-12, A-13)', async () => {
    const { onNavigate } = renderGrid();
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveTextContent('Einnahmen');
    await userEvent.click(buttons[0]);
    expect(onNavigate).toHaveBeenCalledWith('#bericht/einnahmen');
  });

  it('describes the trend with its months (D-33)', () => {
    const { container } = renderGrid();
    expect(container.textContent).toContain('Einnahmen je abgeschlossenem Monat, Jänner–März 2026.');
  });

  it('shows 2 columns below the breakpoint "xl" and 4 from it on (C-29, V11)', () => {
    const grid = (container: HTMLElement) => container.querySelector('[data-test-subj="metricGrid"]')!.className;
    const narrow = renderGrid();
    expect(grid(narrow.container)).toMatch(/-stretch-2-/);
    narrow.unmount();
    const width = window.innerWidth;
    window.innerWidth = 1400;
    try {
      expect(grid(renderGrid().container)).toMatch(/-stretch-4-/);
    } finally {
      window.innerWidth = width;
    }
  });
});
