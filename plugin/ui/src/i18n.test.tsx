import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EuiContext, EuiI18n } from '@elastic/eui';
import { euiI18nMapping } from './i18n';

describe('euiI18nMapping (CR-1)', () => {
  it('replaces the English default of an EUI token with German text', () => {
    render(
      <EuiContext i18n={{ mapping: euiI18nMapping }}>
        <EuiI18n token="euiSideNav.mobileToggleAriaLabel" default="Toggle navigation" />
      </EuiContext>,
    );
    expect(screen.getByText('Menü öffnen oder schließen')).toBeInTheDocument();
  });

  it('writes the count of search results with the shared format', () => {
    const results = euiI18nMapping['euiSelectable.searchResults'] as (v: object) => string;
    expect(results({ resultsLength: 1 })).toBe('1 Ergebnis verfügbar');
    expect(results({ resultsLength: 1234 })).toBe('1.234 Ergebnisse verfügbar');
  });
});
