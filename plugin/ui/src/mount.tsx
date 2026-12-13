// Shared start of the two pages of plugin/ui: the app "Haushaltsbuch" (index.html, src/main.tsx)
// and the catalog (katalog.html, src/katalog.tsx).
// EUI pages (CR-15, IM-1): utilities/provider/, utilities/i18n/, dataviz/theming/.
import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { EuiContext } from '@elastic/eui';
import { DisplayProvider } from './frame/display';
import { euiI18nMapping } from './i18n';

/**
 * Render a page into the element "root" with the theme, the display modes and the German texts of
 * EUI. DisplayProvider holds EuiProvider and loads the CSS file of @elastic/charts for the active
 * color mode (src/chart/ChartStyles.tsx).
 */
export function mount(page: ReactNode): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <DisplayProvider>
        <EuiContext i18n={{ mapping: euiI18nMapping }}>{page}</EuiContext>
      </DisplayProvider>
    </StrictMode>,
  );
}
