import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { EuiPageTemplate, EuiProvider } from '@elastic/eui';
import { AppFrame, type AppFrameProps } from './AppFrame';
import type { MenuConfig } from './menu';

const menu: MenuConfig = {
  heading: 'Katalog',
  groups: [
    {
      title: 'Komponenten',
      links: [
        { label: 'Rahmen', hash: '#rahmen' },
        { label: 'Listen', hash: '#listen' },
      ],
    },
    { title: 'Grundlagen', links: [{ label: 'Formate', hash: '#formate' }] },
  ],
};

function renderFrame(props: Partial<AppFrameProps> = {}) {
  return render(
    <EuiProvider colorMode="light">
      <AppFrame
        menu={menu}
        currentHash="#listen"
        homeHash="#rahmen"
        breadcrumbs={[{ label: 'Katalog', hash: '#rahmen' }, { label: 'Listen' }]}
        {...props}
      >
        <EuiPageTemplate.Header pageTitle="Listen" />
        <EuiPageTemplate.Section>Inhalt der Seite</EuiPageTemplate.Section>
      </AppFrame>
    </EuiProvider>,
  );
}

describe('AppFrame side menu', () => {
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

  it('renders a group title as text, not as a link or a button', () => {
    renderFrame();
    expect(screen.getByText('Komponenten')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Komponenten' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Komponenten' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Grundlagen' })).toBeNull();
  });

  it('shows the heading of the side menu', () => {
    renderFrame();
    expect(screen.getByRole('heading', { name: 'Katalog' })).toBeInTheDocument();
  });

  it('shows the button "Menü öffnen" on a small screen and opens the menu', () => {
    window.innerWidth = 500;
    try {
      renderFrame();
      const button = screen.getByRole('button', { name: 'Menü öffnen' });
      expect(button).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-expanded', 'true');
    } finally {
      window.innerWidth = 1024;
    }
  });
});

describe('AppFrame breadcrumbs (PG-2)', () => {
  it('shows one row of breadcrumbs; the last item is not a link', () => {
    renderFrame();
    const nav = screen.getByRole('navigation', { name: 'Seitenpfad' });
    expect(within(nav).getAllByRole('list')).toHaveLength(1);
    expect(within(nav).getByRole('link', { name: 'Katalog' })).toHaveAttribute('href', '#rahmen');
    const last = within(nav).getByText('Listen');
    expect(last.closest('a')).toBeNull();
    expect(last.closest('button')).toBeNull();
  });

  it('removes the link of the last item also when the configuration gives one', () => {
    renderFrame({ breadcrumbs: [{ label: 'Katalog', hash: '#rahmen' }, { label: 'Listen', hash: '#listen' }] });
    const nav = screen.getByRole('navigation', { name: 'Seitenpfad' });
    expect(within(nav).getByText('Listen').closest('a')).toBeNull();
  });
});

describe('AppFrame header', () => {
  it('has two header rows, no footer and no menu button in the header (Q11)', () => {
    const { container } = renderFrame({ pageLink: { label: 'Hilfe zu Listen', href: '#hilfe' } });
    expect(container.ownerDocument.querySelectorAll('.euiHeader')).toHaveLength(2);
    expect(container.ownerDocument.querySelector('footer')).toBeNull();
    const headers = container.ownerDocument.querySelectorAll('.euiHeader');
    headers.forEach((header) => {
      expect(within(header as HTMLElement).queryAllByRole('button', { name: /menü/i })).toHaveLength(0);
    });
  });

  it('shows the logo link "Beancount", the search and the optional page link', () => {
    renderFrame({ pageLink: { label: 'Hilfe zu Listen', href: '#hilfe' } });
    expect(screen.getByRole('link', { name: 'Beancount' })).toHaveAttribute('href', '#rahmen');
    expect(screen.getAllByPlaceholderText('Seiten durchsuchen').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Hilfe zu Listen' })).toHaveAttribute('href', '#hilfe');
  });

  it('shows no page link when the page gives none', () => {
    renderFrame();
    expect(screen.queryByRole('navigation', { name: 'Seitenlink' })).toBeNull();
  });

  it('shows the optional banner in the page, above the page header (E-16)', () => {
    renderFrame({ banner: <EuiPageTemplate.Section>Banner der App</EuiPageTemplate.Section> });
    const banner = screen.getByText('Banner der App');
    const header = screen.getByRole('heading', { name: 'Listen', level: 1 });
    expect(screen.getByRole('main')).toContainElement(banner);
    expect(banner.compareDocumentPosition(header) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows the page content', () => {
    renderFrame({ onNavigate: vi.fn() });
    expect(screen.getByRole('heading', { name: 'Listen', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Inhalt der Seite')).toBeInTheDocument();
  });
});
