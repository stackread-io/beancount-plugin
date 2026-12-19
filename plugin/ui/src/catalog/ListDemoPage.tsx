// Catalog pages "Buchungen", "Details" and "Regeln": ListPage (PT-10) with demo data. A row of
// "Buchungen" opens its details in DetailFlyout (PT-8); the hash keeps the open row:
// "#buchungen/b-60", and its tab: "#buchungen/b-60/verlauf". "#details" opens the newest
// transaction. The search text stays in the hash after "?q=" when the row or the tab changes:
// "#buchungen/b-60?q=status%3Aoffen" (PG-3).
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/,
// components/navigation/buttons/group/ (children API of EUI 124.0.0: `variant="selection"`,
// `type="single"`, `legend`, one EuiButton child with an id that is unique on the page for each
// state, `idSelected`, `onChange(id)`; no deprecated `options`, `color` or `name`).
// Under the list, the catalog has a control for the state of the demo data: with data, without
// data (empty state ST-1) and loading (skeleton ST-4). `stateControl={false}` hides
// the control. The app "Haushaltsbuch" has its own pages in src/app/ and does not use these pages.
import { useCallback, useMemo, useState } from 'react';
import { EuiButton, EuiButtonGroup, EuiPageTemplate, EuiTitle, EuiSpacer } from '@elastic/eui';
import { formatCount } from '../format';
import { findItemLink } from '../list/columns';
import { keepHashQuery } from '../list/hashQuery';
import { ListPage } from '../list/ListPage';
import type { ListPageProps } from '../list/ListPage';
import type { ActionResult, ListConfig } from '../list/types';
import { buchungenConfig, demoBuchungen, type Buchung } from '../demo/buchungen';
import { regelnConfig, demoRegeln, type Regel } from '../demo/regeln';
import type { DemoStore } from '../demo/store';
import { BuchungDetails } from './BuchungDetails';
import { DETAIL_OVERVIEW_TAB_ID } from '../detail/DetailFlyout';

export type DemoState = 'data' | 'empty' | 'loading';

const STATE_OPTIONS: Array<{ id: DemoState; label: string }> = [
  { id: 'data', label: 'Mit Demodaten' },
  { id: 'empty', label: 'Ohne Daten' },
  { id: 'loading', label: 'Wird geladen' },
];

// The children API of EuiButtonGroup puts the id of each button into the DOM, so each id is
// unique on the page.
const STATE_ID_PREFIX = 'catalogDemoState-';

export function DemoStateControl({ state, onChange }: { state: DemoState; onChange: (state: DemoState) => void }) {
  return (
    <EuiPageTemplate.Section color="subdued">
      {/* PG-16, PG-19: an h2 on a page is a section heading, with xxl space above and m under it. */}
      <EuiSpacer size="xxl" />
      <EuiTitle size="m">
        <h2>Zustand im Katalog</h2>
      </EuiTitle>
      <EuiSpacer size="m" />
      <EuiButtonGroup
        legend="Zustand im Katalog"
        variant="selection"
        type="single"
        idSelected={`${STATE_ID_PREFIX}${state}`}
        onChange={(id) => onChange(id.slice(STATE_ID_PREFIX.length) as DemoState)}
      >
        {STATE_OPTIONS.map((item) => (
          <EuiButton key={item.id} id={`${STATE_ID_PREFIX}${item.id}`}>
            {item.label}
          </EuiButton>
        ))}
      </EuiButtonGroup>
    </EuiPageTemplate.Section>
  );
}

function useDemoList<T>(load: () => T[]) {
  const [items, setItems] = useState<T[]>(load);
  const [state, setState] = useState<DemoState>('data');
  const changeState = (next: DemoState) => {
    setState(next);
    setItems(next === 'empty' ? [] : load());
  };
  const store: DemoStore<T> = { items, setItems };
  return { items, store, state, changeState };
}

function DemoListPage<T extends object>({
  config,
  items,
  state,
  changeState,
  stateControl,
  ...details
}: {
  config: ListConfig<T>;
  items: T[];
  state: DemoState;
  changeState: (state: DemoState) => void;
  stateControl: boolean;
} & Pick<ListPageProps<T>, 'onOpenItem' | 'openItemId' | 'onCloseItem' | 'renderDetails'>) {
  return (
    <>
      <ListPage config={config} items={state === 'loading' ? [] : items} isLoading={state === 'loading'} {...details} />
      {stateControl && <DemoStateControl state={state} onChange={changeState} />}
    </>
  );
}

export const BUCHUNGEN_HASH = '#buchungen';
export const DETAILS_HASH = '#details';

/**
 * "b-60/verlauf" → the open row "b-60" and the tab "verlauf" (PG-3). The app "Haushaltsbuch" gives
 * the sub path with the search text ("b-60?q=status%3Aoffen"); the part after "?" is not a part of
 * the path (spec #81, Q7).
 */
function parseSubPath(subPath?: string): { id?: string; tab?: string } {
  const [id, tab] = (subPath ?? '').split('?')[0].split('/');
  return { id: id || undefined, tab: tab || undefined };
}

export function BuchungenPage({
  subPath,
  pageHash = BUCHUNGEN_HASH,
  stateControl = true,
}: {
  subPath?: string;
  pageHash?: string;
  /** The page title, if it differs from the title of the list: the menu label of the page (V-11). */
  title?: string;
  /** `false`: no control "Zustand im Katalog". */
  stateControl?: boolean;
}) {
  const { items, store, state, changeState } = useDemoList<Buchung>(demoBuchungen);
  const regeln = useMemo(demoRegeln, []);
  // The hash holds the open row and its tab, so that a reload shows the same details (PG-3).
  // Catalog follows the hash, so the browser history and the menu links also open and close it.
  // "#details" without a row opens the newest transaction, until the user opens or closes a row.
  const [useNewest, setUseNewest] = useState(pageHash === DETAILS_HASH && !subPath);
  const fromHash = parseSubPath(subPath);
  const openId = fromHash.id ?? (useNewest ? newestId(items) : undefined);
  // The demo import loads the demo data again.
  const onImport = (): ActionResult => {
    const loaded = demoBuchungen();
    changeState('data');
    return { message: `${formatCount(loaded.length)} Buchungen importiert` };
  };
  const config = useMemo(() => buchungenConfig(store, onImport), [items]); // The actions read the current items.

  const setHash = (parts: Array<string | undefined>) => {
    setUseNewest(false);
    window.location.hash = keepHashQuery([pageHash, ...parts.filter(Boolean)].join('/'));
  };
  const openItem = useCallback((item: Buchung) => setHash([item.id]), [pageHash]);
  const close = useCallback(() => setHash([]), [pageHash]);
  const open = openId && state === 'data' ? items.find((item) => item.id === openId) : undefined;

  return (
    <DemoListPage
      config={config}
      items={items}
      state={state}
      changeState={changeState}
      stateControl={stateControl}
      onOpenItem={openItem}
      openItemId={open?.id}
      onCloseItem={close}
      renderDetails={(onResult) =>
        open && (
          <BuchungDetails
            buchung={open}
            buchungen={items}
            regeln={regeln}
            status={config.status!.values[open.status]}
            selectedTabId={fromHash.tab}
            onTabChange={(tab) => setHash([open.id, tab === DETAIL_OVERVIEW_TAB_ID ? undefined : tab])}
            onClose={close}
            onResult={onResult}
            returnFocusTo={() => findItemLink(open.id)}
          />
        )
      }
    />
  );
}

/** The id of the newest transaction (PG-9). */
function newestId(items: Buchung[]): string | undefined {
  return [...items].sort((a, b) => b.date.localeCompare(a.date))[0]?.id;
}

export function DetailsPage({ subPath }: { subPath?: string }) {
  return <BuchungenPage subPath={subPath} pageHash={DETAILS_HASH} />;
}

export function RegelnPage({ stateControl = true }: { subPath?: string; stateControl?: boolean }) {
  const { items, store, state, changeState } = useDemoList<Regel>(demoRegeln);
  const config = useMemo(() => regelnConfig(store), [items]); // The actions read the current items.
  return (
    <DemoListPage config={config} items={items} state={state} changeState={changeState} stateControl={stateControl} />
  );
}
