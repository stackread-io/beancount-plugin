// The system settings of a test (PG-14): the media queries that match, for example
// "(prefers-color-scheme: dark)", "(prefers-contrast: more)" or "(forced-colors: active)".
// EuiProvider reads them when it has no colorMode or no highContrastMode.
// Call vi.restoreAllMocks() after the test.
import { vi } from 'vitest';

export function stubSystem(...matching: string[]): void {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: matching.includes(query),
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}
