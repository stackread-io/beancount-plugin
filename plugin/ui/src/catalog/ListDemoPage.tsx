// Catalog pages "Buchungen" and "Regeln": ListPage (PT-10) with demo data.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/,
// components/forms/selection/button-group/ (EuiButtonGroup with legend and idSelected).
// Under the list, the catalog has a control for the state of the demo data: with data, without
// data (empty state ST-1) and loading (skeleton ST-4). The real plugin has no such control.
import { useMemo, useState } from 'react';
import { EuiButtonGroup, EuiPageTemplate, EuiTitle, EuiSpacer } from '@elastic/eui';
import { formatCount } from '../format';
import { ListPage } from '../list/ListPage';
import type { ActionResult, ListConfig } from '../list/types';
import { buchungenConfig, demoBuchungen, type Buchung } from '../demo/buchungen';
import { regelnConfig, demoRegeln, type Regel } from '../demo/regeln';
import type { DemoStore } from '../demo/store';

export type DemoState = 'data' | 'empty' | 'loading';

const STATE_OPTIONS: Array<{ id: DemoState; label: string }> = [
  { id: 'data', label: 'Mit Demodaten' },
  { id: 'empty', label: 'Ohne Daten' },
  { id: 'loading', label: 'Wird geladen' },
];

export function DemoStateControl({ state, onChange }: { state: DemoState; onChange: (state: DemoState) => void }) {
  return (
    <EuiPageTemplate.Section color="subdued">
      <EuiTitle size="xxs">
        <h2>Zustand im Katalog</h2>
      </EuiTitle>
      <EuiSpacer size="s" />
      <EuiButtonGroup
        legend="Zustand im Katalog"
        options={STATE_OPTIONS}
        idSelected={state}
        onChange={(id) => onChange(id as DemoState)}
      />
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
}: {
  config: ListConfig<T>;
  items: T[];
  state: DemoState;
  changeState: (state: DemoState) => void;
}) {
  return (
    <>
      <ListPage config={config} items={state === 'loading' ? [] : items} isLoading={state === 'loading'} />
      <DemoStateControl state={state} onChange={changeState} />
    </>
  );
}

export function BuchungenPage() {
  const { items, store, state, changeState } = useDemoList<Buchung>(demoBuchungen);
  // The demo import loads the demo data again.
  const onImport = (): ActionResult => {
    const loaded = demoBuchungen();
    changeState('data');
    return { message: `${formatCount(loaded.length)} Buchungen importiert` };
  };
  const config = useMemo(() => buchungenConfig(store, onImport), [items]); // The actions read the current items.
  return <DemoListPage config={config} items={items} state={state} changeState={changeState} />;
}

export function RegelnPage() {
  const { items, store, state, changeState } = useDemoList<Regel>(demoRegeln);
  const config = useMemo(() => regelnConfig(store), [items]); // The actions read the current items.
  return <DemoListPage config={config} items={items} state={state} changeState={changeState} />;
}
