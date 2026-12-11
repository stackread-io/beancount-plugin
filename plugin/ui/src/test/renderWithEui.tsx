// Render a component inside EuiProvider and EuiContext with the German texts (src/i18n.ts).
import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { EuiContext, EuiProvider } from '@elastic/eui';
import { euiI18nMapping } from '../i18n';

export function renderWithEui(ui: ReactElement) {
  return render(
    <EuiProvider colorMode="light">
      <EuiContext i18n={{ mapping: euiI18nMapping }}>{ui}</EuiContext>
    </EuiProvider>,
  );
}
