import { describe, expect, it } from 'vitest';
import { MINUS, NBSP } from '../format';
import { renderWithEui } from '../test/renderWithEui';
import { ChangeIndicator, changeIcon } from './ChangeIndicator';

describe('ChangeIndicator (F-2, F-4, F-7, CR-4, AP-2)', () => {
  it.each([
    [105, `+105${NBSP}%`, 'sortUp'],
    [-12, `${MINUS}12${NBSP}%`, 'sortDown'],
    [0.2, `±0${NBSP}%`, 'minus'],
    [-0.4, `±0${NBSP}%`, 'minus'],
    [null, 'Neu', 'sparkles'],
  ])('shows %s as "%s" with the icon %s and a text', (percent, text, icon) => {
    const { container } = renderWithEui(<ChangeIndicator percent={percent} />);
    // The exact text, with the minus sign U+2212 and the no-break space U+00A0.
    expect(container.textContent).toBe(text);
    expect(changeIcon(percent)).toBe(icon);
    // The icon is decoration; the text carries the meaning, not a color (CR-4).
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
