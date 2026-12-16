// Catalog page "Baumtabelle": TreeTable (PT-17) with the demo accounts of src/demo/kontenbaum.tsx.
// The hash keeps the selected row: "#baumtabelle/girokonto" (PG-3).
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/,
// components/layout/page-header/, components/containers/panel/; see src/tree/TreeTable.tsx for
// the tree and src/tree/accountToken.tsx for the tokens.
// Rules: PG-1 (title and a description of one sentence), B-6 (the tree in its own panel), F-11
// (a text line tells which amount a row shows), L-3 (sentence case). No real book data (AGENTS.md).
import { useMemo } from 'react';
import { EuiPageTemplate, EuiPanel } from '@elastic/eui';
import { countDemoAccounts, demoAccountRows } from '../demo/kontenbaum';
import { formatCount } from '../format';
import { TreeTable, type TreeTableTexts } from '../tree/TreeTable';

export const TREE_TABLE_HASH = '#baumtabelle';

const TEXTS: Omit<TreeTableTexts, 'count'> = {
  label: 'Kontenplan',
  nameColumn: 'Konto',
  amountColumn: 'Saldo',
  collapse: (name) => `${name} zuklappen`,
  expand: (name) => `${name} aufklappen`,
  explanation: 'Ein Konto zeigt den Saldo des letzten gebuchten Tages. Eine Kategorie zeigt die Summe des Jahres 2026.',
  empty: { title: 'Noch keine Konten', body: 'Lege im Chat ein Konto an.' },
};

export function TreeTablePage({ subPath }: { subPath?: string }) {
  const rows = useMemo(() => demoAccountRows(), []);
  const texts = useMemo(() => ({ ...TEXTS, count: `${formatCount(countDemoAccounts())} Konten und Kategorien` }), []);
  return (
    <>
      <EuiPageTemplate.Header
        pageTitle="Baumtabelle"
        description="Konten und Kategorien als Baum mit einem Betrag je Zeile, mit Testdaten eines Haushalts."
      />
      <EuiPageTemplate.Section>
        <EuiPanel hasBorder>
          <TreeTable rows={rows} texts={texts} selectedId={subPath} rowHref={(row) => `${TREE_TABLE_HASH}/${row.id}`} />
        </EuiPanel>
      </EuiPageTemplate.Section>
    </>
  );
}
