// Entry point of the catalog page. EUI pages (CR-15, IM-1): utilities/provider/, utilities/i18n/,
// dataviz/theming/.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { EuiContext, EuiProvider } from '@elastic/eui';
import { EuiThemeBorealis } from '@elastic/eui-theme-borealis';
import { Catalog } from './catalog/Catalog';
// The layout rules of @elastic/charts (legend, tooltip, annotation markers). Without them a chart
// stays empty. EUI already gives the other styles, so the file "theme_only" is enough. The catalog
// page has only the light mode, so it loads only the light file.
import '@elastic/charts/dist/theme_only_light.css';
import { euiI18nMapping } from './i18n';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <EuiProvider theme={EuiThemeBorealis} colorMode="light">
      <EuiContext i18n={{ mapping: euiI18nMapping }}>
        <Catalog />
      </EuiContext>
    </EuiProvider>
  </StrictMode>,
);
