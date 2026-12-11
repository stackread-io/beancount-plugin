import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EuiProvider } from '@elastic/eui';
import { ThresholdChart } from './ThresholdChart';

const TITLE = 'Ausgaben für Lebensmittel in €, Summe bis zum Tag, November 2026';
const DESCRIPTION = 'Die Summe der Ausgaben liegt ab dem 18.11.2026 über dem Plan von 600 €.';

// jsdom has no layout. This ResizeObserver reports a size, so the chart renders its elements.
// jsdom cannot draw on a canvas. getContext gives null, so the chart skips the drawing.
const originalResizeObserver = window.ResizeObserver;
const originalGetContext = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof originalGetContext;
  window.ResizeObserver = class {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
      const entry = { target, contentRect: { width: 800, height: 280 } } as ResizeObserverEntry;
      this.callback([entry], this as unknown as ResizeObserver);
    }
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterAll(() => {
  window.ResizeObserver = originalResizeObserver;
  HTMLCanvasElement.prototype.getContext = originalGetContext;
});

function renderChart() {
  return render(
    <EuiProvider colorMode="light">
      <ThresholdChart
        title={TITLE}
        description={DESCRIPTION}
        actualLabel="Ist"
        planLabel="Plan"
        data={[
          { date: '2026-11-17', value: 590 },
          { date: '2026-11-18', value: 630 },
        ]}
        threshold={600}
        bandLabel="Über Plan"
        bandExplanation="Über Plan: schattierter Bereich über der Linie „Plan“ (600 €)"
        marker={{ date: '2026-11-18', label: 'Plan überschritten am 18.11.2026' }}
      />
    </EuiProvider>,
  );
}

describe('ThresholdChart', () => {
  it('shows the title with measure, unit and period as a heading (D-5, D-7)', () => {
    renderChart();
    expect(screen.getByRole('heading', { name: TITLE, level: 2 })).toBeInTheDocument();
  });

  it('gives the chart its title as accessible name and its main message as description (D-31, D-33)', () => {
    const { container } = renderChart();
    const title = screen.getByRole('heading', { name: TITLE });
    const description = screen.getByText(DESCRIPTION);
    const chart = container.querySelector(`[aria-labelledby="${title.id}"]`);
    expect(chart).not.toBeNull();
    expect(chart).toHaveAttribute('aria-describedby', description.id);
    expect(chart).toHaveAccessibleName(TITLE);
    expect(chart).toHaveAccessibleDescription(DESCRIPTION);
  });

  it('explains the band and the marker in text, not by color alone (D-36, CR-4)', () => {
    renderChart();
    expect(screen.getByText(/^Über Plan: schattierter Bereich über der Linie „Plan“/)).toHaveTextContent(
      'Über Plan: schattierter Bereich über der Linie „Plan“ (600 €)',
    );
    expect(screen.getAllByText('Plan überschritten am 18.11.2026').length).toBeGreaterThan(0);
  });
});
