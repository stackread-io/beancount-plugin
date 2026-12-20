// Tab "Unterschiede" of the page "Bericht": the list "Unterschiede zum Budget" in ListTable
// (PT-10) and the details of one difference in DetailFlyout (PT-8).
// EUI pages (read December 2026, CR-15, IM-1): components/tables/basic/ (the related transactions:
// EuiBasicTable with tableCaption, compressed, responsiveBreakpoint={false} for PG-24), components/containers/flyout/,
// components/display/badge/, components/display/tooltip/ and components/navigation/link/ through
// ListTable.tsx, columns.tsx and DetailFlyout.tsx (see the comments at the top of these files),
// components/display/text/, getting-started/theming/utilities/typography/ (eui-textNumber and
// eui-textNoWrap for dates and amounts, IM-2).
// Rules: CR-9, TB-2 and TB-7 (count line and 25 rows through ListTable), PG-4 and PG-7 (amounts
// right-aligned with digits of equal width), PG-9 (the transactions by date, the newest first; the
// differences by size, the largest first), PG-10 and BU-7 (1 row action), CR-2 and A-4 ("Details
// ansehen", "Verlauf ansehen"), PG-11, CR-13 and HS-7 to HS-9 (status as a badge or a dot with a
// text, colors of the theme), HS-3 (the warning status tells where the user writes the note), BU-4
// (no primary action: the budget and the notes change only in the chat), BU-5 (4 key facts), PG-3
// (the open row in the hash), PG-12 (Escape closes the details, the focus goes back to the row
// link), ST-1 and ST-2 (empty state without a button), F-1, F-4, F-5, F-8, F-10 and F-13 (each
// value through format.ts), V-11 and the glossary (Budget, Ausgegeben, Kategorie, Empfänger, Notiz).
import { useMemo } from 'react';
import { EuiBasicTable, EuiText, type EuiBasicTableColumn } from '@elastic/eui';
import { DetailFlyout } from '../detail/DetailFlyout';
import { formatAmount, formatDate, formatMonth, formatSignedAmount, formatWholeAmount } from '../format';
import { protoVariant, TERMS, TERMS_LINK, tooltipOf } from '../help/terms';
import { findItemLink } from '../list/columns';
import { ListTable } from '../list/ListTable';
import type { ListConfig } from '../list/types';
import { lastCompleteMonth, monthTransactions, NOTE_MISSING, type Difference } from './differences';
import { detailTitle, differenceSentence, noteSentence, NOTE_MISSING_STATUS, statusOf } from './differenceText';
import type { Book, Transaction } from './types';

/** The text of the empty state: the months that the list covers. */
function emptyBody(book: Book): string {
  const month = lastCompleteMonth(book);
  if (month === null) return `Noch kein Monat von ${book.year} ist abgeschlossen.`;
  const monthKey = `${book.year}-${String(month).padStart(2, '0')}`;
  return `Bis ${formatMonth(monthKey)} bleibt jede Kategorie im Budget.`;
}

/** The configuration of the list "Unterschiede zum Budget". */
export function differencesConfig(book: Book, onOpen: (item: Difference) => void): ListConfig<Difference> {
  const tips = protoVariant() === 'B';
  return {
    title: 'Unterschiede zum Budget',
    itemId: 'id',
    texts: {
      singular: 'Unterschied',
      plural: 'Unterschiede',
      // The count line needs the dative: "1–12 von 12 Unterschieden" (TB-2).
      pluralDative: 'Unterschieden',
      searchPlaceholder: 'Unterschiede durchsuchen',
      firstUse: { title: 'Keine Unterschiede zum Budget', body: emptyBody(book) },
      noResults: { title: 'Keine Unterschiede gefunden', body: 'Kein Unterschied passt zur Suche.' },
    },
    columns: [
      { field: 'monthKey', name: 'Monat', type: 'month' },
      { field: 'label', name: 'Kategorie', type: 'text', widthEm: 12 },
      // PROTOTYPE of spec #450. Variant B: one tooltip for each term (H-4). Variant A: the legend.
      { field: 'budget', name: 'Budget', type: 'wholeAmount', ...(tips ? { help: tooltipOf(TERMS.budget) } : {}) },
      { field: 'spent', name: 'Ausgegeben', type: 'wholeAmount', ...(tips ? { help: tooltipOf(TERMS.spent) } : {}) },
      { field: 'difference', name: 'Unterschied', type: 'signedAmount', ...(tips ? { help: tooltipOf(TERMS.difference) } : {}) },
      // Not sortable: the value of a missing note is not a text of the user.
      { field: 'noteStatus', name: 'Notiz', type: 'status', widthEm: 18, sortable: false },
    ],
    ...(tips ? {} : { terms: { label: TERMS_LINK, items: [TERMS.budget, TERMS.spent, TERMS.difference] } }),
    searchFields: ['label', 'note'],
    // A note shows as its text. Only the missing note is a status (HS-3).
    status: { field: 'noteStatus', display: 'badge', values: { [NOTE_MISSING]: NOTE_MISSING_STATUS } },
    linkField: 'label',
    // The largest difference first, with or without a sign (PG-9).
    defaultSort: { field: 'size', direction: 'desc' },
    rowActions: [{ label: 'Details ansehen', icon: 'inspect', onClick: (item) => onOpen(item) }],
  };
}

function TransactionsTable({ items, caption }: { items: Transaction[]; caption: string }) {
  const columns: Array<EuiBasicTableColumn<Transaction>> = [
    {
      field: 'date',
      name: 'Datum',
      width: '7em',
      render: (value: string) => <span className="eui-textNumber eui-textNoWrap">{formatDate(value)}</span>,
    },
    { field: 'payee', name: 'Empfänger' },
    {
      field: 'amount',
      name: 'Betrag',
      align: 'right',
      width: '9em',
      render: (value: number) => <span className="eui-textNumber eui-textNoWrap">{formatAmount(value)}</span>,
    },
  ];
  return <EuiBasicTable tableCaption={caption} items={items} columns={columns} compressed responsiveBreakpoint={false} />; // ui-standard-ignore: TB-13 sub-table: the transactions of one difference in the detail flyout
}

export interface DifferenceDetailsProps {
  book: Book;
  difference: Difference;
  /** The hash of the event page of the difference: the target of "Verlauf ansehen". */
  historyHref: string;
  onClose: () => void;
}

/** The details of one difference in DetailFlyout (PT-8). */
export function DifferenceDetails({ book, difference, historyHref, onClose }: DifferenceDetailsProps) {
  const month = formatMonth(difference.monthKey);
  // PG-9: the newest transaction first.
  const transactions = useMemo(
    () => monthTransactions(book, difference.account, difference.month).reverse(),
    [book, difference],
  );
  const sectionTitle = `Buchungen im ${month}`;
  const amount = (text: string) => <span className="eui-textNumber eui-textNoWrap">{text}</span>;

  return (
    <DetailFlyout
      itemId={difference.id}
      title={detailTitle(difference)}
      headerActions={[{ label: 'Verlauf ansehen', href: historyHref }]}
      overview={{
        status: statusOf(difference),
        keyFacts: [
          { title: 'Budget', description: amount(formatWholeAmount(difference.budget)) },
          { title: 'Ausgegeben', description: amount(formatWholeAmount(difference.spent)) },
          { title: 'Unterschied', description: amount(formatSignedAmount(difference.difference)) },
        ],
        reason: { title: 'Unterschied zum Budget', parts: [`${differenceSentence(difference)} ${noteSentence(difference)}`] },
        related: {
          title: 'Zusammenhang',
          sections: [
            {
              id: `${difference.id}-buchungen`,
              title: sectionTitle,
              // PT-8: the first related section is open when it has entries.
              initialIsOpen: transactions.length > 0,
              content:
                transactions.length > 0 ? (
                  <TransactionsTable items={transactions} caption={sectionTitle} />
                ) : (
                  <EuiText size="s" color="subdued">
                    <p>{`Keine Buchung im ${month}.`}</p>
                  </EuiText>
                ),
            },
          ],
        },
      }}
      onClose={onClose}
      returnFocusTo={() => findItemLink(difference.id)}
    />
  );
}

export interface DifferencesTabProps {
  book: Book;
  /** The differences of the book, from `differences()`. */
  items: Difference[];
  /** The id of the difference whose details are open, from the hash (PG-3). */
  openId?: string;
  /** Called with the id of the difference to open, or without an id to close the details. */
  onOpen: (id?: string) => void;
  /** The hash of the event page of a difference. */
  historyHref: (id: string) => string;
  /**
   * The search text of the list (PG-3: the page keeps it in the hash). Give it together with
   * `onQueryChange`. Without it, ListTable keeps the search text itself.
   */
  query?: string;
  onQueryChange?: (query: string) => void;
}

export function DifferencesTab({ book, items, openId, onOpen, historyHref, query, onQueryChange }: DifferencesTabProps) {
  const config = useMemo(() => differencesConfig(book, (item) => onOpen(item.id)), [book, onOpen]);
  const open = items.find((item) => item.id === openId);
  return (
    <>
      {/* onCloseItem: the syntax reference of the search field closes the details first (H-11). */}
      <ListTable
        config={config}
        items={items}
        onOpenItem={(item) => onOpen(item.id)}
        openItemId={open?.id}
        onCloseItem={() => onOpen(undefined)}
        query={query}
        onQueryChange={onQueryChange}
      />
      {open && (
        <DifferenceDetails
          book={book}
          difference={open}
          historyHref={historyHref(open.id)}
          onClose={() => onOpen(undefined)}
        />
      )}
    </>
  );
}
