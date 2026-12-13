import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { EuiPageTemplate, EuiProvider } from '@elastic/eui';
import { EventPage, eventTabHref } from '../catalog/EventPage';
import { EventDetailPage, type EventDetailPageProps } from './EventDetailPage';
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
    items: [],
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

  it('shows the earlier events in the history panel', async () => {
    renderInTemplate(<EventPage />);
    const table = screen.getByRole('table');
    // EuiBasicTable renders its caption with a short delay (EuiDelayRender).
    expect(await within(table).findByText(/Frühere Überschreitungen/)).toBeInTheDocument();
    expect(within(table).getByText('Juli 2026')).toBeInTheDocument();
    const values = Array.from(table.querySelectorAll('strong')).map((el) => el.textContent);
    expect(values).toEqual([`85${NBSP}€`, `140${NBSP}€`]);
  });

  it('shows an empty state with an action when there are no earlier events (ST-1)', () => {
    renderInTemplate(<EventPage withoutHistory />);
    expect(screen.getByRole('heading', { name: 'Keine früheren Überschreitungen' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Plan anzeigen' })).toHaveAttribute('href', '#ereignis/plan');
    expect(screen.queryByRole('table')).toBeNull();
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
