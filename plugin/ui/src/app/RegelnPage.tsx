// The page "Regeln" of the app "Haushaltsbuch": the rules of the book in a list (PT-10).
// The page reads the book only through the data layer (ADR 0010, layer L6): no fetch and no tool
// name here. It makes its rows from the data of the book (src/app/regeln.ts).
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab (the loading state, the error state and the content keep the same page header),
// components/display/skeleton/ (ListTable shows one skeleton for the list).
// Rules: ST-4 (a skeleton for the first load), HS-10 and ST-7 (after a change of the book the
// list shows the new rules without a skeleton and without a toast, and keeps its search and its
// sort), E-15 (the error state keeps the page header), spec #71 Q7 (no write action).
import { useMemo } from 'react';
import { EuiPageTemplate } from '@elastic/eui';
import { useBookData } from '../data/BookData';
import type { DataSource } from '../data/DataSource';
import { ListPage } from '../list/ListPage';
import { hasNoData, PageState } from './PageState';
import { regelnConfig, ruleRows } from './regeln';

const loadRules = (source: DataSource) => source.rules();

export function RegelnPage() {
  const rules = useBookData('rules', loadRules);
  const rows = useMemo(() => (rules.status === 'ready' ? ruleRows(rules.data) : []), [rules]);

  if (hasNoData(rules)) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={regelnConfig.title} description={regelnConfig.description} />
        <PageState state={rules} />
      </>
    );
  }
  return <ListPage config={regelnConfig} items={rows} isLoading={rules.status === 'loading'} />;
}
