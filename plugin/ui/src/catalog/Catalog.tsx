// Catalog page of plugin/ui: each component with demo data, inside AppFrame (PT-11).
// EUI pages (CR-15, IM-1): components/templates/page-template/.
// The page follows location.hash, so a reload shows the same page.
import { useEffect, useState, type ComponentType } from 'react';
import { AppFrame } from '../frame/AppFrame';
import { menuLinks } from '../frame/menu';
import { CATALOG_HOME, catalogMenu } from '../demo/menu';
import { FramePage } from './FramePage';
import { NotAvailablePage } from './NotAvailablePage';

// The page of each built component, by hash. Add the page of a new component here and its link
// to src/demo/menu.ts. A link of the menu without a page shows "Komponente noch nicht verfügbar".
const catalogPages: Record<string, ComponentType> = {
  '#rahmen': FramePage,
};

function currentHash(): string {
  return window.location.hash || CATALOG_HOME;
}

export function Catalog() {
  const [hash, setHash] = useState(currentHash);

  useEffect(() => {
    const onHashChange = () => setHash(currentHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const link = menuLinks(catalogMenu).find((item) => item.hash === hash);
  const title = link?.label ?? 'Seite nicht gefunden';
  const Page = catalogPages[hash];

  return (
    <AppFrame
      menu={catalogMenu}
      currentHash={hash}
      homeHash={CATALOG_HOME}
      breadcrumbs={[{ label: 'Katalog', hash: CATALOG_HOME }, { label: title }]}
      pageLink={{
        label: 'EUI-Dokumentation',
        href: 'https://eui.elastic.co/docs/components/templates/page-template/',
      }}
    >
      {Page ? <Page /> : <NotAvailablePage homeHash={CATALOG_HOME} reason={link ? 'planned' : 'unknown'} />}
    </AppFrame>
  );
}
