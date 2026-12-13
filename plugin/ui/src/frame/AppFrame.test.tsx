import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiContext, EuiPageTemplate, useEuiTheme } from '@elastic/eui';
import { euiI18nMapping } from '../i18n';
import { renderWithEui } from '../test/renderWithEui';
import { AppFrame, CHANGELOG_URL, DOCS_URL, type AppFrameProps } from './AppFrame';
import { COLOR_MODE_STORAGE_KEY, DisplayProvider, HIGH_CONTRAST_STORAGE_KEY } from './display';
import type { MenuConfig } from './menu';

const menu: MenuConfig = {
  groups: [
    {
      title: 'Komponenten',
      icon: 'package',
      links: [
        { label: 'Rahmen', hash: '#rahmen' },
        { label: 'Listen', hash: '#listen' },
      ],
    },
    { title: 'Grundlagen', icon: 'gear', links: [{ label: 'Formate', hash: '#formate' }] },
  ],
};

function renderFrame(props: Partial<AppFrameProps> = {}) {
  return renderWithEui(
    <AppFrame menu={menu} currentHash="#listen" homeHash="#rahmen" bookName="Haushalt Muster" {...props}>
      <EuiPageTemplate.Header pageTitle="Listen" />
      <EuiPageTemplate.Section>Inhalt der Seite</EuiPageTemplate.Section>
    </AppFrame>,
  );
}

// The page header of EUI is a <header> inside <main>. A browser does not make it a banner, but
// Testing Library does. So the tests find the banner by its role attribute.
const banner = () => document.querySelector('[role="banner"]') as HTMLElement;
const header = () => within(banner());
const BOOK_BUTTON = 'Haushalt Muster, Haushaltsbuch wechseln';

describe('AppFrame side menu', () => {
  it('has the accessible name "Navigation" and no visible heading (PT-11)', () => {
    renderFrame();
    const nav = screen.getByRole('navigation', { name: 'Navigation' });
    expect(within(nav).queryByRole('heading')).toBeNull();
  });

  it('marks only the current link with aria-current="page" (CR-4)', () => {
    renderFrame();
    const current = screen.getByRole('link', { name: 'Listen' });
    expect(current).toHaveAttribute('aria-current', 'page');
    expect(current).toHaveAttribute('href', '#listen');
    expect(screen.getByRole('link', { name: 'Rahmen' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Formate' })).not.toHaveAttribute('aria-current');
  });

  it('marks the current link with the selected style, not only a color (CR-4)', () => {
    renderFrame();
    const current = screen.getByRole('link', { name: 'Listen' });
    expect(current.className).toContain('euiSideNavItemButton-isSelected');
  });

  it('marks no link when no link has the current hash', () => {
    renderFrame({ currentHash: '' });
    const nav = screen.getByRole('navigation', { name: 'Navigation' });
    expect(nav.querySelector('[aria-current]')).toBeNull();
  });

  it('renders a section label with an icon as text, not as a link or a button', () => {
    renderFrame();
    const nav = screen.getByRole('navigation', { name: 'Navigation' });
    for (const title of ['Komponenten', 'Grundlagen']) {
      const label = within(nav).getByText(title);
      expect(within(nav).queryByRole('link', { name: title })).toBeNull();
      expect(within(nav).queryByRole('button', { name: title })).toBeNull();
      const root = label.closest('.euiSideNavItem') as HTMLElement;
      expect(root.querySelector('.euiSideNavItemButton svg.euiIcon')).not.toBeNull();
    }
    // A link has no icon: only the 2 sections have one.
    expect(nav.querySelectorAll('svg.euiIcon')).toHaveLength(2);
  });

  it('shows each link of each section, in the order of the menu', () => {
    renderFrame();
    const nav = screen.getByRole('navigation', { name: 'Navigation' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Rahmen', 'Listen', 'Formate']);
  });

  it('shows "Menü öffnen" on a small screen, opens the menu and then says "Menü schließen"', () => {
    window.innerWidth = 420;
    try {
      renderFrame();
      const button = screen.getByRole('button', { name: 'Menü öffnen' });
      expect(button).toHaveAttribute('aria-expanded', 'false');
      // The menu keeps the name "Navigation" on a small screen (PT-11).
      expect(screen.getByRole('navigation', { name: 'Navigation' })).toContainElement(button);
      fireEvent.click(button);
      expect(screen.getByRole('navigation', { name: 'Navigation' })).toBeInTheDocument();
      const open = screen.getByRole('button', { name: 'Menü schließen' });
      expect(open).toBe(button);
      expect(open).toHaveAttribute('aria-expanded', 'true');
      expect(screen.queryByRole('button', { name: 'Menü öffnen' })).toBeNull();
      fireEvent.click(open);
      expect(screen.getByRole('button', { name: 'Menü öffnen' })).toHaveAttribute('aria-expanded', 'false');
    } finally {
      window.innerWidth = 1024;
    }
  });

  it('closes the menu of a small screen when the user selects a link', () => {
    window.innerWidth = 420;
    try {
      renderFrame();
      fireEvent.click(screen.getByRole('button', { name: 'Menü öffnen' }));
      fireEvent.click(screen.getByRole('link', { name: 'Rahmen' }));
      expect(screen.getByRole('button', { name: 'Menü öffnen' })).toHaveAttribute('aria-expanded', 'false');
    } finally {
      window.innerWidth = 1024;
    }
  });
});

describe('AppFrame header', () => {
  it('has one header row, no footer and no menu button in the header (PT-11)', () => {
    renderFrame();
    expect(document.querySelectorAll('[role="banner"]')).toHaveLength(1);
    expect(banner().className).toContain('euiHeader');
    expect(document.querySelector('main header')).not.toBeNull();
    expect(document.querySelectorAll('.euiHeader')).toHaveLength(1);
    // theme="default": the header is white in the light mode (PT-11).
    expect(banner().className).toMatch(/euiHeader-[a-z-]*default/);
    expect(banner().className).not.toMatch(/dark/);
    expect(document.querySelector('footer')).toBeNull();
    expect(header().queryAllByRole('button', { name: /menü/i })).toHaveLength(0);
  });

  it('shows the logo link, the book button, the two toggles and the two links, in this order', () => {
    renderFrame();
    expect(header().getByRole('link', { name: 'Beancount' })).toHaveAttribute('href', '#rahmen');
    expect(header().getByRole('button', { name: BOOK_BUTTON })).toHaveTextContent('Haushalt Muster');
    const controls = [...banner().querySelectorAll('a, button')].map(
      (control) => control.getAttribute('aria-label') ?? control.textContent,
    );
    expect(controls).toEqual([
      'Beancount',
      BOOK_BUTTON,
      'Dunkle Ansicht einschalten',
      'Hohen Kontrast einschalten',
      'Änderungen ansehen',
      'Dokumentation öffnen',
    ]);
  });

  it('has no breadcrumbs and no search field (PG-2, PT-11)', () => {
    renderFrame();
    expect(screen.queryByRole('navigation', { name: 'Seitenpfad' })).toBeNull();
    expect(document.querySelector('.euiBreadcrumbs')).toBeNull();
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(header().queryByRole('textbox')).toBeNull();
    expect(header().queryByRole('button', { name: /durchsuchen/i })).toBeNull();
  });

  it('opens the two links in a new tab with rel="noreferrer" (A-13, A-4)', () => {
    renderFrame();
    const changelog = header().getByRole('link', { name: 'Änderungen ansehen' });
    const docs = header().getByRole('link', { name: 'Dokumentation öffnen' });
    expect(changelog).toHaveAttribute('href', CHANGELOG_URL);
    expect(docs).toHaveAttribute('href', DOCS_URL);
    for (const link of [changelog, docs]) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link.getAttribute('rel')).toContain('noreferrer');
    }
  });

  it('shows a tooltip with the name of each icon link, and none on the book button (A-11)', async () => {
    renderFrame();
    fireEvent.mouseOver(header().getByRole('link', { name: 'Änderungen ansehen' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Änderungen ansehen');
    fireEvent.mouseOut(header().getByRole('link', { name: 'Änderungen ansehen' }));
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    fireEvent.mouseOver(header().getByRole('link', { name: 'Dokumentation öffnen' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Dokumentation öffnen');
    fireEvent.mouseOut(header().getByRole('link', { name: 'Dokumentation öffnen' }));
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    fireEvent.mouseOver(header().getByRole('button', { name: BOOK_BUTTON }));
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('reaches each control of the header with the Tab key (PG-12)', async () => {
    renderFrame();
    const user = userEvent.setup();
    await user.tab();
    expect(header().getByRole('link', { name: 'Beancount' })).toHaveFocus();
    await user.tab();
    expect(header().getByRole('button', { name: BOOK_BUTTON })).toHaveFocus();
    await user.tab();
    expect(header().getByRole('button', { name: 'Dunkle Ansicht einschalten' })).toHaveFocus();
    await user.tab();
    expect(header().getByRole('button', { name: 'Hohen Kontrast einschalten' })).toHaveFocus();
    await user.tab();
    expect(header().getByRole('link', { name: 'Änderungen ansehen' })).toHaveFocus();
    await user.tab();
    expect(header().getByRole('link', { name: 'Dokumentation öffnen' })).toHaveFocus();
  });

  it('shows the page content', () => {
    renderFrame();
    expect(screen.getByRole('heading', { name: 'Listen', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Inhalt der Seite')).toBeInTheDocument();
  });
});

describe('AppFrame book button', () => {
  it('opens a popover with the title, the open book as selected and the chat command (L-22)', async () => {
    renderFrame();
    const user = userEvent.setup();
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(header().getByRole('button', { name: BOOK_BUTTON }));
    const popover = await screen.findByRole('dialog', { name: 'Haushaltsbücher' });
    expect(within(popover).getByText('Haushaltsbücher')).toBeInTheDocument();
    const options = within(popover).getAllByRole('option');
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent('Haushalt Muster');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    const sentence = within(popover).getByText(/Ein neues Haushaltsbuch legst du im Chat mit/);
    expect(sentence.textContent).toBe('Ein neues Haushaltsbuch legst du im Chat mit /beancount:init an.');
    expect(sentence.querySelector('code')).toHaveTextContent('/beancount:init');
    // No button for a new book: the action is only in the chat (spec #131, R3).
    expect(within(popover).queryByRole('button')).toBeNull();
  });

  it('closes the popover with Escape and gives the focus back to the button (PG-12)', async () => {
    renderFrame();
    const user = userEvent.setup();
    const button = header().getByRole('button', { name: BOOK_BUTTON });
    await user.click(button);
    await screen.findByRole('dialog', { name: 'Haushaltsbücher' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(button).toHaveFocus());
  });

  it('keeps the one book selected and closes the popover when the user selects it', async () => {
    renderFrame();
    const user = userEvent.setup();
    await user.click(header().getByRole('button', { name: BOOK_BUTTON }));
    const popover = await screen.findByRole('dialog', { name: 'Haushaltsbücher' });
    await user.click(within(popover).getByRole('option'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(header().getByRole('button', { name: BOOK_BUTTON }));
    const again = await screen.findByRole('dialog', { name: 'Haushaltsbücher' });
    expect(within(again).getByRole('option')).toHaveAttribute('aria-selected', 'true');
  });
});

/** The frame inside DisplayProvider, as mount() renders the app. The probe shows the active modes. */
function renderFrameWithDisplay() {
  function Probe() {
    const { colorMode, highContrastMode } = useEuiTheme();
    return <p data-test-subj="modes">{`${colorMode} ${String(highContrastMode)}`}</p>;
  }
  return render(
    <DisplayProvider>
      <EuiContext i18n={{ mapping: euiI18nMapping }}>
        <AppFrame menu={menu} currentHash="#listen" homeHash="#rahmen" bookName="Haushalt Muster">
          <EuiPageTemplate.Section>
            <Probe />
          </EuiPageTemplate.Section>
        </AppFrame>
      </EuiContext>
    </DisplayProvider>,
  );
}

const modes = () => document.querySelector('[data-test-subj="modes"]')!.textContent;
const DARK_ON = 'Dunkle Ansicht einschalten';
const LIGHT_ON = 'Helle Ansicht einschalten';
const CONTRAST_ON = 'Hohen Kontrast einschalten';
const CONTRAST_OFF = 'Hohen Kontrast ausschalten';

/** The system settings of the test: the media queries that match. */
function stubSystem(...matching: string[]) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: matching.includes(query),
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}

describe('AppFrame display modes (PG-14)', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('shows the dark mode and "Helle Ansicht einschalten" on a system in the dark mode', () => {
    stubSystem('(prefers-color-scheme: dark)');
    renderFrameWithDisplay();
    expect(modes()).toBe('DARK false');
    expect(header().getByRole('button', { name: LIGHT_ON })).toBeInTheDocument();
    expect(header().queryByRole('button', { name: DARK_ON })).toBeNull();
  });

  it('shows "Hohen Kontrast ausschalten" on a system that prefers more contrast', () => {
    stubSystem('(prefers-contrast: more)');
    renderFrameWithDisplay();
    expect(modes()).toBe('LIGHT preferred');
    expect(header().getByRole('button', { name: CONTRAST_OFF })).toBeInTheDocument();
  });

  it('switches to the dark mode, changes the label and keeps the mode after a new mount', async () => {
    const user = userEvent.setup();
    const first = renderFrameWithDisplay();
    expect(modes()).toBe('LIGHT false');
    await user.click(header().getByRole('button', { name: DARK_ON }));
    expect(modes()).toBe('DARK false');
    expect(header().getByRole('button', { name: LIGHT_ON })).toBeInTheDocument();
    expect(header().queryByRole('button', { name: DARK_ON })).toBeNull();
    expect(window.localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBe('dark');
    first.unmount();
    renderFrameWithDisplay();
    expect(modes()).toBe('DARK false');
    expect(header().getByRole('button', { name: LIGHT_ON })).toBeInTheDocument();
  });

  it('switches back to the light mode', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, 'dark');
    renderFrameWithDisplay();
    await user.click(header().getByRole('button', { name: LIGHT_ON }));
    expect(modes()).toBe('LIGHT false');
    expect(header().getByRole('button', { name: DARK_ON })).toBeInTheDocument();
    expect(window.localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBe('light');
  });

  it('switches the high contrast on, changes the label and keeps the mode after a new mount', async () => {
    const user = userEvent.setup();
    const first = renderFrameWithDisplay();
    await user.click(header().getByRole('button', { name: CONTRAST_ON }));
    expect(modes()).not.toBe('LIGHT false');
    expect(modes()).toBe('LIGHT preferred');
    expect(header().getByRole('button', { name: CONTRAST_OFF })).toBeInTheDocument();
    expect(header().queryByRole('button', { name: CONTRAST_ON })).toBeNull();
    expect(window.localStorage.getItem(HIGH_CONTRAST_STORAGE_KEY)).toBe('true');
    first.unmount();
    renderFrameWithDisplay();
    expect(modes()).toBe('LIGHT preferred');
    expect(header().getByRole('button', { name: CONTRAST_OFF })).toBeInTheDocument();
  });

  it('switches the high contrast off', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(HIGH_CONTRAST_STORAGE_KEY, 'true');
    renderFrameWithDisplay();
    await user.click(header().getByRole('button', { name: CONTRAST_OFF }));
    expect(modes()).toBe('LIGHT false');
    expect(header().getByRole('button', { name: CONTRAST_ON })).toBeInTheDocument();
    expect(window.localStorage.getItem(HIGH_CONTRAST_STORAGE_KEY)).toBe('false');
  });

  it('changes the two modes independently', async () => {
    const user = userEvent.setup();
    renderFrameWithDisplay();
    await user.click(header().getByRole('button', { name: CONTRAST_ON }));
    await user.click(header().getByRole('button', { name: DARK_ON }));
    expect(modes()).toBe('DARK preferred');
    await user.click(header().getByRole('button', { name: CONTRAST_OFF }));
    expect(modes()).toBe('DARK false');
  });

  it('gives no toggle the attribute aria-pressed, in each state (A-12)', async () => {
    const user = userEvent.setup();
    renderFrameWithDisplay();
    expect(banner().querySelector('[aria-pressed]')).toBeNull();
    await user.click(header().getByRole('button', { name: DARK_ON }));
    await user.click(header().getByRole('button', { name: CONTRAST_ON }));
    expect(banner().querySelector('[aria-pressed]')).toBeNull();
  });

  it('shows a different icon for each mode that the click switches on', async () => {
    const user = userEvent.setup();
    renderFrameWithDisplay();
    // EUI loads an icon after the first render. The path of the drawing identifies the icon.
    const icon = (name: string) => header().getByRole('button', { name }).querySelector('svg path')?.getAttribute('d');
    await waitFor(() => expect(icon(DARK_ON)).toBeTruthy());
    await waitFor(() => expect(icon(CONTRAST_ON)).toBeTruthy());
    const moon = icon(DARK_ON);
    const contrast = icon(CONTRAST_ON);
    await user.click(header().getByRole('button', { name: DARK_ON }));
    await waitFor(() => expect(icon(LIGHT_ON)).toBeTruthy());
    await waitFor(() => expect(icon(LIGHT_ON)).not.toBe(moon));
    expect(icon(CONTRAST_ON)).toBe(contrast);
    expect(new Set([moon, contrast, icon(LIGHT_ON)]).size).toBe(3);
  });

  it('shows a tooltip with the name of each toggle, and the new name after a click (A-11)', async () => {
    renderFrameWithDisplay();
    fireEvent.mouseOver(header().getByRole('button', { name: DARK_ON }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(DARK_ON);
    fireEvent.click(header().getByRole('button', { name: DARK_ON }));
    fireEvent.mouseOut(header().getByRole('button', { name: LIGHT_ON }));
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    fireEvent.mouseOver(header().getByRole('button', { name: LIGHT_ON }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(LIGHT_ON);
    fireEvent.mouseOut(header().getByRole('button', { name: LIGHT_ON }));
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    fireEvent.mouseOver(header().getByRole('button', { name: CONTRAST_ON }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(CONTRAST_ON);
  });

  it('operates a toggle with the keyboard (PG-12)', async () => {
    const user = userEvent.setup();
    renderFrameWithDisplay();
    header().getByRole('button', { name: DARK_ON }).focus();
    await user.keyboard('{Enter}');
    expect(modes()).toBe('DARK false');
    expect(header().getByRole('button', { name: LIGHT_ON })).toHaveFocus();
  });

  it('shows the toggles without a DisplayProvider, and a click then changes nothing', async () => {
    const user = userEvent.setup();
    renderFrame();
    await user.click(header().getByRole('button', { name: DARK_ON }));
    expect(header().getByRole('button', { name: DARK_ON })).toBeInTheDocument();
  });
});
