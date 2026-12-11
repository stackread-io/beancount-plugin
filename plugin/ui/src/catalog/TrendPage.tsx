// Catalog page "Verlauf nach Gruppe": GroupedTrendTable (PT-7) with the demo "Ausgaben nach
// Empfänger" for the last 12 months.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/,
// components/layout/page-header/; see GroupedTrendTable.tsx for the table and the sparkline.
// Rules: PG-1 (title and a description of one sentence), D-7 (the period of the values), ST-1
// and ST-4 (the states "Ohne Daten" and "Wird geladen" of the catalog control).
import { useState } from 'react';
import { EuiPageTemplate } from '@elastic/eui';
import { formatCount } from '../format';
import { useResultToast } from '../list/useResultToast';
import { GroupedTrendTable, type TrendGroup } from '../trend/GroupedTrendTable';
import { EMPFAENGER_DESCRIPTION, demoEmpfaenger, empfaengerConfig } from '../demo/empfaenger';
import { DemoStateControl, type DemoState } from './ListDemoPage';

export const TREND_HASH = '#trend';

export function TrendPage({ initialState = 'data' }: { initialState?: DemoState; subPath?: string }) {
  const [state, setState] = useState<DemoState>(initialState);
  const [groups, setGroups] = useState<TrendGroup[]>(() => (initialState === 'data' ? demoEmpfaenger() : []));
  const [showResult, toastList] = useResultToast();
  const changeState = (next: DemoState) => {
    setState(next);
    setGroups(next === 'data' ? demoEmpfaenger() : []);
  };
  // The demo import loads the demo data again.
  const config = empfaengerConfig({
    label: 'Kontoauszug importieren',
    onClick: () => {
      changeState('data');
      showResult({ message: `${formatCount(demoEmpfaenger().length)} Empfänger importiert` });
    },
  });
  return (
    <>
      <EuiPageTemplate.Header pageTitle={config.title} description={EMPFAENGER_DESCRIPTION} />
      <EuiPageTemplate.Section>
        <GroupedTrendTable config={config} groups={groups} isLoading={state === 'loading'} />
      </EuiPageTemplate.Section>
      <DemoStateControl state={state} onChange={changeState} />
      {toastList}
    </>
  );
}
