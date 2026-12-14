// Catalog page "Zeitraumtabelle": the two configurations of GroupedPeriodTable (PT-16) of the page
// "Budget > Übersicht", with the demo household: the income and the expense groups for one year.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/,
// components/layout/page-header/, components/containers/panel/; see
// src/budget/GroupedPeriodTable.tsx for the table.
// Rules: PG-1 (title and a description of one sentence), PG-13 (all rows, group rows with sums, a
// footer), L-3 (sentence case). No real book data (AGENTS.md).
import { useMemo, useState } from 'react';
import { EuiPageTemplate, EuiPanel, EuiSpacer } from '@elastic/eui';
import { GroupedPeriodTable } from '../budget/GroupedPeriodTable';
import { periodRows, runningYearPeriod } from '../budget/model';
import { overviewTables } from '../budget/overview';
import { demoHousehold } from '../demo/haushalt';

export const PERIOD_TABLE_HASH = '#zeitraumtabelle';

export function PeriodTablePage(_: { subPath?: string }) {
  const tables = useMemo(() => {
    const books = [demoHousehold()];
    const period = runningYearPeriod(books)!;
    return overviewTables(periodRows(books, period), period);
  }, []);
  // The two tables share the collapsed groups, as on a page.
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const toggleGroup = (id: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  return (
    <>
      <EuiPageTemplate.Header
        pageTitle="Zeitraumtabelle"
        description="Kategorien nach Gruppe mit den Beträgen eines Zeitraums, mit Gruppenzeilen zum Einklappen, mit Testdaten eines Haushalts."
      />
      <EuiPageTemplate.Section>
        <EuiPanel hasBorder>
          {tables.income && <GroupedPeriodTable config={tables.income} collapsed={collapsed} onToggleGroup={toggleGroup} />}
          <EuiSpacer size="l" />
          {tables.expenses && (
            <GroupedPeriodTable config={tables.expenses} collapsed={collapsed} onToggleGroup={toggleGroup} />
          )}
        </EuiPanel>
      </EuiPageTemplate.Section>
    </>
  );
}
