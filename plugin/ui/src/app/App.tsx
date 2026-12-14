// App "Haushaltsbuch" (index.html): the pages of a household inside AppFrame (PT-11).
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab (a fully empty page uses EuiPageTemplate.EmptyPrompt without a page header),
// components/display/empty-prompt/, components/navigation/buttons/button/.
// Rules: PG-2 (no breadcrumbs: the page title and the current link of the menu tell the place),
// PG-3 (a page gets the rest of the hash, for example its tab), PG-15, ST-1 and CR-2 (an address
// without a page shows "Seite nicht gefunden" with one action of verb and noun), V-13 (tell the
// real cause), V-11 (the title of a page is its menu label, spec #131, R5), ST-1 and CR-10 (a
// link of the menu whose page a later spec builds shows the empty state of PlannedPage), E-16 (one
// error banner at the top of the page).
// The app follows location.hash, so a reload shows the same page.
// The pages read the book through the data layer (ADR 0011, layer L5): `source` is the HTTP
// source in the shipped page (src/main.tsx) and the demo source in `npm run dev` and in the tests.
import { useEffect, useState, type ComponentType } from 'react';
import { EuiButton, EuiPageTemplate } from '@elastic/eui';
import { BookDataProvider } from '../data/BookData';
import type { DataSource } from '../data/DataSource';
import { demoSource } from '../data/demoSource';
import { AppFrame } from '../frame/AppFrame';
import { menuLinks, type MenuLink } from '../frame/menu';
import { EREIGNISSE_HASH, EreignissePage } from '../konten/EreignissePage';
import { JOURNAL_HASH, JournalPage } from '../konten/JournalPage';
import { KONTENPLAN_HASH, KontenplanPage } from '../konten/KontenplanPage';
import { REPORT_HASH, REPORT_TITLE, ReportPage } from '../report/ReportPage';
import { ConnectionBanner } from './ConnectionBanner';
import { APP_HOME, appMenu } from './menu';
import { PlannedPage } from './PlannedPage';
import { plannedPages, type PlannedPageConfig } from './planned';
import { RegelnPage } from './RegelnPage';

/**
 * The name of the open book in the book button. The tools that the page reads give no name of the
 * book yet, so the button shows the word of the glossary (spec #131, R6).
 */
export const BOOK_NAME = 'Haushaltsbuch';

// The page of each first part of the hash. A page gets the rest of the hash as subPath (PG-3).
// A page of a section has a key of 2 parts, for example "#konten/ereignisse": the section itself
// has no page. A key of 2 parts wins against a key of 1 part.
// The page "Regeln" shows the rules of the book (spec #71). The page "Journal" shows the entries
// of the book (spec #133); it replaces the list of transactions at "#buchungen". The page
// "Kontenplan" shows the tree of the accounts with the entries of the selected account.
// A link of the menu without a page here has an entry in plannedPages (planned.ts) until its
// page exists.
const appPages: Record<string, ComponentType<{ subPath?: string }>> = {
  [REPORT_HASH]: ReportPage,
  '#regeln': RegelnPage,
  [JOURNAL_HASH]: JournalPage,
  [KONTENPLAN_HASH]: KontenplanPage,
  [EREIGNISSE_HASH]: EreignissePage,
};

/**
 * The pages of 2 parts that have a path below them: the page "Journal" keeps the open row there,
 * "#konten/journal/t-014", and the page "Kontenplan" the selected account,
 * "#konten/kontenplan/Assets:Bank:Giro" (PG-3). The page gets the rest of the hash as subPath.
 */
const pagesWithSubPath: ReadonlySet<string> = new Set([JOURNAL_HASH, KONTENPLAN_HASH]);

/**
 * The key of `appPages` for a hash, and the rest of the hash for the page.
 * "#konten/ereignisse?art=Wohnort" → the page "#konten/ereignisse" and the sub path "?art=Wohnort".
 * A hash below a page of 2 parts has no page: "#konten/ereignisse/2026" (PG-15). The exception
 * is a page of `pagesWithSubPath`: "#konten/journal/t-014?q=miete" → the page "#konten/journal"
 * and the sub path "t-014?q=miete".
 */
function findPage(hash: string): { page: string; subPath?: string } | undefined {
  const queryStart = hash.indexOf('?');
  const path = queryStart < 0 ? hash : hash.slice(0, queryStart);
  const query = queryStart < 0 ? '' : hash.slice(queryStart);
  if (path.includes('/') && Object.hasOwn(appPages, path)) return { page: path, subPath: query === '' ? undefined : query };
  const above = [...pagesWithSubPath].find((key) => path.startsWith(`${key}/`));
  if (above !== undefined) return { page: above, subPath: path.slice(above.length + 1) + query };
  const split = splitHash(hash);
  return Object.hasOwn(appPages, split.page) ? split : undefined;
}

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

export interface ResolvedHash {
  /** The link of the side menu that is current for the hash. */
  link?: MenuLink;
  page: string;
  subPath?: string;
  /** True: `appPages` has the page of the hash. */
  hasPage: boolean;
  /** The empty state of the hash, if a later spec builds its page. */
  planned?: PlannedPageConfig;
}

/**
 * The link of the menu for a hash, and its page: a page of `appPages` or a planned page.
 * - A hash that is a link, or that is below a link, has that link: "#konten/journal/t-014" → "Journal".
 * - A page with tabs has one link for all its tabs: "#bericht/einnahmen" → "Jahresbericht".
 * - A planned page has only its own hash: "#budget/prognose" → "Prognose", also with a query.
 *   It has no page below it: "#budget/prognose/2027" → none (PG-15).
 * - Each other hash has no link, also under a section: "#budget/xyz" → none (PG-15).
 */
export function resolveHash(hash: string): ResolvedHash {
  const { page, subPath } = splitHash(hash);
  const [path] = hash.split('?');
  const links = menuLinks(appMenu);
  const planned = Object.hasOwn(plannedPages, path) ? plannedPages[path] : undefined;
  const plannedLink = planned ? links.find((item) => item.hash === path) : undefined;
  if (planned && plannedLink) return { link: plannedLink, page, subPath, hasPage: false, planned };
  const found = findPage(hash);
  const link = found
    ? (links.find((item) => path === item.hash || path.startsWith(`${item.hash}/`)) ??
      links.find((item) => splitHash(item.hash).page === found.page))
    : undefined;
  if (found && link) return { link, page: found.page, subPath: found.subPath, hasPage: true };
  return { link: undefined, page, subPath, hasPage: false };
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

export interface AppProps {
  /** The source of the data of the book. The default is the demo data. */
  source?: DataSource;
  /** Called when the files of the page changed. The default loads the page again. */
  onNewBuild?: () => void;
}

export function App({ source = demoSource, onNewBuild }: AppProps) {
  const [hash, setHash] = useState(currentHash);

  useEffect(() => {
    const onHashChange = () => setHash(currentHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const { link, page, subPath, hasPage, planned } = resolveHash(hash);
  const Page = hasPage ? appPages[page] : undefined;

  return (
    <BookDataProvider source={source} onNewBuild={onNewBuild}>
      <AppFrame
        menu={appMenu}
        currentHash={link?.hash ?? ''}
        homeHash={APP_HOME}
        bookName={BOOK_NAME}
        banner={<ConnectionBanner />}
      >
        {Page ? (
          <Page subPath={subPath} />
        ) : planned && link ? (
          <PlannedPage name={link.label} page={planned} />
        ) : (
          <NotFoundPage />
        )}
      </AppFrame>
    </BookDataProvider>
  );
}
