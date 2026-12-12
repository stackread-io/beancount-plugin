// Give the charts of @elastic/charts a size in jsdom, so that they render their accessible elements.
// jsdom has no layout: this ResizeObserver reports a size. jsdom cannot draw on a canvas:
// getContext gives null, so the chart skips the drawing. Call it in a test file at the top level.
import { afterAll, beforeAll } from 'vitest';

export function stubChartSize(width = 800, height = 280): void {
  const originalResizeObserver = window.ResizeObserver;
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  beforeAll(() => {
    HTMLCanvasElement.prototype.getContext = (() => null) as typeof originalGetContext;
    window.ResizeObserver = class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        // EuiCallOut reads borderBoxSize, the charts read contentRect.
        const box = [{ inlineSize: width, blockSize: height }];
        const entry = {
          target,
          contentRect: { width, height },
          borderBoxSize: box,
          contentBoxSize: box,
        } as unknown as ResizeObserverEntry;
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
}
