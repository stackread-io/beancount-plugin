import { describe, expect, it } from 'vitest';
import { NBSP } from '../format';
import type { AccountType } from '../tree/accountToken';
import { countDemoAccounts, demoAccountGroups, demoAccountRows, type DemoAccount } from './kontenbaum';

/** Each account with its depth (the groups have depth 1) and the type that it has from its parent. */
function flat(accounts: DemoAccount[], depth = 1, parentType?: AccountType): Array<{ account: DemoAccount; depth: number; type?: AccountType }> {
  return accounts.flatMap((account) => {
    const type = account.type ?? parentType;
    return [{ account, depth, type }, ...flat(account.children ?? [], depth + 1, type)];
  });
}

describe('demo accounts of the catalog page "Baumtabelle" (ticket #171)', () => {
  const all = flat(demoAccountGroups);

  it('has 2 groups, 3 levels or more, a closed account, an account in units and each of the 4 types', () => {
    expect(demoAccountGroups.map((group) => group.name)).toEqual(['Konten', 'Kategorien']);
    expect(Math.max(...all.map((item) => item.depth))).toBeGreaterThanOrEqual(3);
    expect(all.filter((item) => item.account.closed)).toHaveLength(1);
    expect(all.filter((item) => item.account.units)).toHaveLength(1);
    expect(new Set(all.map((item) => item.type).filter(Boolean))).toEqual(new Set(['asset', 'liability', 'income', 'expense']));
  });

  it('has unique ids, and no sum on the group "Kategorien" (spec #133, Q19)', () => {
    const ids = all.map((item) => item.account.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(demoAccountGroups[1].amount).toBeUndefined();
  });

  it('gives each parent with an amount the sum of the accounts below it', () => {
    for (const { account } of all) {
      if (!account.children || account.amount === undefined) continue;
      const sum = account.children.reduce((total, child) => total + (child.amount ?? 0), 0);
      expect(account.amount, account.name).toBeCloseTo(sum, 2);
    }
  });

  it('counts the accounts and categories without the two groups', () => {
    expect(countDemoAccounts()).toBe(all.length - 2);
    expect(countDemoAccounts()).toBe(15);
  });

  it('maps the accounts to the rows of TreeTable: a token, the badge "Geschlossen", the units', () => {
    const rows = demoAccountRows();
    const konten = rows[0];
    expect(konten.token).toBeUndefined();
    const bank = konten.children![0];
    expect(bank.token).toBeDefined();
    const closed = bank.children!.find((row) => row.id === 'altes-sparbuch')!;
    expect(closed.badge).toBe('Geschlossen');
    expect(closed.token).toBeDefined();
    const depot = konten.children!.find((row) => row.id === 'depot')!;
    expect(depot.amountNote).toBe(`12${NBSP}FONDS`);
    expect(depot.amount).toBe(1482.6);
  });
});
