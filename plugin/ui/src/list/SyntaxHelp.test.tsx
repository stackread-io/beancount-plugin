import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { formatWholeAmount } from '../format';
import { renderWithEui } from '../test/renderWithEui';
import { ListTable } from './ListTable';
import { executeQuery, parseQuery, queryFields } from './querySyntax';
import { SYNTAX_HELP_MAX_WIDTH, SYNTAX_HELP_MIN_WIDTH, syntaxExamples } from './SyntaxHelp';
import type { ListConfig } from './types';

interface Item {
  id: string;
  payee: string;
  date: string;
  amount: number;
  count: number;
  status: 'ok' | 'check' | 'new';
  tags: string[];
}

const items: Item[] = [
  { id: '1', payee: 'Supermarkt Nord', date: '2026-11-03', amount: -66.87, count: 3, status: 'check', tags: ['Dauerauftrag'] },
  { id: '2', payee: 'Bäckerei am Platz', date: '2026-11-04', amount: -4.5, count: 1, status: 'ok', tags: [] },
  { id: '3', payee: 'Arbeitgeber', date: '2026-11-05', amount: 2500, count: 1, status: 'new', tags: [] },
];

function makeConfig(overrides: Partial<ListConfig<Item>> = {}): ListConfig<Item> {
  return {
    title: 'Buchungen',
    itemId: 'id',
    texts: {
      singular: 'Buchung',
      plural: 'Buchungen',
      searchPlaceholder: 'Buchungen durchsuchen',
      firstUse: { title: 'Noch keine Buchungen', body: 'Nach dem Import stehen die Buchungen hier.' },
      noResults: { title: 'Keine Buchungen gefunden', body: 'Keine Buchung passt zur Suche oder zum Filter.' },
    },
    columns: [
      { field: 'date', name: 'Datum', type: 'date' },
      { field: 'payee', name: 'Empfänger', type: 'text' },
      { field: 'tags', name: 'Schlagwörter', type: 'tags' },
      { field: 'status', name: 'Status', type: 'status' },
      { field: 'count', name: 'Anzahl', type: 'number' },
      { field: 'amount', name: 'Betrag', type: 'amount' },
    ],
    searchFields: ['payee'],
    filters: [{ field: 'status', label: 'Status' }],
    status: {
      field: 'status',
      display: 'health',
      values: {
        new: { label: 'Neu', severity: 'neutral' },
        check: { label: 'Offen', severity: 'warning' },
        ok: { label: 'Gebucht', severity: 'good' },
      },
    },
    ...overrides,
  };
}

const helpButton = () => screen.getByRole('button', { name: 'Suchsyntax anzeigen' });
const searchBox = () => screen.getByRole('searchbox', { name: 'Buchungen durchsuchen' }) as HTMLInputElement;
const helpTitle = () => screen.getByRole('heading', { name: 'Suchsyntax der Buchungen', level: 2 });
const flyout = () => document.querySelector('.euiFlyout') as HTMLElement;

function openHelp(config = makeConfig(), list = items) {
  renderWithEui(<ListTable config={config} items={list} />);
  fireEvent.click(helpButton());
  return within(flyout());
}

describe('syntaxExamples (H-22, H-34)', () => {
  it('gives 3 examples from the fields and the data of the list', () => {
    const config = makeConfig();
    expect(syntaxExamples(config, queryFields(config), items)).toEqual([
      { query: 'empfänger:supermarkt', meaning: 'Empfänger enthält „supermarkt“.' },
      { query: 'anzahl>=3', meaning: 'Anzahl ist größer oder gleich 3.' },
      { query: 'status:(offen ODER gebucht)', meaning: 'Status enthält „offen“ oder „gebucht“.' },
    ]);
  });

  it('gives an expense with a minus and the amount in the format of the list (F-2, F-3)', () => {
    const config = makeConfig({ columns: makeConfig().columns.filter((column) => column.field !== 'count') });
    expect(syntaxExamples(config, queryFields(config), items)[1]).toEqual({
      query: 'betrag<=-66',
      meaning: `Betrag ist kleiner oder gleich ${formatWholeAmount(-66)}.`,
    });
  });

  it('uses "not" as the third example of a list without a status', () => {
    const config = makeConfig({
      status: undefined,
      filters: undefined,
      columns: makeConfig().columns.filter((column) => column.field !== 'status'),
    });
    expect(syntaxExamples(config, queryFields(config), items).map((example) => example.query)).toEqual([
      'empfänger:supermarkt',
      'anzahl>=3',
      '-empfänger:supermarkt',
    ]);
  });

  it('gives only examples that the search reads, and each example finds the first item', () => {
    const configs = [makeConfig(), makeConfig({ columns: makeConfig().columns.filter((column) => column.field !== 'count') })];
    configs.forEach((config) => {
      const fields = queryFields(config);
      const examples = syntaxExamples(config, fields, items);
      expect(examples).toHaveLength(3);
      examples.forEach(({ query }) => {
        const parsed = parseQuery(query, fields);
        expect(parsed.ok, query).toBe(true);
        if (parsed.ok) expect(executeQuery(parsed.query, items, fields, config.searchFields), query).toContain(items[0]);
      });
    });
  });

  it('gives no example for a list without items', () => {
    const config = makeConfig();
    expect(syntaxExamples(config, queryFields(config), [])).toEqual([]);
  });
});

describe('Syntax reference of ListTable (spec #81 Q6, spec #132 V31, H-21, H-22)', () => {
  it('shows the button "Suchsyntax anzeigen" with a documentation icon under the search field (V31)', async () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    const button = helpButton();
    expect(button).toHaveAttribute('aria-expanded', 'false');
    // An empty button in the primary color, small and flush left (implementation module, IM-1).
    expect(button.className).toMatch(/euiButtonEmpty/);
    expect(button.className).toMatch(/primary/);
    expect(button.className).toMatch(/xs/);
    expect(button.className).toMatch(/flush-left/);
    // EUI loads the icon after the first render.
    await waitFor(() => expect(button.querySelector('.euiIcon')).toHaveAttribute('data-icon-type', 'documentation'));
    expect(button.querySelector('.euiIcon')).toHaveAttribute('aria-hidden', 'true');
    // The button is under the form row of the field, with a space of size "s", not in its help text.
    const row = searchBox().closest('.euiFormRow') as HTMLElement;
    expect(button.closest('.euiFormHelpText')).toBeNull();
    expect(row).not.toContainElement(button);
    expect(row.nextElementSibling?.className).toMatch(/euiSpacer--s/);
    expect(searchBox().compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.querySelector('.euiFlyout')).toBeNull();
  });

  it('uses the first example as the placeholder and keeps the accessible name (H-18, H-20b)', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    expect(searchBox()).toHaveAttribute('placeholder', 'empfänger:supermarkt');
  });

  it('opens a pushed flyout that the title labels', () => {
    openHelp();
    const panel = flyout();
    expect(panel).toHaveAttribute('aria-labelledby', helpTitle().id);
    expect(panel.className).toMatch(/push/);
    expect(panel.className).not.toMatch(/overlay/);
    expect(document.querySelector('.euiOverlayMask')).toBeNull();
    expect(helpButton()).toHaveAttribute('aria-expanded', 'true');
  });

  it('lists the fields of the list with type and format', () => {
    const help = openHelp();
    expect(help.getByRole('heading', { name: 'Felder', level: 3 })).toBeInTheDocument();
    const text = (name: string) => help.getByText(name, { selector: 'code' }).closest('dt')?.nextElementSibling?.textContent;
    expect(text('datum')).toBe('Tag: 01.01.2026. Monat: 11.2026. Jahr: 2026.');
    expect(text('empfänger')).toBe('Text.');
    expect(text('schlagwörter')).toBe('Schlagwort.');
    // Each value as code, as the end user types it (H-22).
    expect(text('status')).toBe('Status: neu, offen, gebucht.');
    expect(help.getByText('offen', { selector: 'dd code' })).toBeInTheDocument();
    expect(text('anzahl')).toBe('Zahl: 12 oder 12,5.');
    expect(text('betrag')).toBe('Betrag: 12,50 oder 1.234,56. Eine Ausgabe hat ein Minus vor der Zahl.');
    expect(help.getByText('Ein Wort ohne Feld sucht in Empfänger.')).toBeInTheDocument();
  });

  it('lists the operators, one in each row', () => {
    const help = openHelp();
    expect(help.getByRole('heading', { name: 'Operatoren', level: 3 })).toBeInTheDocument();
    const operators: Array<[string, string]> = [
      [':', 'enthält'],
      ['=', 'ist genau'],
      ['>', 'größer als'],
      ['>=', 'größer oder gleich'],
      ['<', 'kleiner als'],
      ['<=', 'kleiner oder gleich'],
      ['-', 'nicht, vor einem Feld'],
      ['ODER', 'eine der Bedingungen'],
      ['( )', 'gruppiert Bedingungen'],
      // A value with a space needs quotes (spec #132, review T4).
      ['" "', 'schließen einen Wert mit Leerzeichen ein'],
    ];
    operators.forEach(([sign, meaning]) => {
      const title = help.getByText(sign, { selector: 'code' }).closest('dt');
      expect(title?.nextElementSibling, sign).toHaveTextContent(meaning);
    });
  });

  it('shows 3 examples from the data of the list, and no code wraps', () => {
    const help = openHelp();
    expect(help.getByRole('heading', { name: 'Beispiele', level: 3 })).toBeInTheDocument();
    ['empfänger:supermarkt', 'anzahl>=3', 'status:(offen ODER gebucht)'].forEach((query) =>
      expect(help.getByText(query, { selector: 'code' })).toBeInTheDocument(),
    );
    expect(help.getByText('Anzahl ist größer oder gleich 3.')).toBeInTheDocument();
    flyout()
      .querySelectorAll('code')
      .forEach((code) => expect(code).toHaveStyle({ whiteSpace: 'nowrap' }));
  });

  it('puts the focus on the title when it opens', () => {
    openHelp();
    expect(helpTitle()).toHaveFocus();
  });

  it('closes on Escape and gives the focus back to the link', async () => {
    openHelp();
    fireEvent.keyDown(helpTitle(), { key: 'Escape' });
    await waitFor(() => expect(document.querySelector('.euiFlyout')).toBeNull());
    await waitFor(() => expect(helpButton()).toHaveFocus());
    expect(helpButton()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes with the close button "Suchsyntax schließen" and gives the focus back to the button', async () => {
    const help = openHelp();
    fireEvent.click(help.getByRole('button', { name: 'Suchsyntax schließen' }));
    await waitFor(() => expect(document.querySelector('.euiFlyout')).toBeNull());
    await waitFor(() => expect(helpButton()).toHaveFocus());
  });

  it('has no footer: the close button at the upper right is the one close button (V31)', () => {
    const help = openHelp();
    expect(flyout().querySelector('.euiFlyoutFooter')).toBeNull();
    expect(help.getAllByRole('button', { name: 'Suchsyntax schließen' })).toHaveLength(1);
  });

  it('can be resized between 320 px and its maximum width, with a German name of the handle (V31, T1, T2)', () => {
    const help = openHelp();
    const handle = help.getByRole('button', { name: 'Mit den Pfeiltasten nach links und rechts änderst du die Breite' });
    expect(handle).toHaveAttribute('data-test-subj', 'euiResizableButton');
    expect(SYNTAX_HELP_MIN_WIDTH).toBe(320);
    expect(flyout().style.maxInlineSize).toBe(`${SYNTAX_HELP_MAX_WIDTH}px`);
  });

  it('closes with a second click on the link', () => {
    openHelp();
    fireEvent.click(helpButton());
    expect(document.querySelector('.euiFlyout')).toBeNull();
  });

  it('keeps the search field usable while the reference is open, and Escape in the field does not close it', () => {
    openHelp();
    fireEvent.change(searchBox(), { target: { value: 'empfänger:bäckerei' } });
    expect(screen.getByText('1 von 1 Buchung')).toBeInTheDocument();
    act(() => searchBox().focus());
    fireEvent.keyDown(searchBox(), { key: 'Escape' });
    expect(flyout()).not.toBeNull();
  });

  // A page that keeps the open row, as BuchungenPage does.
  function Page({ initialOpen, onCloseItem }: { initialOpen?: string; onCloseItem?: () => void }) {
    const [openId, setOpenId] = useState(initialOpen);
    return (
      <>
        <ListTable
          config={config}
          items={items}
          openItemId={openId}
          onCloseItem={() => {
            onCloseItem?.();
            setOpenId(undefined);
          }}
        />
        <button onClick={() => setOpenId('1')}>Zeile öffnen</button>
      </>
    );
  }
  const config = makeConfig();

  it('closes the details of a row before it opens, so that one flyout shows (H-11, PT-8)', () => {
    const onCloseItem = vi.fn();
    renderWithEui(<Page initialOpen="1" onCloseItem={onCloseItem} />);
    fireEvent.click(helpButton());
    expect(onCloseItem).toHaveBeenCalledTimes(1);
    expect(helpTitle()).toHaveFocus();
  });

  it('closes when the details of a row open', () => {
    renderWithEui(<Page />);
    fireEvent.click(helpButton());
    expect(flyout()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Zeile öffnen' }));
    expect(document.querySelector('.euiFlyout')).toBeNull();
    expect(helpButton()).toHaveAttribute('aria-expanded', 'false');
  });
});
