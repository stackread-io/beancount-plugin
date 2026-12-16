// Details of one transaction of the book in DetailFlyout (PT-8), for the page "Buchungen".
// EUI pages (read December 2026, CR-15, IM-1): components/containers/flyout/ (DetailFlyout has
// the push flyout with `aria-labelledby`, the header, the body and the focus),
// components/tables/basic/ (the table of the postings: `tableCaption`,
// `align: 'right'` for amounts), components/display/health/ and components/display/badge/ (the
// status and the tags come from DetailFlyout and the list: a color with a text).
// Rules: spec #71 Q9 (the tab "Übersicht" only, no tab "Verlauf"), Q7 (no write action: no
// primary action), CR-6, F-1, F-8 and F-13 (all values through format.ts), F-6 (a posting in a
// different currency shows the ISO code after the number), F-12 (the short name of the account
// in the key facts, the full account in the table of the postings), PG-4 and PG-7 (amounts
// right-aligned with tabular numerals: the EUI utility classes eui-textNumber and eui-textNoWrap,
// getting-started/theming/utilities/typography/, IM-2), BU-5 (3 key facts with the status),
// glossary ("Empfänger", "Kategorie", "Notiz").
import { EuiBasicTable, type EuiBasicTableColumn } from '@elastic/eui';
import { DetailFlyout, type DetailFlyoutProps } from '../detail/DetailFlyout';
import { formatCount, formatCurrencyAmount, formatDate } from '../format';
import type { StatusValue } from '../list/types';
import type { BuchungRow, PostingRow } from './buchungen';

const NONE = 'Keine';
/** The field "Empfänger" of a transaction without a payee. */
const NO_PAYEE_FIELD = 'Keiner';

/** The text of an amount that the book does not have in the operating currency. */
export function noAmountText(currency: string): string {
  return currency ? `Kein Betrag in ${currency}` : 'Kein Betrag';
}

function Amount({ value, currency }: { value: number; currency: string }) {
  return <span className="eui-textNumber eui-textNoWrap">{formatCurrencyAmount(value, currency)}</span>;
}

function PostingsTable({ postings }: { postings: PostingRow[] }) {
  const columns: Array<EuiBasicTableColumn<PostingRow>> = [
    { field: 'account', name: 'Konto' },
    {
      field: 'amount',
      name: 'Betrag',
      align: 'right',
      width: '10em',
      render: (value: number | null, posting: PostingRow) =>
        value === null ? '' : <Amount value={value} currency={posting.currency} />,
    },
  ];
  return <EuiBasicTable tableCaption="Konten der Buchung" items={postings} columns={columns} compressed />; // ui-standard-ignore: TB-13 sub-table: the postings of one transaction in the detail flyout
}

export interface BuchungDetailsProps {
  buchung: BuchungRow;
  /** The status of the transaction, from the list configuration "Buchungen". */
  status: StatusValue;
  onClose: DetailFlyoutProps['onClose'];
  returnFocusTo: DetailFlyoutProps['returnFocusTo'];
}

export function BuchungDetails({ buchung, status, onClose, returnFocusTo }: BuchungDetailsProps) {
  const count = buchung.postings.length;
  return (
    <DetailFlyout
      itemId={buchung.id}
      title={buchung.payee}
      subtitle={formatDate(buchung.date)}
      overview={{
        status: { label: status.label, severity: status.severity },
        keyFacts: [
          {
            title: 'Betrag',
            description:
              buchung.amount === null ? (
                noAmountText(buchung.currency)
              ) : (
                <Amount value={buchung.amount} currency={buchung.currency} />
              ),
          },
          { title: 'Kategorie', description: buchung.category },
        ],
        fields: {
          title: 'Felder',
          items: [
            { title: 'Datum', description: formatDate(buchung.date) },
            { title: 'Empfänger', description: buchung.payeeName || NO_PAYEE_FIELD },
            { title: 'Notiz', description: buchung.memo || NONE },
            { title: 'Schlagwörter', description: buchung.tags.length > 0 ? buchung.tags.join(', ') : NONE },
          ],
        },
        related: {
          title: 'Konten',
          sections: [
            {
              id: `${buchung.id}-konten`,
              title: count === 1 ? '1 Konto dieser Buchung' : `${formatCount(count)} Konten dieser Buchung`,
              // PT-8: the first related section is open when it has entries.
              initialIsOpen: count > 0,
              content: <PostingsTable postings={buchung.postings} />,
            },
          ],
        },
      }}
      onClose={onClose}
      returnFocusTo={returnFocusTo}
    />
  );
}
