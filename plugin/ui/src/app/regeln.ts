// The list "Regeln" of the app "Haushaltsbuch": the rows from the rules of the book and the list
// configuration (PT-10). No EUI component: a typed configuration for ListPage.
// Rules: spec #71 Q8 (the columns "Muster", "Art", "Kategorie" and "Status"; the list shows only
// what the book has), Q7 (the page only reads: no header action, no row action), F-12 (the short
// name of the account, the full account in a tooltip), PG-11, HS-3 and HS-9 (the status "Fehler"
// of a rule that the book skips is a badge with a text and a tooltip that tells the cause and
// where to repair), V-11 and the glossary (kinds of a rule: "IBAN", "Empfänger", "Notiz"), ST-1
// to ST-3 (the empty state has no button: the action is in the chat; its body does not repeat
// the description of the page), E-8 (the tooltip tells exactly what is wrong), L-15.
import { accountLabels } from '../account';
import type { RuleList, SkippedRule } from '../data/DataSource';
import type { ListConfig } from '../list/types';

/** One row of the list: a rule that the book uses, or a rule that the book skips. */
export interface RuleRow {
  /** The place of the rule in the book: file and line. */
  id: string;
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

/** The rows of the list: each rule that the book uses, then each rule that the book skips. */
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
    ...list.rules.map((rule): RuleRow => ({ ...row(rule), status: 'aktiv' })),
    ...list.skipped.map((rule): RuleRow => ({ ...row(rule), status: 'fehler', reason: rule.reason })),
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
  defaultSort: { field: 'pattern', direction: 'asc' },
};
