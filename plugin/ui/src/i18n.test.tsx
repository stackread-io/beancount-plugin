import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EuiContext, EuiI18n } from '@elastic/eui';
import { euiI18nMapping } from './i18n';

describe('euiI18nMapping (CR-1)', () => {
  it('replaces the English default of an EUI token with German text', () => {
    render(
      <EuiContext i18n={{ mapping: euiI18nMapping }}>
        <EuiI18n token="euiBreadcrumb.collapsedBadge.ariaLabel" default="See collapsed breadcrumbs" />
      </EuiContext>,
    );
    expect(screen.getByText('Ausgeblendete Einträge des Seitenpfads anzeigen')).toBeInTheDocument();
  });

  it('writes the count of search results with the shared format', () => {
    const results = euiI18nMapping['euiSelectable.searchResults'] as (v: object) => string;
    expect(results({ resultsLength: 1 })).toBe('1 Ergebnis verfügbar');
    expect(results({ resultsLength: 1234 })).toBe('1.234 Ergebnisse verfügbar');
  });
});
