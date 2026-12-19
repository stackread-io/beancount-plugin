// Details of one demo transaction in DetailFlyout (PT-8) for the catalog page.
// EUI pages (read December 2026, CR-15, IM-1): see DetailFlyout.tsx;
// components/tabular-content/tables/basic-table/ (the related transactions),
// components/display/description-list/ (the tab "Verlauf"), components/navigation/link/,
// getting-started/theming/utilities/typography/ (eui-textNumber and eui-textNoWrap for dates and
// amounts, IM-2).
// Rules: CR-2 ("Buchung bearbeiten", "Regeln anzeigen"), glossary ("Kategorie" for the target
// group "Private", the same word as in the list), CR-6, F-1, F-8 and F-13 (all values
// through format.ts), F-12 (short name of the account), PG-4 and PG-7 (amounts right-aligned with
// tabular numerals), PG-9 (the newest first), PG-24 (no mobile card view). No real book data (AGENTS.md).
// Editing a transaction is out of scope (ticket #45): "Buchung bearbeiten" shows a toast only.
import { EuiBasicTable, EuiDescriptionList, EuiText, type EuiBasicTableColumn } from '@elastic/eui';
import { DetailFlyout, type DetailFlyoutProps, type ReasonPart } from '../detail/DetailFlyout';
import { formatAmount, formatCount, formatDate } from '../format';
import type { ActionResult, StatusValue } from '../list/types';
import type { Buchung } from '../demo/buchungen';
import type { Regel } from '../demo/regeln';

/** The count of related transactions in the section. */
const RELATED_LIMIT = 5;

/** The demo rule that set the account: its text is in the payee. */
export function ruleOf(buchung: Buchung, regeln: Regel[]): Regel | undefined {
  return regeln.find((regel) => buchung.payee.includes(regel.pattern) && regel.category === buchung.category);
}

function RelatedTable({ items }: { items: Buchung[] }) {
  const columns: Array<EuiBasicTableColumn<Buchung>> = [
    {
      field: 'date',
      name: 'Datum',
      width: '7em',
      render: (value: string) => <span className="eui-textNumber eui-textNoWrap">{formatDate(value)}</span>,
    },
    { field: 'category', name: 'Kategorie' },
    {
      field: 'amount',
      name: 'Betrag',
      align: 'right',
      width: '9em',
      render: (value: number) => <span className="eui-textNumber eui-textNoWrap">{formatAmount(value)}</span>,
    },
  ];
  return <EuiBasicTable tableCaption="Weitere Buchungen" items={items} columns={columns} compressed responsiveBreakpoint={false} />; // ui-standard-ignore: TB-13 sub-table: other transactions of the payee in the detail flyout
}

export interface BuchungDetailsProps {
  buchung: Buchung;
  /** All transactions, for the related transactions of the same payee. */
  buchungen: Buchung[];
  regeln: Regel[];
  /** The status of the transaction, from the list configuration "Buchungen". */
  status: StatusValue;
  selectedTabId?: DetailFlyoutProps['selectedTabId'];
  onTabChange?: DetailFlyoutProps['onTabChange'];
  onClose: DetailFlyoutProps['onClose'];
  onResult: (result: ActionResult | void) => void;
  returnFocusTo: DetailFlyoutProps['returnFocusTo'];
}

export function BuchungDetails({
  buchung,
  buchungen,
  regeln,
  status,
  selectedTabId,
  onTabChange,
  onClose,
  onResult,
  returnFocusTo,
}: BuchungDetailsProps) {
  const regel = ruleOf(buchung, regeln);
  const related = buchungen
    .filter((other) => other.payee === buchung.payee && other.id !== buchung.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const shown = related.slice(0, RELATED_LIMIT);

  const reason: ReasonPart[] = regel
    ? [
        'Kategorie ',
        { value: buchung.category },
        ' gesetzt durch Regel ',
        { value: regel.pattern },
        ': Der Empfänger ',
        { value: buchung.payee },
        ' enthält den Suchtext ',
        { value: regel.pattern },
        '.',
      ]
    : ['Kategorie ', { value: buchung.category }, ' von Hand gesetzt. Keine Regel passt zum Empfänger.'];

  const relatedTitle =
    related.length === 1
      ? `1 weitere Buchung bei ${buchung.payee}`
      : `${formatCount(related.length)} weitere Buchungen bei ${buchung.payee}`;

  return (
    <DetailFlyout
      itemId={buchung.id}
      title={buchung.payee}
      subtitle={formatDate(buchung.date)}
      headerActions={[{ label: 'Regeln anzeigen', href: '#regeln' }]}
      selectedTabId={selectedTabId}
      onTabChange={onTabChange}
      overview={{
        status,
        keyFacts: [
          { title: 'Betrag', description: <span className="eui-textNumber eui-textNoWrap">{formatAmount(buchung.amount)}</span> },
          { title: 'Kategorie', description: buchung.category },
          { title: 'Regel', description: regel ? regel.pattern : 'Keine' },
        ],
        reason: { title: 'Grund', parts: reason },
        fields: {
          title: 'Felder',
          items: [
            { title: 'Datum', description: formatDate(buchung.date) },
            { title: 'Empfänger', description: buchung.payee },
            { title: 'Kategorie', description: buchung.category },
            { title: 'Betrag', description: <span className="eui-textNumber eui-textNoWrap">{formatAmount(buchung.amount)}</span> },
            { title: 'Notiz', description: buchung.memo || 'Keine' },
            { title: 'Schlagwörter', description: buchung.tags.length > 0 ? buchung.tags.join(', ') : 'Keine' },
          ],
        },
        related: {
          title: 'Zusammenhang',
          sections: [
            {
              id: `${buchung.id}-weitere`,
              title: relatedTitle,
              // PT-8: the first related section is open when it has entries.
              initialIsOpen: shown.length > 0,
              content:
                shown.length > 0 ? (
                  <RelatedTable items={shown} />
                ) : (
                  <EuiText size="s" color="subdued">
                    <p>Keine weitere Buchung bei diesem Empfänger.</p>
                  </EuiText>
                ),
            },
            ...(regel
              ? [
                  {
                    id: `${buchung.id}-regel`,
                    title: `Regel ${regel.pattern}`,
                    content: (
                      <EuiText size="s">
                        <p>
                          {`Die Regel setzt die Kategorie ${regel.category}, wenn der Empfänger „${regel.pattern}“ enthält. Sie hat ${formatCount(
                            regel.matches,
                          )} ${regel.matches === 1 ? 'Buchung' : 'Buchungen'} kategorisiert.`}
                        </p>
                      </EuiText>
                    ),
                  },
                ]
              : []),
          ],
        },
      }}
      tabs={[
        {
          id: 'verlauf',
          label: 'Verlauf',
          content: (
            <EuiDescriptionList
              type="column"
              compressed
              columnWidths={[1, 3]}
              listItems={[
                { title: formatDate(buchung.date), description: 'Aus dem Kontoauszug importiert' },
                {
                  title: formatDate(buchung.date),
                  description: regel ? `Kategorie ${buchung.category} durch Regel ${regel.pattern} gesetzt` : `Kategorie ${buchung.category} von Hand gesetzt`,
                },
                ...(buchung.status === 'gebucht'
                  ? [{ title: formatDate(buchung.date), description: 'Als gebucht markiert' }]
                  : []),
              ]}
            />
          ),
        },
      ]}
      primaryAction={{
        label: 'Buchung bearbeiten',
        onClick: () => ({ message: 'Das Formular zum Bearbeiten gibt es im Katalog noch nicht.' }),
      }}
      onResult={onResult}
      onClose={onClose}
      returnFocusTo={returnFocusTo}
    />
  );
}
