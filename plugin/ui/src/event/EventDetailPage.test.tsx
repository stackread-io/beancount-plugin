import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiPageTemplate, EuiProvider } from '@elastic/eui';
import { EventPage, eventTabHref } from '../catalog/EventPage';
import { EventDetailPage, type EventDetailPageProps, type EventHistoryItem } from './EventDetailPage';
import { NBSP } from '../format';

function renderInTemplate(node: React.ReactNode) {
  return render(
    <EuiProvider colorMode="light">
      <EuiPageTemplate>{node}</EuiPageTemplate>
    </EuiProvider>,
  );
}

const BASE: EventDetailPageProps = {
  title: 'Test',
  status: { label: 'Über Plan', severity: 'warning' },
  primaryAction: { label: 'Plan anpassen' },
  facts: [],
  chart: null,
  history: {
    title: 'Frühere Überschreitungen',
    columns: { period: 'Zeitraum', event: 'Ereignis', value: 'Über Plan' },
    texts: { singular: 'Überschreitung', plural: 'Überschreitungen', searchPlaceholder: 'Überschreitungen durchsuchen' },
    items: [],
    noResults: { title: 'Keine Überschreitungen gefunden', body: 'Text.' },
    empty: { title: 'Keine früheren Überschreitungen', body: 'Text.' },
  },
  tabHref: (id) => `#t/${id}`,
};

describe('EventDetailPage with the demo data', () => {
  it('shows the title as a sentence with the value formatted by format.ts (CR-6, F-1, F-10)', () => {
    renderInTemplate(<EventPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: `Lebensmittel: 412${NBSP}€ über Plan im November 2026` }),
    ).toBeInTheDocument();
  });

  it('has one primary action, at the right end of the page header (PG-1, CR-8, BU-4)', () => {
    const { container } = renderInTemplate(<EventPage />);
    const header = container.querySelector('.euiPageHeader') as HTMLElement;
    const buttons = within(header).getAllByRole('link');
    expect(buttons).toHaveLength(1);
    // rightSideItems: the first item is at the right end of the header.
    const rightSide = header.querySelector('[class*="euiPageHeaderContent__rightSideItems"]') as HTMLElement;
    expect(rightSide).toContainElement(buttons[0]);
    expect(within(rightSide).getAllByRole('link')[0]).toBe(buttons[0]);
    expect(buttons[0]).toHaveTextContent('Plan anpassen');
    expect(buttons[0].className).toMatch(/fill/);
  });

  it('has no button in the page header without a primary action (BU-4)', () => {
    const { primaryAction: _primaryAction, ...withoutAction } = BASE;
    renderInTemplate(<EventDetailPage {...withoutAction} />);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(document.querySelector('.euiPageHeader .euiButton')).toBeNull();
  });

  it('shows 4 facts in a description list, the status as a badge with text (BU-5, PG-11, CR-4)', () => {
    const { container } = renderInTemplate(<EventPage />);
    const titles = Array.from(container.querySelectorAll('.euiDescriptionList__title')).map((el) => el.textContent);
    expect(titles).toEqual(['Ist', 'Plan', 'Zeitraum', 'Status']);
    const descriptions = Array.from(container.querySelectorAll('.euiDescriptionList__description'));
    expect(descriptions[0]).toHaveProperty('textContent', `1.012${NBSP}€`);
    expect(descriptions[1]).toHaveProperty('textContent', `600${NBSP}€`);
    expect(descriptions[2]).toHaveTextContent('November 2026');
    expect(descriptions[3].querySelector('.euiBadge')).toHaveTextContent('Über Plan');
  });

  it('has no row of metric tiles at the top of the page (AP-1)', () => {
    const { container } = renderInTemplate(<EventPage />);
    expect(container.querySelector('.euiStat')).toBeNull();
  });

  it('shows the tabs as links that keep the tab in the hash (PG-3)', () => {
    renderInTemplate(<EventPage subPath="plan" />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Übersicht', 'Plan']);
    expect(tabs[0]).toHaveAttribute('href', eventTabHref('uebersicht'));
    expect(tabs[1]).toHaveAttribute('href', '#ereignis/plan');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Plan pro Monat')).toBeInTheDocument();
    expect(screen.queryByText('Frühere Überschreitungen')).toBeNull();
  });

  it('shows the earlier events in the history panel, each value through format.ts (F-13)', async () => {
    renderInTemplate(<EventPage />);
    const table = screen.getByRole('table');
    // EuiBasicTable renders its caption with a short delay (EuiDelayRender).
    expect(await within(table).findByText(/Frühere Überschreitungen/)).toBeInTheDocument();
    expect(within(table).getByText('Juli 2026')).toBeInTheDocument();
    const values = Array.from(table.querySelectorAll('tbody tr')).map(
      (row) => row.querySelectorAll('td')[2].querySelector('.eui-textNumber')?.textContent,
    );
    expect(values).toEqual([`85${NBSP}€`, `140${NBSP}€`]);
  });

  it('gives the history table the search toolbar and the count line (TB-2, TB-13)', () => {
    renderInTemplate(<EventPage />);
    expect(screen.getByRole('searchbox', { name: 'Überschreitungen durchsuchen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Suchsyntax anzeigen' })).toBeInTheDocument();
    expect(screen.getByText('2 von 2 Überschreitungen')).toBeInTheDocument();
  });

  it('shows an empty state with an action when there are no earlier events (ST-1)', () => {
    renderInTemplate(<EventPage withoutHistory />);
    expect(screen.getByRole('heading', { name: 'Keine früheren Überschreitungen' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Plan anzeigen' })).toHaveAttribute('href', '#ereignis/plan');
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('EventDetailPage history search (TB-13, spec #247)', () => {
  const ITEMS: EventHistoryItem[] = [
    { id: 'a', period: '2026-09', event: 'Schulbeginn: Schuhe und Jacke', value: 143 },
    { id: 'b', period: '2026-05', event: 'Familienfeier mit 20 Gästen', value: -77 },
    { id: 'c', period: '2026-02', event: 'Nachzahlung aus der Jahresabrechnung', value: 1280 },
  ];
  const props = (history: Partial<EventDetailPageProps['history']> = {}): EventDetailPageProps => ({
    ...BASE,
    history: {
      ...BASE.history,
      columns: { period: 'Monat', event: 'Notiz', value: 'Unterschied' },
      valueType: 'signedAmount',
      texts: {
        singular: 'Unterschied',
        plural: 'Unterschiede',
        pluralDative: 'Unterschieden',
        searchPlaceholder: 'Unterschiede durchsuchen',
      },
      items: ITEMS,
      noResults: { title: 'Keine Unterschiede gefunden', body: 'Kein Unterschied passt zur Suche.' },
      ...history,
    },
  });
  const bodyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
  const cellTexts = (row: HTMLElement) =>
    within(row)
      .getAllByRole('cell')
      .map((cell) => (cell.querySelector('.euiTableCellContent')?.textContent ?? '').replaceAll(NBSP, ' '));

  it('shows only the rows with a word of the event and tells "N von M" in the count line', async () => {
    renderInTemplate(<EventDetailPage {...props()} />);
    expect(screen.getByText('3 von 3 Unterschieden')).toBeInTheDocument();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' }), 'familienfeier');
    await waitFor(() => expect(bodyRows()).toHaveLength(1));
    expect(cellTexts(bodyRows()[0])).toEqual(['Mai 2026', 'Familienfeier mit 20 Gästen', '−77 €']);
    expect(screen.getByText('1 von 3 Unterschieden')).toBeInTheDocument();
  });

  it('reads the fields of the column titles: a value as a number (H-28, H-30)', async () => {
    renderInTemplate(<EventDetailPage {...props()} />);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' }), 'unterschied>100');
    await waitFor(() => expect(bodyRows()).toHaveLength(2));
    expect(bodyRows().map((row) => cellTexts(row)[0])).toEqual(['September 2026', 'Februar 2026']);
  });

  it('aligns the value right, with tabular numerals, formatted by format.ts (PG-4, PG-7, F-13)', () => {
    renderInTemplate(<EventDetailPage {...props()} />);
    const rows = bodyRows();
    expect(rows.map((row) => cellTexts(row)[2])).toEqual(['+143 €', '−77 €', '+1.280 €']);
    rows.forEach((row) => {
      const cell = within(row).getAllByRole('cell')[2];
      expect(cell.querySelector('.euiTableCellContent')!.className).toMatch(/right/);
      expect(cell.querySelector('.eui-textNumber')).not.toBeNull();
    });
    const header = within(screen.getByRole('table')).getAllByRole('columnheader')[2];
    expect(header.querySelector('.euiTableCellContent')!.className).toMatch(/right/);
  });

  it('shows the empty state of the search with "Filter zurücksetzen" (ST-2, FL-9)', async () => {
    renderInTemplate(<EventDetailPage {...props()} />);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' }), 'urlaub');
    expect(await screen.findByRole('heading', { name: 'Keine Unterschiede gefunden' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    await userEvent.click(screen.getAllByRole('button', { name: 'Filter zurücksetzen' }).at(-1)!);
    await waitFor(() => expect(bodyRows()).toHaveLength(3));
  });

  it('takes the search text of the page and tells each change (PG-3)', async () => {
    const changes: string[] = [];
    renderInTemplate(<EventDetailPage {...props({ query: 'jahresabrechnung', onQueryChange: (text) => changes.push(text) })} />);
    expect(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' })).toHaveValue('jahresabrechnung');
    await waitFor(() => expect(bodyRows()).toHaveLength(1));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' }), 'x');
    expect(changes).toEqual(['jahresabrechnungx']);
  });

  it('keeps the empty state of the history without the toolbar (ST-1)', () => {
    renderInTemplate(<EventDetailPage {...props({ items: [] })} />);
    expect(screen.getByRole('heading', { name: 'Keine früheren Überschreitungen' })).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });
});

describe('EventDetailPage back link (PG-2)', () => {
  it('shows the link back to the parent page before the title', () => {
    renderInTemplate(<EventDetailPage {...BASE} backLink={{ label: 'Zurück zu Jahresbericht', href: '#bericht' }} />);
    const back = screen.getByRole('link', { name: 'Zurück zu Jahresbericht' });
    expect(back).toHaveAttribute('href', '#bericht');
    const title = screen.getByRole('heading', { level: 1 });
    expect(back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows no link back and no breadcrumbs without a parent page', () => {
    renderInTemplate(<EventDetailPage {...BASE} />);
    expect(screen.queryByRole('link', { name: /^Zurück zu/ })).toBeNull();
    expect(document.querySelector('.euiBreadcrumbs')).toBeNull();
  });
});

describe('EventDetailPage limits', () => {
  it('accepts 3 facts and the status, not more (BU-5)', () => {
    const fact = { title: 'A', description: '1' };
    expect(() => renderInTemplate(<EventDetailPage {...BASE} facts={[fact, fact, fact, fact]} />)).toThrow(/BU-5/);
  });

  it('accepts 6 tabs at maximum (BU-6)', () => {
    const tabs = [1, 2, 3, 4, 5, 6].map((n) => ({ id: `t${n}`, label: `T${n}`, content: null }));
    expect(() => renderInTemplate(<EventDetailPage {...BASE} tabs={tabs} />)).toThrow(/BU-6/);
  });

  it('selects the first tab for an unknown tab id', () => {
    renderInTemplate(<EventDetailPage {...BASE} selectedTabId="xyz" />);
    expect(screen.getByRole('tab', { name: 'Übersicht' })).toHaveAttribute('aria-selected', 'true');
  });
});
