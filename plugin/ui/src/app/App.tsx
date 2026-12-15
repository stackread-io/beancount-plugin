// App "Haushaltsbuch" (index.html): the pages of a household inside AppFrame (PT-11).
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab (a fully empty page uses EuiPageTemplate.EmptyPrompt without a page header),
// components/display/empty-prompt/, components/navigation/buttons/button/.
// Rules: PG-2 (no breadcrumbs: the page title and the current link of the menu tell the place),
// PG-3 (a page gets the rest of the hash, for example its tab), PG-15, ST-1 and CR-2 (an address
// without a page shows "Seite nicht gefunden" with one action of verb and noun), V-13 (tell the
// real cause), V-11 (the title of a page is its menu label, spec #131, R5), ST-1 and CR-10 (a
// link of the menu whose page a later spec builds shows the empty state of PlannedPage), E-16 (one
// error banner at the top of the page), spec #134, Q18 and PT-11 (each draft of a plan is a link
// of the side menu, and the link of the open draft is the current link).
// The app follows location.hash, so a reload shows the same page.
// The pages read the book through the data layer (ADR 0011, layer L5): `source` is the HTTP
// source in the shipped page (src/main.tsx) and the demo source in `npm run dev` and in the tests.
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { EuiButton, EuiPageTemplate } from '@elastic/eui';
import { BookDataProvider, useBookData, useWorkingData } from '../data/BookData';
import { AppToastProvider } from './AppToast';
import type { DataSource } from '../data/DataSource';
import { demoSource } from '../data/demoSource';
import { AppFrame } from '../frame/AppFrame';
import { menuLinks, type MenuConfig, type MenuLink } from '../frame/menu';
import { DRAFTS_KEY, isPlanPath, loadDrafts, menuWithDrafts, PLAN_HASH, PlanPages } from '../plan/PlanPages';
import { REPORT_HASH, REPORT_TITLE, ReportPage } from '../report/ReportPage';
import { ALLGEMEIN_HASH, AllgemeinPage, BOOK_INFO_KEY, loadBookInfo } from './AllgemeinPage';
import { BUCHUNGEN_HASH, BuchungenPage } from './BuchungenPage';
import { ConnectionBanner } from './ConnectionBanner';
import { DAUERAUFTRAEGE_HASH, DauerauftraegePage } from './DauerauftraegePage';
import { APP_HOME, appMenu } from './menu';
import { PlannedPage } from './PlannedPage';
import { plannedPages, type PlannedPageConfig } from './planned';
import { RegelnPage } from './RegelnPage';

/**
 * The name in the book button while the facts of the book load, on an error, and for a book
 * without a title: the word of the glossary (spec #131, R6). Else the button shows the title of
 * the book (spec #136, R11).
 */
export const BOOK_NAME = 'Haushaltsbuch';
/** The name in the user menu while the facts load, on an error, and without a name (spec #136, Q5). */
export const USER_NAME = 'Benutzer';

// The page of each first part of the hash. A page gets the rest of the hash as subPath (PG-3).
// The pages "Journal" and "Regeln" show the transactions and the rules of the book (spec #71).
// A link of the menu without a page here has an entry in plannedPages (planned.ts) until its
// page exists.
const appPages: Record<string, ComponentType<{ subPath?: string }>> = {
  [REPORT_HASH]: ReportPage,
  [BUCHUNGEN_HASH]: BuchungenPage,
  '#regeln': RegelnPage,
  // "Neuer Plan", the page of each draft and "Aktiver Plan" (spec #134).
  [PLAN_HASH]: PlanPages,
};

// A page below a section of the menu: its full hash. It has no page below it.
const appSubPages: Record<string, ComponentType<{ subPath?: string }>> = {
  [ALLGEMEIN_HASH]: AllgemeinPage,
  [DAUERAUFTRAEGE_HASH]: DauerauftraegePage,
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

export interface ResolvedHash {
  /** The link of the side menu that is current for the hash. */
  link?: MenuLink;
  page: string;
  subPath?: string;
  /** True: `appPages` or `appSubPages` has the page of the hash. */
  hasPage: boolean;
  /** The page of the hash, when `hasPage` is true. */
  component?: ComponentType<{ subPath?: string }>;
  /** The empty state of the hash, if a later spec builds its page. */
  planned?: PlannedPageConfig;
}

/**
 * The link of the menu for a hash, and its page: a page of `appPages` or a planned page.
 * - A hash that is a link, or that is below a link, has that link: "#buchungen/b-60" → "Journal".
 * - A page with tabs has one link for all its tabs: "#bericht/einnahmen" → "Jahresbericht".
 * - A planned page has only its own hash: "#budget/prognose" → "Prognose", also with a query.
 *   It has no page below it: "#budget/prognose/2027" → none (PG-15).
 * - A page of `appSubPages` has only its own hash, as a planned page:
 *   "#einstellungen/allgemein" → "Allgemein", "#einstellungen/allgemein/x" → none (PG-15).
 * - Each other hash has no link, also under a section: "#budget/xyz" → none (PG-15).
 * - The section "Plan" has one page for each link: "#plan/entwurf/<id>" has the link of its draft
 *   in `menu`. Without that link, the page tells that the draft does not exist. "#plan/xyz" → none.
 *
 * `menu` is the side menu with the links of the drafts. The default has no draft.
 */
export function resolveHash(hash: string, menu: MenuConfig = appMenu): ResolvedHash {
  const { page, subPath } = splitHash(hash);
  const [path] = hash.split('?');
  const links = menuLinks(menu);
  const planned = Object.hasOwn(plannedPages, path) ? plannedPages[path] : undefined;
  const plannedLink = planned ? links.find((item) => item.hash === path) : undefined;
  if (planned && plannedLink) return { link: plannedLink, page, subPath, hasPage: false, planned };
  const subPageLink = Object.hasOwn(appSubPages, path) ? links.find((item) => item.hash === path) : undefined;
  if (subPageLink) return { link: subPageLink, page, hasPage: true, component: appSubPages[path] };
  if (page === PLAN_HASH) {
    const hasPlanPage = isPlanPath(subPath);
    const link = links.find((item) => item.hash === path);
    return hasPlanPage
      ? { link, page, subPath, hasPage: true, component: appPages[page] }
      : { link, page, subPath, hasPage: false };
  }
  const hasPage = Object.hasOwn(appPages, page);
  const link = hasPage
    ? (links.find((item) => path === item.hash || path.startsWith(`${item.hash}/`)) ??
      links.find((item) => splitHash(item.hash).page === page))
    : undefined;
  return hasPage && link !== undefined
    ? { link, page, subPath, hasPage: true, component: appPages[page] }
    : { link, page, subPath, hasPage: false };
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

/**
 * The frame with the page of the hash. It reads the drafts for the side menu (spec #134, Q18), and
 * the name of the book and of the user from the facts of the book (spec #136, R3, R11). While the
 * facts load, and on an error, the header shows the words of the glossary: the page shows the
 * state of the error (E-15, E-16).
 */
function Pages({ hash }: { hash: string }) {
  const drafts = useWorkingData(DRAFTS_KEY, loadDrafts, { inFrame: true });
  const info = useBookData(BOOK_INFO_KEY, loadBookInfo, { inFrame: true });
  const menu = useMemo(() => menuWithDrafts(appMenu, drafts.status === 'ready' ? drafts.data : []), [drafts]);
  const { link, subPath, component: Page, planned } = resolveHash(hash, menu);
  const facts = info.status === 'ready' ? info.data : null;

  return (
    <AppFrame
      menu={menu}
      currentHash={link?.hash ?? ''}
      homeHash={APP_HOME}
      bookName={facts?.title || BOOK_NAME}
      userName={facts?.user || USER_NAME}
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
  );
}

export function App({ source = demoSource, onNewBuild }: AppProps) {
  const [hash, setHash] = useState(currentHash);

  useEffect(() => {
    const onHashChange = () => setHash(currentHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return (
    <BookDataProvider source={source} onNewBuild={onNewBuild}>
      {/* One toast list for the app: a toast stays when a write opens a different page (ST-6). */}
      <AppToastProvider>
        <Pages hash={hash} />
      </AppToastProvider>
    </BookDataProvider>
  );
}

