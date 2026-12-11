// Contrast ratio of two colors after WCAG 2.1 (PG-12). Only for tests: they compute the contrast
// from the theme tokens. A color is "#RGB", "#RRGGBB" or "rgb(a)(r, g, b[, a])". A color with an
// alpha value is mixed over the color below it first.

type Rgb = [number, number, number];

function parse(color: string): { rgb: Rgb; alpha: number } {
  const value = color.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((digit) => digit + digit).join('') : hex[1];
    return {
      rgb: [0, 2, 4].map((index) => parseInt(digits.slice(index, index + 2), 16)) as Rgb,
      alpha: 1,
    };
  }
  const rgba = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(value);
  if (rgba) {
    return {
      rgb: [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])],
      alpha: rgba[4] === undefined ? 1 : Number(rgba[4]),
    };
  }
  throw new Error(`Unknown color format: "${color}".`);
}

/** The opaque color of `color` on top of the opaque color `below`. */
function flatten(color: string, below?: string): Rgb {
  const { rgb, alpha } = parse(color);
  if (alpha === 1) return rgb;
  if (below === undefined) throw new Error(`The color "${color}" is transparent: give the color below it.`);
  const base = flatten(below);
  return rgb.map((channel, index) => channel * alpha + base[index] * (1 - alpha)) as Rgb;
}

function luminance([r, g, b]: Rgb): number {
  const linear = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

/** The color as "rgb(r, g, b)", to compare a token with a computed style. */
export function toRgb(color: string): string {
  return `rgb(${flatten(color).map(Math.round).join(', ')})`;
}

/**
 * The contrast ratio of `foreground` on `background` (1 to 21). `below` is the opaque color under
 * a transparent background, for example the plain row under the hover color of a row.
 */
export function contrastRatio(foreground: string, background: string, below?: string): number {
  const back = flatten(background, below);
  const front = flatten(foreground, `rgb(${back.join(',')})`);
  const [light, dark] = [luminance(front), luminance(back)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}
