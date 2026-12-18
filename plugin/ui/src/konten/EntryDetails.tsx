// Details of one entry of the book in DetailFlyout (PT-8): the fields of the entry and, for a
// transaction, its postings.
// EUI pages (read December 2026, CR-15, IM-1): see DetailFlyout.tsx (components/containers/flyout/,
// components/display/description-list/); components/tables/basic/ (EuiBasicTable with items,
// columns and tableCaption; `compressed`; `rowHeader` names the identifying cell of a row),
// components/tables/layout-guidelines/ (right-align numbers; do not wrap or cut an amount).
// Rules: glossary and V-11 ("Empfänger", "Notiz" for the text of a transaction, "Kontonotiz" for
// a `note`), CR-6, F-1, F-8 and F-13 (each value through format.ts), F-6 (a posting keeps its
// currency), F-12 (short name of an account), PG-4 and PG-7 (amounts right-aligned with tabular
// numerals), PG-11 (status with a text), BU-5 (4 key facts at maximum), spec #133 F4 (the UI only
// reads: no action in the footer).
import { EuiBasicTable, type EuiBasicTableColumn } from '@elastic/eui';
import { DetailFlyout, type DetailFact, type DetailFlyoutProps } from '../detail/DetailFlyout';
import { formatAmount, formatCount, formatDate, formatUnits } from '../format';
import { shortName } from '../report/entries';
import type { Category, Posting } from '../report/types';
import { ENTRY_STATUS, currencyOf, type EntryRow } from './entryList';

/** One posting of a transaction in the table of the details. */
export interface PostingRow {
  id: string;
  account: string;
  /** The formatted amount with its currency, or "" for a posting without an amount. */
  amount: string;
}

/**
 * The amount of a posting as the end user reads it. The book writes an income as a negative
 * amount on its category. The details show it as a positive amount: money that comes in. Each
 * other posting keeps the sign of the book: an account that loses money is negative.
 */
export function postingAmount(posting: Posting): string {
  if (posting.amount === undefined) return '';
  const value = /^Income(:|$)/.test(posting.account) ? -posting.amount : posting.amount;
  return formatUnits(value, currencyOf(posting));
}

export function postingRows(postings: Posting[], categories: readonly Category[] = []): PostingRow[] {
  return postings.map((posting, index) => ({
    id: `${index}`,
    account: shortName(posting.account, categories),
    amount: postingAmount(posting),
  }));
}

function PostingTable({ rows }: { rows: PostingRow[] }) {
  const columns: Array<EuiBasicTableColumn<PostingRow>> = [
    { field: 'account', name: 'Konto' },
    {
      field: 'amount',
      name: 'Betrag',
      align: 'right',
      width: '10em',
      render: (value: string) => <span className="eui-textNumber eui-textNoWrap">{value}</span>,
    },
  ];
  return (
    <EuiBasicTable /* ui-standard-ignore: TB-13 sub-table: the postings of one transaction in the detail flyout */
      tableCaption="Konten der Buchung"
      items={rows}
      itemId="id"
      columns={columns}
      rowHeader="account"
      compressed
      responsiveBreakpoint={false}
    />
  );
}

export interface EntryDetailsProps {
  row: EntryRow;
  /** The categories of the book, for the short names of the accounts (F-12). */
  categories?: readonly Category[];
  onClose: DetailFlyoutProps['onClose'];
  returnFocusTo?: DetailFlyoutProps['returnFocusTo'];
}

export function EntryDetails({ row, categories = [], onClose, returnFocusTo }: EntryDetailsProps) {
  const { entry } = row;
  const isTransaction = entry.type === 'transaction';
  const [first] = entry.postings;
  const amount = row.amount === null ? null : <span className="eui-textNumber eui-textNoWrap">{formatAmount(row.amount)}</span>;

  const fields: DetailFact[] = [
    { title: 'Datum', description: formatDate(entry.date) },
    { title: 'Art', description: row.type },
  ];
  if (isTransaction) {
    fields.push(
      { title: 'Empfänger', description: entry.payee || 'Keiner' },
      { title: 'Notiz', description: entry.text || 'Keine' },
    );
    if (amount) fields.push({ title: 'Betrag', description: amount });
  } else {
    fields.push({ title: 'Konto', description: row.account });
    if (entry.type === 'balance' && first?.amount !== undefined) {
      fields.push({
        title: 'Saldo',
        description: <span className="eui-textNumber eui-textNoWrap">{formatUnits(first.amount, currencyOf(first))}</span>,
      });
    }
    if (entry.type === 'note') fields.push({ title: 'Kontonotiz', description: entry.text || 'Keine' });
    if (entry.type === 'document') fields.push({ title: 'Dokument', description: entry.text || 'Keines' });
  }

  const postings = postingRows(entry.postings, categories);
  return (
    <DetailFlyout
      itemId={row.id}
      title={row.description}
      subtitle={formatDate(entry.date)}
      overview={{
        status: row.status === '' ? undefined : ENTRY_STATUS[row.status],
        keyFacts: [
          { title: 'Art', description: row.type },
          ...(amount ? [{ title: 'Betrag', description: amount }] : []),
          { title: 'Konto', description: row.account },
        ],
        fields: { title: 'Felder', items: fields },
        related: isTransaction
          ? {
              title: 'Konten',
              sections: [
                {
                  id: `${row.id}-konten`,
                  title: `${formatCount(postings.length)} ${postings.length === 1 ? 'Konto' : 'Konten'} der Buchung`,
                  initialIsOpen: true,
                  content: <PostingTable rows={postings} />,
                },
              ],
            }
          : undefined,
      }}
      onClose={onClose}
      returnFocusTo={returnFocusTo}
    />
  );
}
