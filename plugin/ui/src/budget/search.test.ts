import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../demo/haushalt';
import { parseQuery } from '../list/querySyntax';
import { periodRows } from './model';
import {
  CATEGORY_FIELDS,
  categoryItems,
  matchingAccounts,
  parseViewState,
  periodViewQuery,
  pressedStatuses,
  selectedGroups,
  setGroups,
  toggleCounts,
  toggleLabel,
  toggleStatus,
  viewQuery,
  withoutStatus,
} from './search';

const items = categoryItems(periodRows([demoHousehold()], { from: '2026-01', to: '2026-12' }));
const find = (text: string) => {
  const parsed = parseQuery(text, CATEGORY_FIELDS);
  if (!parsed.ok) throw new Error(parsed.message);
  return [...matchingAccounts(parsed.query, items)].map((account) => items.find((item) => item.account === account)!.label);
};

describe('the fields of the search (H-28)', () => {
  it('has one field for each column, with the name of the column', () => {
    expect(CATEGORY_FIELDS.map((field) => field.name)).toEqual([
      'kategorie',
      'gruppe',
      'budget',
      'ausgegeben',
      'eingenommen',
      'übrig',
      'unterschiedzumbudget',
      'status',
    ]);
  });

  it('finds the categories by each field, also without umlauts (P-6)', () => {
    expect(find('miete')).toEqual(['Miete']);
    expect(find('gruppe:"sparen und kredit"')).toEqual(['Sparen', 'Kreditrate']);
    expect(find('ausgegeben>5000')).toEqual(['Miete', 'Lebensmittel']);
    expect(find('eingenommen>20000')).toEqual(['Gehalt Vollzeit']);
    expect(find('uebrig<0')).toEqual(['Energie', 'Urlaub', 'Freizeit']);
    expect(find('unterschiedzumbudget<0')).toEqual(['Gehalt Vollzeit']);
    expect(find('status:"über budget"')).toEqual(['Energie', 'Urlaub', 'Freizeit']);
  });

  it('gives an income category no status', () => {
    expect(find('-status:budget')).toEqual(['Gehalt Vollzeit', 'Gehalt Teilzeit', 'Sonderzahlungen', 'Familienbeihilfe']);
  });
});

describe('the toggles (V16, V29, V30, T3, T6)', () => {
  it('has a label with the count in brackets, and no "(0)"', () => {
    expect(toggleLabel('over', 5)).toBe('Über Budget (5)');
    expect(toggleLabel('over', 0)).toBe('Über Budget');
    expect(toggleLabel('none', 1234)).toBe('Ohne Budget (1.234)');
  });

  it('writes and removes one clause, and the two toggles combine', () => {
    expect(toggleStatus('', 'over')).toBe('status:"über budget"');
    expect(toggleStatus('miete', 'none')).toBe('miete status:"ohne budget"');
    expect(toggleStatus('status:"über budget"', 'none')).toBe('status:("über budget" ODER "ohne budget")');
    expect(toggleStatus('status:("über budget" ODER "ohne budget")', 'over')).toBe('status:"ohne budget"');
    expect(toggleStatus('status:"über budget" gruppe:variabel', 'over')).toBe('gruppe:variabel');
  });

  it('presses a toggle only for a clause that selects its value alone', () => {
    expect(pressedStatuses('status:"über budget"')).toEqual(['over']);
    expect(pressedStatuses('status:über')).toEqual(['over']);
    expect(pressedStatuses('status:("über budget" ODER ohne)')).toEqual(['over', 'none']);
    expect(pressedStatuses('status:budget')).toEqual([]);
    expect(pressedStatuses('status:"im budget"')).toEqual([]);
    // A clause with a minus or in parentheses is not a filter of a toggle (FL-9).
    expect(pressedStatuses('-status:über')).toEqual([]);
  });

  it('counts on the search without the status clause', () => {
    expect(withoutStatus('miete status:ohne')).toBe('miete');
    const counts = (text: string) => {
      const parsed = parseQuery(withoutStatus(text), CATEGORY_FIELDS);
      return toggleCounts(parsed.ok ? parsed.query : null, items);
    };
    expect(counts('')).toEqual({ in: 11, over: 3, none: 0 });
    expect(counts('miete status:ohne').over).toBe(find('miete status:"über budget"').length);
    expect(counts('gruppe:variabel status:ohne').over).toBe(2);
  });
});

describe('the menu "Gruppe" (V30)', () => {
  const groups = ['Einnahmen', 'Fixkosten', 'Variabel', 'Sparen und Kredit'];

  it('marks the groups of a typed clause', () => {
    expect(selectedGroups('gruppe:variabel', groups)).toEqual(['Variabel']);
    expect(selectedGroups('gruppe:(fixkosten ODER sparen)', groups)).toEqual(['Fixkosten', 'Sparen und Kredit']);
    expect(selectedGroups('miete', groups)).toEqual([]);
  });

  it('writes one clause with the groups', () => {
    expect(setGroups('', ['Fixkosten', 'Variabel'], groups)).toBe('gruppe:(fixkosten ODER variabel)');
    expect(setGroups('miete gruppe:fixkosten', ['Sparen und Kredit'], groups)).toBe('miete gruppe:"sparen und kredit"');
    expect(setGroups('miete gruppe:fixkosten', [], groups)).toBe('miete');
  });
});

describe('the hash (PG-3)', () => {
  it('reads the search and the collapsed groups', () => {
    const state = parseViewState('?von=2026-01&bis=2026-12&q=gruppe%3Avariabel&zu=Einnahmen,Variabel');
    expect(state.query).toBe('gruppe:variabel');
    expect([...state.collapsed]).toEqual(['Einnahmen', 'Variabel']);
    // A name that is no group is left out.
    expect([...parseViewState('?zu=Variabel,Andere').collapsed]).toEqual(['Variabel']);
    expect(parseViewState(undefined)).toEqual({ query: '', collapsed: new Set() });
  });

  it('writes the search and the collapsed groups, and keeps the period', () => {
    const collapsed = new Set(['Variabel', 'Einnahmen']);
    expect(viewQuery({ query: 'miete', collapsed }, '?von=2026-01&bis=2026-06')).toBe(
      '?von=2026-01&bis=2026-06&q=miete&zu=Einnahmen,Variabel',
    );
    expect(viewQuery({ query: ' ', collapsed: new Set() }, '?q=alt&zu=Fixkosten')).toBe('');
    expect(viewQuery({ query: '', collapsed: new Set(['Sparen und Kredit']) })).toBe('?zu=Sparen+und+Kredit');
  });

  it('writes a new period with the search and the collapsed groups', () => {
    expect(periodViewQuery({ from: '2026-03', to: '2026-03' }, { query: 'miete', collapsed: new Set(['Fixkosten', 'Einnahmen']) })).toBe(
      '?q=miete&zu=Einnahmen,Fixkosten&von=2026-03&bis=2026-03',
    );
  });
});
