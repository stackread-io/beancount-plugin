// App "Haushaltsbuch" (index.html): the pages of a household inside AppFrame (PT-11).
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab (a fully empty page uses EuiPageTemplate.EmptyPrompt without a page header),
// components/display/empty-prompt/, components/navigation/buttons/button/.
// Rules: PG-2 (no breadcrumbs: the page title and the current link of the menu tell the place),
// PG-3 (a page gets the rest of the hash, for example its tab), PG-15, ST-1 and CR-2 (an address
// without a page shows "Seite nicht gefunden" with one action of verb and noun), V-13 (tell the
// real cause), V-11 (the title of a page is its menu label, spec #131, R5).
// The app follows location.hash, so a reload shows the same page.
import { useEffect, useState, type ComponentType } from 'react';
import { EuiButton, EuiPageTemplate } from '@elastic/eui';
import { BuchungenPage, RegelnPage } from '../catalog/ListDemoPage';
import { AppFrame } from '../frame/AppFrame';
import { menuLinks, type MenuLink } from '../frame/menu';
import { REPORT_HASH, REPORT_TITLE, ReportPage } from '../report/ReportPage';
import { APP_HOME, appMenu } from './menu';

/**
 * The name of the open book in the book button. The data of the app has no name of the book yet
 * (spec #71), so the button shows the word of the glossary (spec #131, R6).
 */
export const BOOK_NAME = 'Haushaltsbuch';

// The page of each first part of the hash. A page gets the rest of the hash as subPath (PG-3).
// The pages "Journal" and "Regeln" use the list configurations of src/demo/ (spec #73, Q2).
// A link of the menu without a page here shows "Seite nicht gefunden" until its page exists.
const appPages: Record<string, ComponentType<{ subPath?: string }>> = {
  [REPORT_HASH]: ReportPage,
  '#buchungen': ({ subPath }) => <BuchungenPage subPath={subPath} stateControl={false} title="Journal" />,
  '#regeln': () => <RegelnPage stateControl={false} />,
};

/**
 * "#bericht/einnahmen?jahr=2025" → the page "#bericht" and the sub path "einnahmen?jahr=2025".
 * "#bericht?jahr=2025" → the page "#bericht" and the sub path "?jahr=2025".
 */
export function splitHash(hash: string): { page: string; subPath?: string } {
  const queryStart = hash.indexOf('?');
  const path = queryStart < 0 ? hash : hash.slice(0, queryStart);
  const query = queryStart < 0 ? '' : hash.slice(queryStart);
  const [page, ...rest] = path.split('/');
  const subPath = rest.join('/') + query;
  return { page, subPath: subPath === '' ? undefined : subPath };
}

/**
 * The link of the menu for a hash, and whether the hash has a page.
 * - A hash that is a link, or that is below a link, has that link: "#buchungen/b-60" → "Journal".
 * - A page with tabs has one link for all its tabs: "#bericht/einnahmen" → "Jahresbericht".
 * - Each other hash has no link, also under a section: "#budget/xyz" → none (PG-15).
 */
export function resolveHash(hash: string): { link?: MenuLink; page: string; subPath?: string; hasPage: boolean } {
  const { page, subPath } = splitHash(hash);
  const [path] = hash.split('?');
  const links = menuLinks(appMenu);
  const hasPage = page in appPages;
  const link =
    links.find((item) => path === item.hash || path.startsWith(`${item.hash}/`)) ??
    (hasPage ? links.find((item) => splitHash(item.hash).page === page) : undefined);
  return { link, page, subPath, hasPage: hasPage && link !== undefined };
}

function currentHash(): string {
  return window.location.hash || APP_HOME;
}

function NotFoundPage() {
  return (
    <EuiPageTemplate.EmptyPrompt
      title={<h2>Seite nicht gefunden</h2>}
      body={<p>Das Haushaltsbuch hat keine Seite mit dieser Adresse.</p>}
      actions={
        <EuiButton fill href={APP_HOME}>
          {REPORT_TITLE} öffnen
        </EuiButton>
      }
    />
  );
}

export function App() {
  const [hash, setHash] = useState(currentHash);

  useEffect(() => {
    const onHashChange = () => setHash(currentHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const { link, page, subPath, hasPage } = resolveHash(hash);
  const Page = hasPage ? appPages[page] : undefined;

  return (
    <AppFrame menu={appMenu} currentHash={link?.hash ?? ''} homeHash={APP_HOME} bookName={BOOK_NAME}>
      {Page ? <Page subPath={subPath} /> : <NotFoundPage />}
    </AppFrame>
  );
}
