import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { EuiPageTemplate } from '@elastic/eui';
import { renderWithEui } from '../test/renderWithEui';
import { HeaderButtons, ListPage, MetricRow } from './ListPage';
import type { HeaderActions, ListConfig } from './types';

interface Row {
  id: string;
  name: string;
}

const rows: Row[] = [
  { id: '1', name: 'Erste' },
  { id: '2', name: 'Zweite' },
];

function config(overrides: Partial<ListConfig<Row>> = {}): ListConfig<Row> {
  return {
    title: 'Einträge',
    description: 'Alle Einträge des Testbuchs.',
    itemId: 'id',
    texts: {
      singular: 'Eintrag',
      plural: 'Einträge',
      searchPlaceholder: 'Einträge durchsuchen',
      firstUse: { title: 'Noch keine Einträge', body: 'Nach dem Import stehen die Einträge hier.' },
      noResults: { title: 'Keine Einträge gefunden', body: 'Kein Eintrag passt zur Suche oder zum Filter.' },
    },
    columns: [{ field: 'name', name: 'Name', type: 'text' }],
    searchFields: ['name'],
    ...overrides,
  };
}

function renderPage(pageConfig: ListConfig<Row>, items: Row[] = rows) {
  return renderWithEui(
    <EuiPageTemplate>
      <ListPage config={pageConfig} items={items} />
    </EuiPageTemplate>,
  );
}

describe('ListPage header (PG-1, CR-8, S-9, BU-4)', () => {
  it('shows the title, the description and the list', () => {
    renderPage(config());
    expect(screen.getByRole('heading', { name: 'Einträge', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Alle Einträge des Testbuchs.')).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('orders the buttons: empty, secondary, then the one primary button at the right end', () => {
    const onClick = () => undefined;
    renderPage(
      config({
        headerActions: {
          primary: { label: 'Eintrag anlegen', onClick },
          secondary: [{ label: 'Kontoauszug importieren', onClick }],
          empty: [{ label: 'Hilfe öffnen', onClick }],
        },
      }),
    );
    const header = screen.getByRole('heading', { level: 1 }).closest('header') ?? document.body;
    const labels = within(header as HTMLElement)
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(labels).toEqual(['Hilfe öffnen', 'Kontoauszug importieren', 'Eintrag anlegen']);
    const primary = screen.getByRole('button', { name: 'Eintrag anlegen' });
    expect(primary.className).toMatch(/fill/);
    expect(screen.getByRole('button', { name: 'Kontoauszug importieren' }).className).not.toMatch(/fill/);
  });

  it('does not accept a second primary action', () => {
    const onClick = () => undefined;
    const twoPrimary: HeaderActions = {
      // @ts-expect-error A page header has one primary action, not a list (CR-8, BU-4).
      primary: [
        { label: 'Eintrag anlegen', onClick },
        { label: 'Regel anlegen', onClick },
      ],
    };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderWithEui(<HeaderButtons actions={twoPrimary} onResult={() => undefined} />)).toThrow(
      /one primary action/,
    );
  });

  it('shows the result of a header action in a toast', async () => {
    renderPage(
      config({ headerActions: { primary: { label: 'Eintrag anlegen', onClick: () => ({ message: 'Eintrag angelegt' }) } } }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Eintrag anlegen' }));
    expect(await screen.findByText('Eintrag angelegt')).toBeInTheDocument();
  });
});

describe('ListPage metric row (B-1, B-6, BU-5)', () => {
  it('shows no metric row without metrics', () => {
    renderPage(config());
    expect(document.querySelector('.euiStat')).toBeNull();
  });

  it('shows each demo metric in its own panel', () => {
    renderPage(
      config({
        metrics: (items) => [
          { label: 'Einträge', value: String(items.length) },
          { label: 'Offen', value: '1' },
        ],
      }),
    );
    const stats = document.querySelectorAll('.euiStat');
    expect(stats).toHaveLength(2);
    stats.forEach((stat) => expect(stat.closest('.euiPanel')).not.toBeNull());
    expect(new Set([...stats].map((stat) => stat.closest('.euiPanel'))).size).toBe(2);
    expect(within(stats[0] as HTMLElement).getByText('2')).toBeInTheDocument();
  });

  it('does not accept more than 4 metrics', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const five = ['A', 'B', 'C', 'D', 'E'].map((label) => ({ label, value: '1' }));
    expect(() => renderWithEui(<MetricRow metrics={five} />)).toThrow(/4 metrics at maximum/);
  });
});
