// The list "Regeln" of the app "Haushaltsbuch": the rows from the rules of the book and the list
// configuration (PT-10). No EUI component: a typed configuration for ListPage.
// Rules: spec #71 Q8 (the columns "Muster", "Art", "Kategorie" and "Status"; the list shows only
// what the book has), Q7 (the page only reads: no header action, no row action), F-12 (the short
// name of the account, the full account in a tooltip), PG-11, HS-3 and HS-9 (the status "Fehler"
// of a rule that the book skips is a badge with a text and a tooltip that tells the cause and
// where to repair), spec #136 R4 and Q4 (the first column "Reihenfolge" is the place of the rule in
// the order in which the book applies the rules; a skipped rule has no place and stands at the
// end), PG-9 (the list opens in this order), H-4 to H-6 (the help text of the column), V-11 and the
// glossary (kinds of a rule: "IBAN", "Empfänger", "Notiz"), ST-1
// to ST-3 (the empty state has no button: the action is in the chat; its body does not repeat
// the description of the page), E-8 (the tooltip tells exactly what is wrong), L-15.
import { accountLabels } from '../account';
import type { RuleList, SkippedRule } from '../data/DataSource';
import type { ListConfig } from '../list/types';

/** One row of the list: a rule that the book uses, or a rule that the book skips. */
export interface RuleRow {
  /** The place of the rule in the book: file and line. */
  id: string;
  /**
   * The place of the rule in the order of `list_rules`, 1 first: the order in which the book
   * applies the rules. Null for a rule that the book skips: it has no place.
   */
  order: number | null;
  /** The pattern as the book has it. */
  pattern: string;
  /** The kind of the rule as a text: "IBAN", "Empfänger" or "Notiz". */
  kind: string;
  /** The label of the account (F-12). */
  category: string;
  /** The full account, for the tooltip of the category. Empty when the rule has no account. */
  account: string;
  status: 'aktiv' | 'fehler';
  /** Why the book skips the rule. Only with the status "fehler". */
  reason?: SkippedRule['reason'];
}

/** The texts of the kinds of a rule (glossary). A kind that the book does not know shows as it is. */
export const KIND_LABELS: Record<string, string> = { iban: 'IBAN', payee: 'Empfänger', text: 'Notiz' };

/**
 * The help text of the column "Reihenfolge" (H-4 to H-6). It tells what `rules.py` does: the most
 * specific kind wins (text before iban before payee), and in one kind the newer rule wins.
 */
export const ORDER_HELP =
  'Reihenfolge, in der das Haushaltsbuch die Regeln prüft. Die erste Regel, die passt, gilt. ' +
  'Notiz kommt vor IBAN, IBAN vor Empfänger. In einer Art gilt die neuere Regel.';

const REPAIR = 'Ändere die Regel im Chat.';

/** The tooltip of the status "Fehler" for each reason code: the cause and where to repair (HS-3). */
export const REASON_TOOLTIPS: Record<SkippedRule['reason'], string> = {
  account_not_open: `Die Kategorie gibt es im Buch nicht. ${REPAIR}`,
  bad_account: `Das Buch kann die Kategorie der Regel nicht lesen. ${REPAIR}`,
  bad_pattern: `Das Buch kann das Muster der Regel nicht lesen. ${REPAIR}`,
  bad_iban: `Die IBAN der Regel hat einen Fehler. ${REPAIR}`,
  unknown_kind: `Das Buch kennt die Art der Regel nicht. ${REPAIR}`,
  other: `Das Buch kann die Regel nicht lesen. ${REPAIR}`,
};

/**
 * The rows of the list: each rule that the book uses, with its place in the order of `list_rules`,
 * then each rule that the book skips, without a place.
 */
export function ruleRows(list: RuleList): RuleRow[] {
  const all = [...list.rules, ...list.skipped];
  const labels = accountLabels(all.map((rule) => rule.account).filter((account) => account !== ''));
  const row = (rule: { where: string; kind: string; pattern: string; account: string }) => ({
    id: rule.where,
    pattern: rule.pattern,
    kind: KIND_LABELS[rule.kind] ?? rule.kind,
    category: labels.get(rule.account) ?? '',
    account: rule.account,
  });
  return [
    ...list.rules.map((rule, index): RuleRow => ({ ...row(rule), order: index + 1, status: 'aktiv' })),
    ...list.skipped.map(
      (rule): RuleRow => ({ ...row(rule), order: null, status: 'fehler', reason: rule.reason }),
    ),
  ];
}

export const regelnConfig: ListConfig<RuleRow> = {
  title: 'Regeln',
  description: 'Regeln ordnen neue Buchungen einer Kategorie zu.',
  itemId: 'id',
  texts: {
    singular: 'Regel',
    plural: 'Regeln',
    searchPlaceholder: 'Regeln durchsuchen',
    firstUse: {
      title: 'Noch keine Regeln',
      body: 'Lege eine Regel im Chat an, zum Beispiel: „Buche Supermarkt immer auf Lebensmittel.“',
    },
    noResults: { title: 'Keine Regeln gefunden', body: 'Keine Regel passt zur Suche oder zum Filter.' },
  },
  columns: [
    { field: 'order', name: 'Reihenfolge', type: 'number', help: ORDER_HELP },
    { field: 'pattern', name: 'Muster', type: 'text', widthEm: 16 },
    { field: 'kind', name: 'Art', type: 'text', widthEm: 8 },
    {
      field: 'category',
      name: 'Kategorie',
      type: 'text',
      widthEm: 12,
      tooltip: (rule) => rule.account || undefined,
    },
    { field: 'status', name: 'Status', type: 'status' },
  ],
  searchFields: ['pattern', 'category'],
  filters: [
    { field: 'kind', label: 'Art' },
    { field: 'status', label: 'Status' },
  ],
  status: {
    field: 'status',
    display: 'badge',
    values: {
      aktiv: { label: 'Aktiv', severity: 'good' },
      fehler: { label: 'Fehler', severity: 'warning' },
    },
    tooltip: (rule) => (rule.reason ? REASON_TOOLTIPS[rule.reason] : undefined),
  },
  defaultSort: { field: 'order', direction: 'asc' },
};
