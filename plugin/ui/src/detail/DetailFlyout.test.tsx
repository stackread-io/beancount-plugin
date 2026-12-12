import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithEui } from '../test/renderWithEui';
import { DetailFlyout, relatedSectionClass, type DetailFlyoutProps, type DetailTab } from './DetailFlyout';

function props(overrides: Partial<DetailFlyoutProps> = {}): DetailFlyoutProps {
  return {
    itemId: 'b-1',
    title: 'Supermarkt Nord',
    subtitle: '07.12.2026',
    headerActions: [{ label: 'Regel anzeigen', href: '#regeln' }],
    overview: {
      status: { label: 'Offen', severity: 'warning' },
      keyFacts: [
        { title: 'Betrag', description: '−64,37 €' },
        { title: 'Konto', description: 'Lebensmittel' },
        { title: 'Regel', description: 'Supermarkt' },
      ],
      reason: {
        title: 'Grund',
        parts: ['Konto ', { value: 'Lebensmittel' }, ' gesetzt durch Regel ', { value: 'Supermarkt' }, '.'],
      },
      fields: { title: 'Felder', items: [{ title: 'Notiz', description: 'Kartenzahlung' }] },
      related: {
        title: 'Zusammenhang',
        sections: [{ id: 'weitere', title: '2 weitere Buchungen bei Supermarkt Nord', content: <p>Inhalt der Liste</p> }],
      },
    },
    tabs: [{ id: 'verlauf', label: 'Verlauf', content: <p>Inhalt des Verlaufs</p> }],
    primaryAction: { label: 'Buchung bearbeiten', onClick: () => ({ message: 'Bearbeitet' }) },
    onClose: () => undefined,
    ...overrides,
  };
}

const tabs = (count: number): DetailTab[] =>
  Array.from({ length: count }, (_, index) => ({ id: `t${index}`, label: `Tab ${index}`, content: null }));

describe('DetailFlyout (PT-8)', () => {
  it('shows title, subtitle and header action, and is labelled by the title', () => {
    renderWithEui(<DetailFlyout {...props()} />);
    const title = screen.getByRole('heading', { name: 'Supermarkt Nord', level: 2 });
    expect(screen.getByText('07.12.2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Regel anzeigen' })).toHaveAttribute('href', '#regeln');
    const flyout = title.closest('.euiFlyout');
    expect(flyout).toHaveAttribute('aria-labelledby', title.id);
  });

  it('names the close button "Details schließen" and closes with it (CR-2)', () => {
    const onClose = vi.fn();
    renderWithEui(<DetailFlyout {...props({ onClose })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details schließen' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape in the flyout (PG-12)', () => {
    const onClose = vi.fn();
    renderWithEui(<DetailFlyout {...props({ onClose })} />);
    // The title has the focus after the flyout opens.
    const title = screen.getByRole('heading', { name: 'Supermarkt Nord' });
    expect(title).toHaveFocus();
    fireEvent.keyDown(title, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('gives the primary action as the only filled button at the right end of the footer (CR-8, S-9)', () => {
    const onResult = vi.fn();
    renderWithEui(<DetailFlyout {...props({ onResult })} />);
    const button = screen.getByRole('button', { name: 'Buchung bearbeiten' });
    const footer = button.closest('.euiFlyoutFooter') as HTMLElement;
    expect(footer).not.toBeNull();
    expect(within(footer).getAllByRole('button')).toEqual([button]);
    expect(button.className).toMatch(/fill/);
    expect(button.closest('.euiFlexGroup')?.className).toMatch(/flexEnd/);
    fireEvent.click(button);
    expect(onResult).toHaveBeenCalledWith({ message: 'Bearbeitet' });
  });

  it('shows the status with a text and up to 4 key facts (BU-5, PG-11, CR-4)', () => {
    renderWithEui(<DetailFlyout {...props()} />);
    for (const title of ['Status', 'Betrag', 'Konto', 'Regel']) {
      expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('Offen')).toBeInTheDocument();
    const overview = props().overview;
    expect(() =>
      renderWithEui(
        <DetailFlyout
          {...props({
            overview: { ...overview, keyFacts: [...overview.keyFacts!, { title: 'Fünf', description: '5' }] },
          })}
        />,
      ),
    ).toThrow(/BU-5/);
  });

  it('shows the value tokens of the reason as boxes that read as text', () => {
    renderWithEui(<DetailFlyout {...props()} />);
    const reason = screen.getByRole('region', { name: 'Grund' });
    expect(reason).toHaveTextContent('Konto Lebensmittel gesetzt durch Regel Supermarkt.');
    const token = within(reason).getByText('Lebensmittel');
    expect(token.closest('.euiBadge')).not.toBeNull();
  });

  it('changes the tab and opens a related section', () => {
    renderWithEui(<DetailFlyout {...props()} />);
    const tabList = screen.getAllByRole('tab');
    expect(tabList.map((tab) => tab.textContent)).toEqual(['Übersicht', 'Verlauf']);
    expect(tabList[0]).toHaveAttribute('aria-selected', 'true');

    const section = screen.getByRole('button', { name: '2 weitere Buchungen bei Supermarkt Nord' });
    expect(section).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(section);
    expect(section).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(tabList[1]);
    expect(screen.getByRole('tab', { name: 'Verlauf' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Inhalt des Verlaufs')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Grund' })).not.toBeInTheDocument();
  });

  it('shows a related section with initialIsOpen open, and the user closes and opens it', () => {
    const base = props();
    renderWithEui(
      <DetailFlyout
        {...base}
        overview={{
          ...base.overview,
          related: {
            title: 'Zusammenhang',
            sections: [
              { id: 'offen', title: 'Buchungen im Oktober 2026', content: <p>Inhalt offen</p>, initialIsOpen: true },
              { id: 'zu', title: 'Regel Supermarkt', content: <p>Inhalt zu</p> },
            ],
          },
        }}
      />,
    );
    const open = screen.getByRole('button', { name: 'Buchungen im Oktober 2026' });
    expect(open).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Regel Supermarkt' })).toHaveAttribute('aria-expanded', 'false');
    // jsdom has no layout. The rule of relatedSectionClass gives the open section its height in a
    // browser; here the test checks that the section has the class and the open state of EUI.
    const wrapper = screen.getByText('Inhalt offen').closest('.euiAccordion__childWrapper');
    const accordion = wrapper?.parentElement;
    expect(accordion).toHaveClass(relatedSectionClass, 'euiAccordion-isOpen');
    expect(wrapper).not.toHaveAttribute('inert');

    fireEvent.click(open);
    expect(open).toHaveAttribute('aria-expanded', 'false');
    expect(wrapper).toHaveAttribute('inert');
    expect(accordion).not.toHaveClass('euiAccordion-isOpen');
    fireEvent.click(open);
    expect(open).toHaveAttribute('aria-expanded', 'true');
    expect(wrapper).not.toHaveAttribute('inert');
  });

  it('links each tab to its panel and calls onTabChange when the page keeps the tab (PG-3)', () => {
    const onTabChange = vi.fn();
    renderWithEui(<DetailFlyout {...props({ selectedTabId: 'verlauf', onTabChange })} />);
    const selected = screen.getByRole('tab', { name: 'Verlauf' });
    expect(selected).toHaveAttribute('aria-selected', 'true');
    const panel = screen.getByRole('tabpanel');
    expect(selected).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveAttribute('aria-labelledby', selected.id);
    expect(panel).toHaveTextContent('Inhalt des Verlaufs');
    fireEvent.click(screen.getByRole('tab', { name: 'Übersicht' }));
    expect(onTabChange).toHaveBeenCalledWith('uebersicht');
  });

  it('calls onClose once for one Escape', () => {
    const onClose = vi.fn();
    renderWithEui(<DetailFlyout {...props({ onClose })} />);
    fireEvent.keyDown(screen.getByRole('heading', { name: 'Supermarkt Nord' }), { key: 'Escape' });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows 6 tabs at maximum (BU-6, PG-3)', () => {
    renderWithEui(<DetailFlyout {...props({ tabs: tabs(5) })} />);
    expect(screen.getAllByRole('tab')).toHaveLength(6);
    expect(() => renderWithEui(<DetailFlyout {...props({ tabs: tabs(6) })} />)).toThrow(/BU-6/);
  });
});
