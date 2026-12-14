// The label of an account in a list (F-12). No EUI component.
// Rules: F-12 (the short name of an account, not the full Beancount path; the full path in a
// tooltip), V-11 (two different accounts do not get the same label).
// The lists "Regeln" and "Buchungen" use this helper (spec #71, review R7).

const SEPARATOR = ':';

function lastParts(account: string, count: number): string {
  return account.split(SEPARATOR).slice(-count).join(SEPARATOR);
}

/**
 * The label of each account of one list: the last part of the account ("Miete" for
 * "Expenses:Wohnen:Miete"). When two accounts of the list have the same last part, each of them
 * gets its last two parts ("Wohnen:Miete", "Büro:Miete"). When these are also the same, each gets
 * one more part, up to the full account. Show the full account in a tooltip (F-12).
 */
export function accountLabels(accounts: Iterable<string>): Map<string, string> {
  const labels = new Map<string, string>();
  let open = [...new Set(accounts)];
  for (let count = 1; open.length > 0; count++) {
    const byLabel = new Map<string, string[]>();
    for (const account of open) {
      const label = lastParts(account, count);
      byLabel.set(label, [...(byLabel.get(label) ?? []), account]);
    }
    open = [];
    for (const [label, group] of byLabel) {
      // A label is final when one account has it, or when it is already the full account.
      const isFull = group.every((account) => account.split(SEPARATOR).length <= count);
      if (group.length === 1 || isFull) group.forEach((account) => labels.set(account, label));
      else open.push(...group);
    }
  }
  return labels;
}
