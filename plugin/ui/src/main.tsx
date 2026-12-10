// Entry point of the catalog page. EUI pages (CR-15, IM-1): utilities/provider/, utilities/i18n/.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { EuiContext, EuiProvider } from '@elastic/eui';
import { EuiThemeBorealis } from '@elastic/eui-theme-borealis';
import { Catalog } from './catalog/Catalog';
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
