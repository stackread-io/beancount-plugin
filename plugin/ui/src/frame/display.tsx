// Display modes of the app (PG-14): the color mode (light or dark) and the high contrast mode.
// EUI page (read December 2026, CR-15, IM-1): utilities/provider/ (EuiProvider: colorMode "light"
// or "dark", highContrastMode true or false; undefined follows the system setting; use one
// EuiProvider for each page; the system setting "forced-colors" overrides highContrastMode).
// Rules: PG-14 (four display modes), TB-10 (the app keeps the choice of the user, as for the rows
// of a list), D-2 (the chart styles follow the color mode).
// A component reads the active modes from useEuiTheme() (colorMode, highContrastMode), and
// changes them with useDisplay().
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { EuiProvider } from '@elastic/eui';
import { EuiThemeBorealis } from '@elastic/eui-theme-borealis';
import { ChartStyles } from '../chart/ChartStyles';

export type ColorMode = 'light' | 'dark';

/** The keys of the two choices in localStorage. */
export const COLOR_MODE_STORAGE_KEY = 'beancount-plugin.display.colorMode';
export const HIGH_CONTRAST_STORAGE_KEY = 'beancount-plugin.display.highContrast';

export interface Display {
  /** Select the light or the dark mode and save the choice. */
  setColorMode: (mode: ColorMode) => void;
  /** Switch the high contrast mode on or off and save the choice. */
  setHighContrast: (on: boolean) => void;
}

// Without a DisplayProvider, the two functions do nothing: a component test can render the frame
// in a plain EuiProvider.
const DisplayContext = createContext<Display>({ setColorMode: () => {}, setHighContrast: () => {} });

/** The functions that change the display modes. */
export function useDisplay(): Display {
  return useContext(DisplayContext);
}

/** The saved value of a key, or null if nothing is saved or the storage is blocked. */
function load(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Save a choice. A blocked storage is not an error: the mode stays until the page closes. */
function save(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The app still shows the selected mode.
  }
}

/** The saved color mode. undefined: no valid choice is saved, so the system setting applies. */
export function loadColorMode(): ColorMode | undefined {
  const saved = load(COLOR_MODE_STORAGE_KEY);
  return saved === 'light' || saved === 'dark' ? saved : undefined;
}

/** The saved high contrast mode. undefined: no valid choice is saved, so the system setting applies. */
export function loadHighContrast(): boolean | undefined {
  const saved = load(HIGH_CONTRAST_STORAGE_KEY);
  return saved === 'true' ? true : saved === 'false' ? false : undefined;
}

/**
 * EuiProvider with the display modes of the user. Each mode follows the system setting until the
 * user selects a value. The provider also loads the chart styles of the active color mode.
 */
export function DisplayProvider({ children }: { children: ReactNode }) {
  const [colorMode, setColorModeState] = useState(loadColorMode);
  const [highContrast, setHighContrastState] = useState(loadHighContrast);

  const setColorMode = useCallback((mode: ColorMode) => {
    save(COLOR_MODE_STORAGE_KEY, mode);
    setColorModeState(mode);
  }, []);
  const setHighContrast = useCallback((on: boolean) => {
    save(HIGH_CONTRAST_STORAGE_KEY, String(on));
    setHighContrastState(on);
  }, []);
  const display = useMemo(() => ({ setColorMode, setHighContrast }), [setColorMode, setHighContrast]);

  return (
    <EuiProvider theme={EuiThemeBorealis} colorMode={colorMode} highContrastMode={highContrast}>
      <ChartStyles />
      <DisplayContext.Provider value={display}>{children}</DisplayContext.Provider>
    </EuiProvider>
  );
}
