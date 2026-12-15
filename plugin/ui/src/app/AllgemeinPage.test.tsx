import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { demoBookInfo } from '../data/demoSource';
import { formatDateTime } from '../format';
import { FakeSource } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { App, BOOK_NAME, USER_NAME } from './App';
import {
  ALLGEMEIN_DESCRIPTION,
  ALLGEMEIN_HASH,
  COPY_PATH_LABEL,
  currencyText,
  PATH_COPIED,
  SOURCE_HINT,
  USER_CHAT,
} from './AllgemeinPage';
import { CONNECTION_LOST_TITLE } from './ConnectionBanner';
import { ERROR_STATES, NO_BOOK } from './PageState';

function renderApp(source: FakeSource = new FakeSource(), hash = ALLGEMEIN_HASH) {
  window.location.hash = hash;
  renderWithEui(<App source={source} onNewBuild={vi.fn()} />);
  return source;
}

const banner = () => within(document.querySelector('[role="banner"]') as HTMLElement);
const panel = (title: string) =>
  within(screen.getByRole('heading', { name: title, level: 2 }).closest('.euiPanel') as HTMLElement);
/** The facts of a panel as [name, value] pairs, in the order of the page. */
function facts(title: string): Array<[string, string]> {
  const list = (screen.getByRole('heading', { name: title, level: 2 }).closest('.euiPanel') as HTMLElement).querySelector('dl')!;
  const names = [...list.querySelectorAll('dt')].map((element) => element.textContent ?? '');
  const values = [...list.querySelectorAll('dd')].map((element) => element.textContent ?? '');
  return names.map((name, index) => [name, values[index]]);
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('page "Allgemein" with the facts of the book (spec #136, PT-15)', () => {
  it('shows the page header and the 3 groups in this order, with no button but "Pfad kopieren" (BU-4, ST-2)', async () => {
    renderApp();
    expect(screen.getByRole('heading', { name: 'Allgemein', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(ALLGEMEIN_DESCRIPTION)).toBeInTheDocument();
    await screen.findByRole('heading', { name: 'Haushaltsbuch', level: 2 });
    const main = within(screen.getByRole('main'));
    expect(main.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Haushaltsbuch',
      'Inhalt',
      'Benutzer',
    ]);
    expect(main.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([COPY_PATH_LABEL]);
    expect(main.queryAllByRole('textbox')).toEqual([]);
  });

  it('shows the facts of the demo book in the group "Haushaltsbuch", with the hint of the source and the chat sentence', async () => {
    renderApp();
    await screen.findByRole('heading', { name: 'Haushaltsbuch', level: 2 });
    const info = demoBookInfo();
    expect(facts('Haushaltsbuch')).toEqual([
      ['Name', 'Haushaltsbuch Muster'],
      ['Ort', `${info.location}${SOURCE_HINT.config}`],
      ['Währung', 'Euro (EUR)'],
    ]);
    // The path is in code format (PT-15, L-22).
    expect(panel('Haushaltsbuch').getByText(info.location).tagName).toBe('CODE');
    const chat = panel('Haushaltsbuch').getByText(/^Einen anderen Ort legst du/);
    expect(chat).toHaveTextContent(
      'Einen anderen Ort legst du im Chat mit /beancount:location fest. Einen neuen Namen gibst du dem Haushaltsbuch im Chat.',
    );
    expect(within(chat).getByText('/beancount:location').tagName).toBe('CODE');
  });

  it('shows the counts and the dates of the demo book in the group "Inhalt" (F-1, F-8), and no chat sentence', async () => {
    renderApp();
    await screen.findByRole('heading', { name: 'Inhalt', level: 2 });
    const info = demoBookInfo();
    expect(facts('Inhalt')).toEqual([
      ['Konten', String(info.accounts)],
      ['Buchungen', String(info.transactions)],
      ['Erste Buchung', '01.10.2026'],
      ['Letzte Buchung', '07.12.2026'],
      // F-16: the time of day without "Uhr", in the time zone of the browser.
      ['Letzte Änderung', formatDateTime(info.lastChange!)],
    ]);
    expect(panel('Inhalt').queryAllByText(/Chat/)).toEqual([]);
  });

  it('writes a count with a group separator (F-1)', async () => {
    const source = new FakeSource();
    source.bookInfoAnswer = { ...demoBookInfo(), accounts: 1234, transactions: 12345 };
    renderApp(source);
    await screen.findByRole('heading', { name: 'Inhalt', level: 2 });
    expect(facts('Inhalt').slice(0, 2)).toEqual([
      ['Konten', '1.234'],
      ['Buchungen', '12.345'],
    ]);
  });

  it('shows a dash for a book without a transaction and without a commit', async () => {
    const source = new FakeSource();
    source.bookInfoAnswer = { ...demoBookInfo(), transactions: 0, firstDate: null, lastDate: null, lastChange: null };
    renderApp(source);
    await screen.findByRole('heading', { name: 'Inhalt', level: 2 });
    expect(facts('Inhalt').slice(1)).toEqual([
      ['Buchungen', '0'],
      ['Erste Buchung', '–'],
      ['Letzte Buchung', '–'],
      ['Letzte Änderung', '–'],
    ]);
  });

  it.each([
    ['env', SOURCE_HINT.env],
    ['config', SOURCE_HINT.config],
    ['default', SOURCE_HINT.default],
  ] as const)('shows the hint of the location source "%s" under the path (H-20c)', async (locationSource, hint) => {
    const source = new FakeSource();
    source.bookInfoAnswer = { ...demoBookInfo(), locationSource };
    renderApp(source);
    expect(await screen.findByText(hint)).toBeInTheDocument();
  });

  it('shows the name of the user and the chat sentence with a name', async () => {
    renderApp();
    await screen.findByRole('heading', { name: 'Benutzer', level: 2 });
    expect(facts('Benutzer')).toEqual([['Name', 'Alex']]);
    expect(panel('Benutzer').getByText(USER_CHAT.withName)).toBeInTheDocument();
    expect(await banner().findByRole('button', { name: 'Benutzermenü öffnen' })).toBeInTheDocument();
  });

  it('shows "Kein Name" and the chat sentence without a name for a book without a user name', async () => {
    const source = new FakeSource();
    source.bookInfoAnswer = { ...demoBookInfo(), user: null };
    renderApp(source);
    await screen.findByRole('heading', { name: 'Benutzer', level: 2 });
    expect(facts('Benutzer')).toEqual([['Name', 'Kein Name']]);
    expect(panel('Benutzer').getByText(USER_CHAT.withoutName)).toBeInTheDocument();
    expect(panel('Benutzer').queryByText(USER_CHAT.withName)).toBeNull();
  });

  it('copies the path with "Pfad kopieren": the button has an accessible name and a tooltip (A-11)', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    renderApp();
    const button = await screen.findByRole('button', { name: COPY_PATH_LABEL });
    // EuiCopy copies with document.execCommand. jsdom has none: the test gives one.
    const execCommand = vi.fn(() => true);
    Object.defineProperty(document, 'execCommand', { configurable: true, value: execCommand });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    await user.hover(button);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(COPY_PATH_LABEL);
    await user.click(button);
    expect(execCommand).toHaveBeenCalledWith('copy');
    await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent(PATH_COPIED));
  });
});

describe('page "Allgemein": states without data (E-15, ST-2)', () => {
  it('shows "Noch kein Buch" under the page header when the directory has no book', async () => {
    const source = new FakeSource();
    source.version = { has_book: false, version: '', build: 'b1' };
    renderApp(source);
    expect(await screen.findByRole('heading', { name: NO_BOOK.title, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Allgemein', level: 1 })).toBeInTheDocument();
  });

  it('shows the error state of a tool error, and the header keeps the words of the glossary', async () => {
    const source = new FakeSource();
    source.bookInfoAnswer = 'tool';
    renderApp(source);
    expect(await screen.findByRole('heading', { name: ERROR_STATES.tool.title, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Allgemein', level: 1 })).toBeInTheDocument();
    expect(banner().getByRole('button', { name: `${BOOK_NAME}, Haushaltsbuch wechseln` })).toBeInTheDocument();
  });
});

describe('header with the facts of the book (spec #136, R3, R11)', () => {
  it('shows the title of the book in the book button on each page', async () => {
    renderApp(new FakeSource(), '#regeln');
    expect(await banner().findByRole('button', { name: 'Haushaltsbuch Muster, Haushaltsbuch wechseln' })).toBeInTheDocument();
  });

  it('shows "Haushaltsbuch" for a book without a title', async () => {
    const source = new FakeSource();
    source.bookInfoAnswer = { ...demoBookInfo(), title: null };
    renderApp(source);
    await screen.findByRole('heading', { name: 'Haushaltsbuch', level: 2 });
    expect(facts('Haushaltsbuch')[0]).toEqual(['Name', 'Kein Name']);
    expect(banner().getByRole('button', { name: `${BOOK_NAME}, Haushaltsbuch wechseln` })).toBeInTheDocument();
  });

  it('shows "Benutzer" in the user menu without a user name', async () => {
    const user = userEvent.setup();
    const source = new FakeSource();
    source.bookInfoAnswer = { ...demoBookInfo(), user: null };
    renderApp(source);
    await screen.findByText(USER_CHAT.withoutName);
    await user.click(banner().getByRole('button', { name: 'Benutzermenü öffnen' }));
    const popover = await screen.findByRole('dialog', { name: 'Benutzermenü' });
    expect(within(popover).getByText(USER_NAME)).toBeInTheDocument();
  });

  it('does not show the connection banner over the error state of a page: the header data does not count (HS-10, E-16)', async () => {
    const source = new FakeSource();
    source.rulesAnswer = 'tool';
    renderApp(source, '#regeln');
    expect(await screen.findByRole('heading', { name: ERROR_STATES.tool.title, level: 2 })).toBeInTheDocument();
    await banner().findByRole('button', { name: 'Haushaltsbuch Muster, Haushaltsbuch wechseln' });
    source.version = 'noAnswer';
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.queryByText(CONNECTION_LOST_TITLE)).toBeNull();
  });
});

describe('currencyText', () => {
  it('names the euro and gives the code of another currency', () => {
    expect(currencyText('EUR')).toBe('Euro (EUR)');
    expect(currencyText('SEK')).toBe('SEK');
    expect(currencyText('')).toBe('–');
  });
});
