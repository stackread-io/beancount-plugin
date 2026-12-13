// The CSS file of @elastic/charts for the active color mode (D-2, PG-14).
// EUI page (read December 2026, CR-15, IM-1): dataviz/theming/ (a chart gets LIGHT_THEME or
// DARK_THEME as baseTheme; TimeChart and Sparkline do that). The page does not name the CSS files.
// The package @elastic/charts has one file for each color mode: the layout rules and the colors of
// the tooltip, the legend and the annotation markers. Without a file, a chart stays empty. EUI
// already gives the other styles, so the files "theme_only" are enough.
// Both files use the same selectors, so the page must hold only one of them. Vite gives the text
// of each file ("?inline"), and this component puts the text of the active mode into one style
// element.
import { useLayoutEffect } from 'react';
import { useEuiTheme } from '@elastic/eui';
import darkStyles from '@elastic/charts/dist/theme_only_dark.css?inline';
import lightStyles from '@elastic/charts/dist/theme_only_light.css?inline';

/** The attribute of the style element. Its value is the color mode of the styles: "light" or "dark". */
export const CHART_STYLES_ATTRIBUTE = 'data-chart-styles';

/** Loads the chart styles of the active color mode. Render it once, inside EuiProvider. */
export function ChartStyles(): null {
  const { colorMode } = useEuiTheme();
  const mode = colorMode === 'DARK' ? 'dark' : 'light';

  // A layout effect: the styles change before the browser paints the new color mode.
  useLayoutEffect(() => {
    const element = document.createElement('style');
    element.setAttribute(CHART_STYLES_ATTRIBUTE, mode);
    element.textContent = mode === 'dark' ? darkStyles : lightStyles;
    // At the start of the head, as a CSS file of the build: the styles of EUI come after it.
    document.head.prepend(element);
    return () => element.remove();
  }, [mode]);

  return null;
}
