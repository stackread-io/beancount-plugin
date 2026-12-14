// Give EuiComboBox a way to measure text in jsdom. Its input measures the width of its text with
// a canvas that is not in the document. jsdom cannot draw on a canvas: getContext gives no
// context, and the combo box fails. This stub gives a context only to a canvas outside the
// document, so a chart in the document still skips its drawing (src/test/chartSize.ts).
// Call it in a test file at the top level, after `stubChartSize()`.
import { afterAll, beforeAll } from 'vitest';

/** The width of one character in the stub, in px. */
const CHARACTER_WIDTH = 7;

export function stubTextMeasure(): void {
  let original: typeof HTMLCanvasElement.prototype.getContext;
  beforeAll(() => {
    original = HTMLCanvasElement.prototype.getContext;
    const before = original;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      if (this.isConnected || args[0] !== '2d') return (before as (...all: unknown[]) => unknown).apply(this, args);
      return { font: '', measureText: (text: string) => ({ width: text.length * CHARACTER_WIDTH }) };
    } as typeof original;
  });
  afterAll(() => {
    HTMLCanvasElement.prototype.getContext = original;
  });
}
