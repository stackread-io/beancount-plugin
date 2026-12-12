// Shared start of the two pages of plugin/ui: the app "Haushaltsbuch" (index.html, src/main.tsx)
// and the catalog (katalog.html, src/katalog.tsx).
// EUI pages (CR-15, IM-1): utilities/provider/, utilities/i18n/, dataviz/theming/.
import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { EuiContext, EuiProvider } from '@elastic/eui';
import { EuiThemeBorealis } from '@elastic/eui-theme-borealis';
// The layout rules of @elastic/charts (legend, tooltip, annotation markers). Without them a chart
// stays empty. EUI already gives the other styles, so the file "theme_only" is enough. Both pages
// have only the light mode, so they load only the light file.
import '@elastic/charts/dist/theme_only_light.css';
import { euiI18nMapping } from './i18n';

/** Render a page into the element "root" with the theme and the German texts of EUI. */
export function mount(page: ReactNode): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <EuiProvider theme={EuiThemeBorealis} colorMode="light">
        <EuiContext i18n={{ mapping: euiI18nMapping }}>{page}</EuiContext>
      </EuiProvider>
    </StrictMode>,
  );
}
