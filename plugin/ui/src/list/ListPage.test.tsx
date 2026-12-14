import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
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

describe('ListPage empty state (ST-3)', () => {
  const section = () => screen.getByRole('main').querySelector('section');

  it('centers the empty state of a list without rows vertically and horizontally', () => {
    renderPage(config(), []);
    expect(screen.getByRole('heading', { name: 'Noch keine Einträge' }).closest('section')).toBe(section());
    expect(section()?.className).toMatch(/euiPageSection-grow.*center/);
  });

  it('keeps a list with rows and a list that loads at the top', () => {
    renderPage(config());
    expect(section()?.className).not.toMatch(/center|grow/);
    cleanup();
    renderWithEui(
      <EuiPageTemplate>
        <ListPage config={config()} items={[]} isLoading />
      </EuiPageTemplate>,
    );
    expect(section()?.className).not.toMatch(/center|grow/);
  });
});

describe('ListPage header (PG-1, CR-8, S-9, BU-4)', () => {
  it('shows the title, the description and the list', () => {
    renderPage(config());
    expect(screen.getByRole('heading', { name: 'Einträge', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Alle Einträge des Testbuchs.')).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('shows a badge in the header and a banner above the list', () => {
    renderWithEui(
      <EuiPageTemplate>
        <ListPage config={config()} items={rows} headerBadge="Testbuch" banner={<p>Das Buch kann nicht gelesen werden</p>} />
      </EuiPageTemplate>,
    );
    expect(document.querySelector('.euiPageHeader .euiBadge')).toHaveTextContent('Testbuch');
    const banner = screen.getByText('Das Buch kann nicht gelesen werden');
    const table = screen.getByRole('table');
    expect(banner.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows no badge without `headerBadge`', () => {
    renderPage(config());
    expect(document.querySelector('.euiPageHeader .euiBadge')).toBeNull();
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

describe('ListPage search text in the URL hash (spec #81 Q7, PG-3)', () => {
  const searchBox = () => screen.getByRole('searchbox', { name: 'Einträge durchsuchen' }) as HTMLInputElement;
  const type = (value: string) => fireEvent.change(searchBox(), { target: { value } });

  afterEach(() => {
    window.history.replaceState(null, '', window.location.pathname);
  });

  it('shows the search text of the hash in the field and filters the table', () => {
    window.location.hash = '#eintraege?q=name%3Azweite';
    renderPage(config());
    expect(searchBox()).toHaveValue('name:zweite');
    expect(screen.getByText('1 von 1 Eintrag')).toBeInTheDocument();
    expect(screen.getByText('Zweite')).toBeInTheDocument();
    expect(screen.queryByText('Erste')).not.toBeInTheDocument();
  });

  it('writes each change of the search text into "?q=" with history.replaceState', () => {
    window.location.hash = '#eintraege';
    renderPage(config());
    const replaceState = vi.spyOn(window.history, 'replaceState');
    const entries = window.history.length;
    type('name:erste');
    expect(window.location.hash).toBe('#eintraege?q=name%3Aerste');
    expect(searchBox()).toHaveValue('name:erste');
    type('name>1');
    expect(window.location.hash).toBe('#eintraege?q=name%3E1');
    expect(replaceState).toHaveBeenCalledTimes(2);
    expect(window.history.length).toBe(entries);
    replaceState.mockRestore();
  });

  it('removes "?q=" for an empty search text and with "Filter zurücksetzen"', () => {
    window.location.hash = '#eintraege?q=name%3Aerste';
    renderPage(config());
    type('');
    expect(window.location.hash).toBe('#eintraege');
    type('erste');
    expect(window.location.hash).toBe('#eintraege?q=erste');
    fireEvent.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    expect(window.location.hash).toBe('#eintraege');
    expect(searchBox()).toHaveValue('');
  });

  it('follows a change of the hash, for example the "back" button of the browser', () => {
    window.location.hash = '#eintraege?q=name%3Aerste';
    renderPage(config());
    act(() => {
      window.location.hash = '#eintraege?q=name%3Azweite';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(searchBox()).toHaveValue('name:zweite');
    expect(screen.getByText('Zweite')).toBeInTheDocument();
    act(() => {
      window.location.hash = '#eintraege';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(searchBox()).toHaveValue('');
    expect(screen.getByText('1–2 von 2 Einträge')).toBeInTheDocument();
  });
});
