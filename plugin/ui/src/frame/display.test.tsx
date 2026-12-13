import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { useEuiTheme } from '@elastic/eui';
import { CHART_STYLES_ATTRIBUTE } from '../chart/ChartStyles';
import { stubSystem } from '../test/systemSettings';
import {
  COLOR_MODE_STORAGE_KEY,
  DisplayProvider,
  HIGH_CONTRAST_STORAGE_KEY,
  loadColorMode,
  loadHighContrast,
  useDisplay,
  type Display,
} from './display';

let display: Display;

/** Shows the active modes of the theme and gives the test the functions of useDisplay(). */
function Probe() {
  const { colorMode, highContrastMode } = useEuiTheme();
  display = useDisplay();
  return (
    <p>
      {colorMode} {String(highContrastMode)}
    </p>
  );
}

const renderProvider = () =>
  render(
    <DisplayProvider>
      <Probe />
    </DisplayProvider>,
  );

const chartStyles = () =>
  [...document.head.querySelectorAll(`style[${CHART_STYLES_ATTRIBUTE}]`)].map((element) =>
    element.getAttribute(CHART_STYLES_ATTRIBUTE),
  );

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('DisplayProvider without a saved choice', () => {
  it('shows the light mode without high contrast on a system with the default settings', () => {
    renderProvider();
    expect(screen.getByText('LIGHT false')).toBeInTheDocument();
  });

  it('follows a system in the dark mode', () => {
    stubSystem('(prefers-color-scheme: dark)');
    renderProvider();
    expect(screen.getByText('DARK false')).toBeInTheDocument();
  });

  it('follows a system that prefers more contrast', () => {
    stubSystem('(prefers-contrast: more)');
    renderProvider();
    expect(screen.getByText('LIGHT preferred')).toBeInTheDocument();
  });

  it('saves nothing until the user selects a mode', () => {
    stubSystem('(prefers-color-scheme: dark)');
    renderProvider();
    expect(window.localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(HIGH_CONTRAST_STORAGE_KEY)).toBeNull();
  });
});

describe('DisplayProvider with a choice of the user', () => {
  it('changes the color mode, saves it and shows it after a new mount', () => {
    const first = renderProvider();
    act(() => display.setColorMode('dark'));
    expect(screen.getByText('DARK false')).toBeInTheDocument();
    expect(window.localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBe('dark');
    first.unmount();
    renderProvider();
    expect(screen.getByText('DARK false')).toBeInTheDocument();
  });

  it('changes the high contrast mode, saves it and shows it after a new mount', () => {
    const first = renderProvider();
    act(() => display.setHighContrast(true));
    expect(screen.getByText('LIGHT preferred')).toBeInTheDocument();
    expect(window.localStorage.getItem(HIGH_CONTRAST_STORAGE_KEY)).toBe('true');
    first.unmount();
    renderProvider();
    expect(screen.getByText('LIGHT preferred')).toBeInTheDocument();
  });

  it('puts the saved choice before the system setting', () => {
    stubSystem('(prefers-color-scheme: dark)', '(prefers-contrast: more)');
    window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, 'light');
    window.localStorage.setItem(HIGH_CONTRAST_STORAGE_KEY, 'false');
    renderProvider();
    expect(screen.getByText('LIGHT false')).toBeInTheDocument();
  });

  it('ignores a saved value that is not valid', () => {
    window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, 'blue');
    window.localStorage.setItem(HIGH_CONTRAST_STORAGE_KEY, 'yes');
    expect(loadColorMode()).toBeUndefined();
    expect(loadHighContrast()).toBeUndefined();
    renderProvider();
    expect(screen.getByText('LIGHT false')).toBeInTheDocument();
  });
});

describe('DisplayProvider with a blocked storage', () => {
  it('follows the system setting and still changes the modes', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    renderProvider();
    expect(screen.getByText('LIGHT false')).toBeInTheDocument();
    act(() => display.setColorMode('dark'));
    act(() => display.setHighContrast(true));
    expect(screen.getByText('DARK preferred')).toBeInTheDocument();
  });
});

describe('chart styles of DisplayProvider (D-2)', () => {
  it('holds one style element with the chart styles of the active color mode', () => {
    const { unmount } = renderProvider();
    expect(chartStyles()).toEqual(['light']);
    act(() => display.setColorMode('dark'));
    expect(chartStyles()).toEqual(['dark']);
    act(() => display.setColorMode('light'));
    expect(chartStyles()).toEqual(['light']);
    unmount();
    expect(chartStyles()).toEqual([]);
  });

  it('puts the text of the CSS file of the color mode into the style element', () => {
    const text = () => document.head.querySelector(`style[${CHART_STYLES_ATTRIBUTE}]`)!.textContent!;
    renderProvider();
    const light = text();
    act(() => display.setColorMode('dark'));
    const dark = text();
    // Both files have the layout rules of the tooltip. Only the dark file has the dark background.
    expect(light).toContain('.echTooltip');
    expect(dark).toContain('.echTooltip');
    expect(dark).not.toBe(light);
    expect(dark).toContain('background-color:#050f21');
    expect(light).not.toContain('background-color:#050f21');
  });

  it('loads the dark chart styles on a system in the dark mode', () => {
    stubSystem('(prefers-color-scheme: dark)');
    renderProvider();
    expect(chartStyles()).toEqual(['dark']);
  });
});
