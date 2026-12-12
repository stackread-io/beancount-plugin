// App "Haushaltsbuch" (index.html): the pages of a household inside AppFrame (PT-11).
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab (a fully empty page uses EuiPageTemplate.EmptyPrompt without a page header),
// components/display/empty-prompt/, components/navigation/buttons/button/.
// Rules: PG-2 (breadcrumbs "Haushaltsbuch › Bericht", the last item is not a link; the event page
// of a difference adds "Verlauf"), PG-3 (a page
// gets the rest of the hash, for example its tab), ST-1 and CR-2 (empty state with one action of
// verb and noun), V-13 (tell the real cause).
// The app follows location.hash, so a reload shows the same page.
import { useEffect, useState, type ComponentType } from 'react';
import { EuiButton, EuiPageTemplate } from '@elastic/eui';
import { BuchungenPage, RegelnPage } from '../catalog/ListDemoPage';
import { AppFrame } from '../frame/AppFrame';
import { menuLinks } from '../frame/menu';
import { REPORT_HASH, reportCrumbs, ReportPage } from '../report/ReportPage';
import { APP_HOME, appMenu } from './menu';

// The pages "Buchungen" and "Regeln" use the list configurations of src/demo/ (spec #73, Q2).
const appPages: Record<string, ComponentType<{ subPath?: string }>> = {
  [REPORT_HASH]: ReportPage,
  '#buchungen': ({ subPath }) => <BuchungenPage subPath={subPath} stateControl={false} />,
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
          Bericht öffnen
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

  const { page, subPath } = splitHash(hash);
  // A menu link can name a tab of its page: "#bericht/ausgaben" is the link of the page "#bericht".
  const link = menuLinks(appMenu).find((item) => splitHash(item.hash).page === page);
  const Page = appPages[page];
  // The page "Bericht" can add a level: the event page of a difference (PG-2).
  const pageLabel = link?.label ?? 'Seite nicht gefunden';
  const pageCrumbs = page === REPORT_HASH && link ? reportCrumbs(pageLabel, subPath) : [{ label: pageLabel }];

  return (
    <AppFrame
      menu={appMenu}
      currentHash={link?.hash ?? page}
      homeHash={APP_HOME}
      breadcrumbs={[{ label: appMenu.heading, hash: APP_HOME }, ...pageCrumbs]}
    >
      {Page ? <Page subPath={subPath} /> : <NotFoundPage />}
    </AppFrame>
  );
}
