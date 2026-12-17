// Helpers for the tests of the scale of headings (dev/design-standard/pages.md, PG-16 to PG-18).
import { expect } from 'vitest';

/** The levels of the h1 to h4 elements under `root`, in the order of the document. */
export function headingLevels(root: ParentNode = document.body): number[] {
  return Array.from(root.querySelectorAll('h1, h2, h3, h4')).map((heading) => Number(heading.tagName.slice(1)));
}

/**
 * PG-18: the heading levels skip no level. Each heading is at most one level under the heading
 * before it. The first heading is `firstLevel`: 1 on a page, 2 in a part of a page.
 */
export function expectNoSkippedLevel(root: ParentNode = document.body, firstLevel = 1): void {
  const levels = headingLevels(root);
  expect(levels.length).toBeGreaterThan(0);
  expect(levels[0]).toBe(firstLevel);
  levels.forEach((level, index) => {
    if (index > 0) expect(level, `heading ${index + 1} of ${levels.join(', ')}`).toBeLessThanOrEqual(levels[index - 1] + 1);
  });
}

/**
 * The size of `EuiTitle` on a heading: "xxs", "xs", "s", "m" or "l". EUI puts the size into the
 * label of the class of the heading, for example "css-1x2y3z-euiTitle-xs".
 */
export function titleSize(heading: HTMLElement): string | undefined {
  return heading.className.match(/euiTitle-(xxxs|xxs|xs|s|m|l)\b/)?.[1];
}
