import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiContext, EuiPageTemplate, useEuiTheme } from '@elastic/eui';
import { euiI18nMapping } from '../i18n';
import { renderWithEui } from '../test/renderWithEui';
import { stubSystem } from '../test/systemSettings';
import { AppFrame, CHANGELOG_URL, DOCS_URL, SETTINGS_HASH, type AppFrameProps } from './AppFrame';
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
const LANGUAGE_BUTTON = 'Sprache wählen';
const USER_BUTTON = 'Benutzermenü öffnen';

/** Run a test on a small screen (breakpoint xs). jsdom has a width of 1024 px. */
async function onSmallScreen(test: () => Promise<void> | void) {
  window.innerWidth = 420;
  try {
    await test();
  } finally {
    window.innerWidth = 1024;
  }
}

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
    expect(header().queryAllByRole('button', { name: /^Menü/ })).toHaveLength(0);
  });

  it('shows the logo link, the book button and the 6 controls of the right side, in this order', () => {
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
      'Sprache wählen',
      'Änderungen ansehen',
      'Dokumentation öffnen',
      'Benutzermenü öffnen',
    ]);
    // The 6 controls are the right section of the header (spec #131, R4).
    const right = banner().querySelector('[class*="euiHeaderSection-right"]') as HTMLElement;
    expect(right.querySelectorAll('a, button')).toHaveLength(6);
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

  it('shows a tooltip with the name of each icon link, and none on a button of a popover (A-11)', async () => {
    renderFrame();
    fireEvent.mouseOver(header().getByRole('link', { name: 'Änderungen ansehen' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Änderungen ansehen');
    fireEvent.mouseOut(header().getByRole('link', { name: 'Änderungen ansehen' }));
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    fireEvent.mouseOver(header().getByRole('link', { name: 'Dokumentation öffnen' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Dokumentation öffnen');
    fireEvent.mouseOut(header().getByRole('link', { name: 'Dokumentation öffnen' }));
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    for (const name of [BOOK_BUTTON, LANGUAGE_BUTTON, USER_BUTTON]) {
      fireEvent.mouseOver(header().getByRole('button', { name }));
      await new Promise((resolve) => setTimeout(resolve, 400));
      expect(screen.queryByRole('tooltip')).toBeNull();
      fireEvent.mouseOut(header().getByRole('button', { name }));
    }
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
    expect(header().getByRole('button', { name: LANGUAGE_BUTTON })).toHaveFocus();
    await user.tab();
    expect(header().getByRole('link', { name: 'Änderungen ansehen' })).toHaveFocus();
    await user.tab();
    expect(header().getByRole('link', { name: 'Dokumentation öffnen' })).toHaveFocus();
    await user.tab();
    expect(header().getByRole('button', { name: USER_BUTTON })).toHaveFocus();
  });

  it('shows the optional banner in the page, above the page header (E-16)', () => {
    renderFrame({ banner: <EuiPageTemplate.Section>Banner der App</EuiPageTemplate.Section> });
    const banner = screen.getByText('Banner der App');
    const header = screen.getByRole('heading', { name: 'Listen', level: 1 });
    expect(screen.getByRole('main')).toContainElement(banner);
    expect(banner.compareDocumentPosition(header) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
    expect(sentence.textContent).toBe('Ein neues Haushaltsbuch legst du im Chat mit /beancount:onboarding an.');
    expect(sentence.querySelector('code')).toHaveTextContent('/beancount:onboarding');
    // No button for a new book: the action is only in the chat (spec #131, R3).
    expect(within(popover).queryByRole('button')).toBeNull();
  });

  it('closes the popover with Escape and gives the focus back to the button (PG-12)', async () => {
    renderFrame();
    const user = userEvent.setup();
    const button = header().getByRole('button', { name: BOOK_BUTTON });
    await user.click(button);
    const popover = await screen.findByRole('dialog', { name: 'Haushaltsbücher' });
    // The popover keeps the focus inside it (ownFocus). Escape before that point races with the
    // focus trap of EuiPopover, and the focus can stay on the body (macOS CI, spec #359 Q9).
    await waitFor(() => expect(popover.contains(document.activeElement)).toBe(true));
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
    act(() => header().getByRole('button', { name: DARK_ON }).focus());
    await user.keyboard('{Enter}');
    expect(modes()).toBe('DARK false');
    expect(header().getByRole('button', { name: LIGHT_ON })).toHaveFocus();
    // The focus shows the tooltip. Wait for it, so that the test ends without an open update.
    expect(await screen.findByRole('tooltip')).toHaveTextContent(LIGHT_ON);
  });

  it('shows the toggles without a DisplayProvider, and a click then changes nothing', async () => {
    const user = userEvent.setup();
    renderFrame();
    await user.click(header().getByRole('button', { name: DARK_ON }));
    expect(header().getByRole('button', { name: DARK_ON })).toBeInTheDocument();
  });
});

describe('AppFrame language control (spec #131, Q2)', () => {
  it('opens a popover that shows "Deutsch (Österreich)" as the current language', async () => {
    renderFrame();
    const user = userEvent.setup();
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(header().getByRole('button', { name: LANGUAGE_BUTTON }));
    const popover = await screen.findByRole('dialog', { name: 'Sprache wählen' });
    const items = within(popover).getAllByRole('menuitem');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent('Deutsch (Österreich)');
    // The current language has aria-current and an icon (the check), not only a color (CR-4).
    expect(items[0]).toHaveAttribute('aria-current', 'true');
    expect(items[0].querySelector('svg.euiContextMenu__icon')).not.toBeNull();
  });

  it('closes the popover when the user selects the language', async () => {
    renderFrame();
    const user = userEvent.setup();
    await user.click(header().getByRole('button', { name: LANGUAGE_BUTTON }));
    const popover = await screen.findByRole('dialog', { name: 'Sprache wählen' });
    await user.click(within(popover).getByRole('menuitem', { name: 'Deutsch (Österreich)' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('opens with Enter, closes with Escape and gives the focus back to the button (PG-12)', async () => {
    renderFrame();
    const user = userEvent.setup();
    const button = header().getByRole('button', { name: LANGUAGE_BUTTON });
    act(() => button.focus());
    await user.keyboard('{Enter}');
    const popover = await screen.findByRole('dialog', { name: 'Sprache wählen' });
    // Escape only after the focus is inside the popover (see the test of the book button).
    await waitFor(() => expect(popover.contains(document.activeElement)).toBe(true));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(button).toHaveFocus());
  });
});

describe('AppFrame user menu (spec #131, Q6)', () => {
  it('shows the initial of the user in an avatar that has no name of its own', () => {
    renderFrame();
    const button = header().getByRole('button', { name: USER_BUTTON });
    const avatar = button.querySelector('.euiAvatar') as HTMLElement;
    expect(avatar).toHaveTextContent('B');
    expect(avatar).toHaveAttribute('aria-hidden', 'true');
    expect(avatar).not.toHaveAttribute('title');
    expect(avatar.getAttribute('aria-label')).toBe('');
    expect(header().getAllByRole('button', { name: USER_BUTTON })).toHaveLength(1);
  });

  it('shows no tooltip on the avatar (A-11)', async () => {
    renderFrame();
    const avatar = header().getByRole('button', { name: USER_BUTTON }).querySelector('.euiAvatar') as HTMLElement;
    fireEvent.mouseOver(avatar);
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('opens a popover with the title "Benutzer" and only the item "Einstellungen öffnen"', async () => {
    renderFrame();
    const user = userEvent.setup();
    await user.click(header().getByRole('button', { name: USER_BUTTON }));
    const popover = await screen.findByRole('dialog', { name: 'Benutzermenü' });
    expect(within(popover).getByText('Benutzer')).toBeInTheDocument();
    const items = within(popover).getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Einstellungen öffnen']);
    expect(items[0]).toHaveAttribute('href', SETTINGS_HASH);
    expect(SETTINGS_HASH).toBe('#einstellungen/allgemein');
    // A link inside the app opens in the same tab (A-13).
    expect(items[0]).not.toHaveAttribute('target');
    expect(items[0].querySelector('svg.euiContextMenu__icon')).not.toBeNull();
  });

  it('shows the name of the user and uses the target of the settings from the props', async () => {
    renderFrame({ userName: 'Anna Muster', settingsHash: '#regeln' });
    const user = userEvent.setup();
    const button = header().getByRole('button', { name: USER_BUTTON });
    expect(button.querySelector('.euiAvatar')).toHaveTextContent('AM');
    await user.click(button);
    const popover = await screen.findByRole('dialog', { name: 'Benutzermenü' });
    expect(within(popover).getByText('Anna Muster')).toBeInTheDocument();
    expect(within(popover).getByRole('menuitem', { name: 'Einstellungen öffnen' })).toHaveAttribute('href', '#regeln');
  });

  it('closes the popover when the user selects "Einstellungen öffnen"', async () => {
    renderFrame();
    const user = userEvent.setup();
    await user.click(header().getByRole('button', { name: USER_BUTTON }));
    const popover = await screen.findByRole('dialog', { name: 'Benutzermenü' });
    await user.click(within(popover).getByRole('menuitem', { name: 'Einstellungen öffnen' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('opens with Enter, closes with Escape and gives the focus back to the button (PG-12)', async () => {
    renderFrame();
    const user = userEvent.setup();
    const button = header().getByRole('button', { name: USER_BUTTON });
    act(() => button.focus());
    await user.keyboard('{Enter}');
    const popover = await screen.findByRole('dialog', { name: 'Benutzermenü' });
    // Escape only after the focus is inside the popover (see the test of the book button).
    await waitFor(() => expect(popover.contains(document.activeElement)).toBe(true));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(button).toHaveFocus());
  });
});

describe('AppFrame popovers at the end of the header', () => {
  // jsdom has no layout. The test gives the button and the panel a box, as a window of
  // 1024 × 768 px has them, and reads the position that EuiPopover computes.
  const BUTTON = { left: 968, top: 4, width: 48, height: 40 };
  const PANEL = { width: 256, height: 85 };

  function box(left: number, top: number, width: number, height: number): DOMRect {
    return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) };
  }

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('euiPopover__panel')) {
        return box(parseFloat(this.style.left) || 0, parseFloat(this.style.top) || 0, PANEL.width, PANEL.height);
      }
      if (this.closest('.euiPopover')) return box(BUTTON.left, BUTTON.top, BUTTON.width, BUTTON.height);
      return box(0, 0, 1024, 768);
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('euiPopover__panel') ? PANEL.width : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('euiPopover__panel') ? PANEL.height : 0;
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([
    [LANGUAGE_BUTTON, 'Sprache wählen'],
    [USER_BUTTON, 'Benutzermenü'],
  ])('opens the popover of "%s" under its button and inside the window', async (buttonName, dialogName) => {
    renderFrame();
    const user = userEvent.setup();
    await user.click(header().getByRole('button', { name: buttonName }));
    const panel = await screen.findByRole('dialog', { name: dialogName });
    await waitFor(() => expect(panel.style.top).not.toBe(''));
    const top = parseFloat(panel.style.top);
    const left = parseFloat(panel.style.left);
    // Under the button: the panel starts below the lower edge of the button.
    expect(top).toBeGreaterThanOrEqual(BUTTON.top + BUTTON.height);
    expect(panel).toHaveAttribute('data-popover-panel');
    // Inside the window, and its end is at the end of the button (anchorPosition="downRight").
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + PANEL.width).toBeLessThanOrEqual(1024);
    expect(left + PANEL.width).toBe(BUTTON.left + BUTTON.width);
  });
});

describe('AppFrame header on a small screen (spec #131, A3)', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('shows only the logo link, the book button and the user menu', () =>
    onSmallScreen(() => {
      renderFrame();
      const controls = [...banner().querySelectorAll('a, button')].map(
        (control) => control.getAttribute('aria-label') ?? control.textContent,
      );
      expect(controls).toEqual(['Beancount', BOOK_BUTTON, USER_BUTTON]);
    }));

  it('shows the modes, the language, the 2 links and the settings in the user menu', () =>
    onSmallScreen(async () => {
      renderFrame();
      const user = userEvent.setup();
      await user.click(header().getByRole('button', { name: USER_BUTTON }));
      const popover = await screen.findByRole('dialog', { name: 'Benutzermenü' });
      const menu = within(popover).getByRole('menu');
      expect(within(menu).getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
        DARK_ON,
        CONTRAST_ON,
        'Änderungen ansehen(öffnet einen neuen Tab)',
        'Dokumentation öffnen(öffnet einen neuen Tab)',
        'Einstellungen öffnen',
      ]);
      // The language is text, not a control: the app has one language. A menu holds only items,
      // so the text is in the popover and outside the menu.
      const language = within(popover).getByText('Sprache: Deutsch (Österreich)');
      expect(language.closest('a, button')).toBeNull();
      expect(menu).not.toContainElement(language);
      expect(within(popover).getAllByRole('menuitem')).toHaveLength(5);
      // The two links leave the app (A-13, A-4).
      const changelog = within(popover).getByRole('menuitem', { name: /^Änderungen ansehen/ });
      const docs = within(popover).getByRole('menuitem', { name: /^Dokumentation öffnen/ });
      expect(changelog).toHaveAttribute('href', CHANGELOG_URL);
      expect(docs).toHaveAttribute('href', DOCS_URL);
      for (const link of [changelog, docs]) {
        expect(link).toHaveAttribute('target', '_blank');
        expect(link.getAttribute('rel')).toContain('noreferrer');
      }
      expect(within(popover).getByRole('menuitem', { name: 'Einstellungen öffnen' })).toHaveAttribute(
        'href',
        SETTINGS_HASH,
      );
    }));

  it('changes the color mode and the high contrast mode with the items of the user menu', () =>
    onSmallScreen(async () => {
      renderFrameWithDisplay();
      const user = userEvent.setup();
      expect(modes()).toBe('LIGHT false');
      await user.click(header().getByRole('button', { name: USER_BUTTON }));
      const popover = await screen.findByRole('dialog', { name: 'Benutzermenü' });
      await user.click(within(popover).getByRole('menuitem', { name: DARK_ON }));
      expect(modes()).toBe('DARK false');
      expect(window.localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBe('dark');
      // The item names the next action, as the toggle of the header does, and has no aria-pressed (A-12).
      const lightOn = within(popover).getByRole('menuitem', { name: LIGHT_ON });
      expect(within(popover).queryByRole('menuitem', { name: DARK_ON })).toBeNull();
      expect(popover.querySelector('[aria-pressed]')).toBeNull();
      await user.click(within(popover).getByRole('menuitem', { name: CONTRAST_ON }));
      expect(modes()).toBe('DARK preferred');
      expect(within(popover).getByRole('menuitem', { name: CONTRAST_OFF })).toBeInTheDocument();
      await user.click(lightOn);
      expect(modes()).toBe('LIGHT preferred');
    }));

  it('operates the user menu with the keyboard (PG-12)', () =>
    onSmallScreen(async () => {
      renderFrameWithDisplay();
      const user = userEvent.setup();
      const button = header().getByRole('button', { name: USER_BUTTON });
      act(() => button.focus());
      await user.keyboard('{Enter}');
      const popover = await screen.findByRole('dialog', { name: 'Benutzermenü' });
      // jsdom has no layout, so the arrow keys of the menu find no item. The test sets the focus.
      act(() => within(popover).getByRole('menuitem', { name: DARK_ON }).focus());
      await user.keyboard('{Enter}');
      expect(modes()).toBe('DARK false');
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      await waitFor(() => expect(button).toHaveFocus());
    }));
});
