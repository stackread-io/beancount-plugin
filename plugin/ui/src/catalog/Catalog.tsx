// Catalog page of plugin/ui: each component with demo data, inside AppFrame (PT-11).
// EUI pages (CR-15, IM-1): components/templates/page-template/.
// The page follows location.hash, so a reload shows the same page.
import { useEffect, useState, type ComponentType } from 'react';
import { AppFrame } from '../frame/AppFrame';
import { menuLinks } from '../frame/menu';
import { CATALOG_HOME, catalogMenu } from '../demo/menu';
import { EventPage } from './EventPage';
import { FramePage } from './FramePage';
import { BuchungenPage, DetailsPage, RegelnPage } from './ListDemoPage';
import { MONTH_GRID_HASH, MonthGridPage } from './MonthGridPage';
import { NotAvailablePage } from './NotAvailablePage';
import { TIME_CHART_HASH, TimeChartPage } from './TimeChartPage';
import { TREND_HASH, TrendPage } from './TrendPage';

// The page of each built component, by hash. Add the page of a new component here and its link
// to src/demo/menu.ts. A link of the menu without a page shows "Komponente noch nicht verfügbar".
// A page gets the rest of the hash after "/" as subPath, for example the selected tab (PG-3).
const catalogPages: Record<string, ComponentType<{ subPath?: string }>> = {
  '#rahmen': FramePage,
  '#buchungen': BuchungenPage,
  '#details': DetailsPage,
  '#regeln': RegelnPage,
  '#ereignis': EventPage,
  [TREND_HASH]: TrendPage,
  [TIME_CHART_HASH]: TimeChartPage,
  [MONTH_GRID_HASH]: MonthGridPage,
};

function currentHash(): string {
  return window.location.hash || CATALOG_HOME;
}

/** "#ereignis/plan" → the page "#ereignis" and the sub path "plan". */
function splitHash(hash: string): { page: string; subPath?: string } {
  const [page, ...rest] = hash.split('/');
  return { page, subPath: rest.length > 0 ? rest.join('/') : undefined };
}

export function Catalog() {
  const [hash, setHash] = useState(currentHash);

  useEffect(() => {
    const onHashChange = () => setHash(currentHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const { page, subPath } = splitHash(hash);
  const link = menuLinks(catalogMenu).find((item) => item.hash === page);
  const title = link?.label ?? 'Seite nicht gefunden';
  const Page = catalogPages[page];

  return (
    <AppFrame
      menu={catalogMenu}
      currentHash={page}
      homeHash={CATALOG_HOME}
      breadcrumbs={[{ label: 'Katalog', hash: CATALOG_HOME }, { label: title }]}
      pageLink={{
        label: 'EUI-Dokumentation',
        href: 'https://eui.elastic.co/docs/components/templates/page-template/',
      }}
    >
      {Page ? <Page subPath={subPath} /> : <NotAvailablePage homeHash={CATALOG_HOME} reason={link ? 'planned' : 'unknown'} />}
    </AppFrame>
  );
}
