import { describe, expect, it } from 'vitest';
import { legendEntries, yearMarks } from '../chart/TimeChart';
import type { PlanProposal } from '../data/DataSource';
import { demoHousehold } from '../demo/haushalt';
import { DEMO_NOT_REACHABLE_ID, DEMO_PROPOSAL_ID, demoBalances, demoDebts, demoDrafts, demoUsualMonth } from '../demo/plan';
import { MINUS, NBSP } from '../format';
import {
  accountRows,
  addMonths,
  amountOf,
  debtChart,
  debtRows,
  notReachable,
  overview,
  planGrid,
  planMonths,
  planYears,
  proposalFacts,
  savingAccounts,
} from './proposal';

const proposalOf = (id: string): PlanProposal => demoDrafts().find((draft) => draft.id === id)!.proposal!;
const plan = proposalOf(DEMO_PROPOSAL_ID);
const short = proposalOf(DEMO_NOT_REACHABLE_ID);
const euro = (text: string) => `${text}${NBSP}€`;

describe('the demo proposal of 24 months', () => {
  it('pays each debt to 0, and each payment is the balance plus the interest', () => {
    expect(planMonths(plan)).toHaveLength(24);
    expect([plan.first_month, plan.goal_month, plan.reachable]).toEqual(['2027-01', '2028-12', true]);
    for (const debt of plan.debts!) {
      expect(amountOf(debt.months[plan.goal_month].balance)).toBe(0);
      expect(amountOf(debt.payments_total)).toBeCloseTo(amountOf(debt.balance) + amountOf(debt.interest_total), 2);
    }
  });

  it('plans no more than the income of the usual month, as the check of the tool requires', () => {
    const income = amountOf(demoUsualMonth().income);
    for (const month of planMonths(plan)) {
      const spent = Object.entries(plan.amounts)
        .filter(([account]) => !account.startsWith('Income:'))
        .reduce((sum, [, months]) => sum + amountOf(months[month]), 0);
      expect(spent).toBeLessThanOrEqual(income);
    }
  });
});

describe('months of a plan', () => {
  it('adds months across a year', () => {
    expect([addMonths('2027-01', -1), addMonths('2026-12', 1), addMonths('2027-01', 23)]).toEqual(['2026-12', '2027-01', '2028-12']);
  });
  it('gives the years of the plan and the saving accounts of the proposal', () => {
    expect(planYears(plan)).toEqual([2027, 2028]);
    expect(planYears(short)).toEqual([2027]);
    expect(savingAccounts(plan)).toEqual(['Assets:Sparkonto']);
  });
});

describe('facts and warning of a proposal', () => {
  it('gives the 4 facts of a debt plan in whole euros (BU-5, F-5)', () => {
    expect(proposalFacts(plan)).toEqual([
      { title: 'Ziel erreicht', description: 'Dezember 2028' },
      { title: 'Gilt ab', description: 'Jänner 2027' },
      { title: 'Für Schulden pro Monat', description: euro('450') },
      { title: 'Zinsen bis zum Ziel', description: euro('657') },
    ]);
    expect(notReachable(plan)).toBeNull();
  });

  it('names the earliest month, and both months in the warning, for a goal that is not reachable (E-20)', () => {
    expect(short.reachable).toBe(false);
    expect(proposalFacts(short)[0]).toEqual({ title: 'Frühestes Datum', description: 'September 2027' });
    const warning = notReachable(short)!;
    expect(warning.title).toBe('Ziel bis März 2027 nicht erreichbar');
    expect(warning.text).toContain('Damit bist du im September 2027 schuldenfrei.');
  });

  it('shows a proposal without the fields of a debt plan', () => {
    const other: PlanProposal = { ...short, goal_kind: 'sparen', wanted_month: null, payment: null, interest_total: null, debts: null };
    expect(proposalFacts(other).map((fact) => fact.title)).toEqual(['Frühestes Datum', 'Gilt ab']);
    expect(notReachable(other)).toMatchObject({ title: 'Ziel nicht erreichbar' });
    expect(notReachable(other)!.text).toContain('Damit erreichst du das Ziel im September 2027.');
    expect(debtChart(other)).toBeNull();
    expect(debtRows(other, demoDebts())).toEqual([]);
  });
});

describe('chart of the debts (PT-12)', () => {
  const chart = debtChart(plan)!;

  it('has a title with the measure, the unit, the period and the split (D-7)', () => {
    expect(chart.title).toBe('Schulden in € am Monatsende, Dezember 2026–Dezember 2028, nach Konto');
    expect(chart.unit).toBe('month');
    expect(chart.description).toContain('Der Plan zahlt die Schulden bis Dezember 2028 ab.');
  });

  it('has one legend entry for each debt and one for its plan values (D-37)', () => {
    expect(legendEntries(chart.series)).toEqual(['Kreditkarte', 'Kreditkarte laut Plan', 'Kredit', 'Kredit laut Plan']);
    expect(chart.series.every((item) => item.type === 'line' && item.projected?.from === '2027-01')).toBe(true);
  });

  it('goes from the balance of the month before the plan to 0 in the month of the goal', () => {
    for (const item of chart.series) {
      expect(item.data).toHaveLength(25);
      expect(item.data[0].date).toBe('2026-12');
      expect(item.data[24]).toEqual({ date: '2028-12', value: 0 });
    }
    expect(chart.series.map((item) => item.data[0].value)).toEqual([2600, 7400]);
  });

  it('shows the years 2027 and 2028 on the time axis (D-12)', () => {
    expect(yearMarks(chart.series).map((mark) => mark.year)).toEqual([2027, 2028]);
    // Dezember 2026 to September 2027: 2 calendar years, and the first one has 1 month.
    expect(yearMarks(debtChart(short)!.series)).toEqual([{ year: 2027, date: '2027-01' }]);
  });

  it('shows 4 debts and the sum of the others for more than 5 debts (BU-1)', () => {
    const debts = Array.from({ length: 7 }, (_, index) => ({
      ...plan.debts![0],
      account: `Liabilities:Schuld${index}`,
      name: `Schuld ${index}`,
      balance: String(1000 * (index + 1)),
    }));
    const many = debtChart({ ...plan, debts })!;
    expect(many.series.map((item) => item.label)).toEqual(['Schuld 6', 'Schuld 5', 'Schuld 4', 'Schuld 3', 'Weitere Schulden']);
    expect(many.series[4].data[0].value).toBe(6000);
  });
});

describe('tab "Übersicht"', () => {
  const data = overview(plan, demoUsualMonth(), demoHousehold());

  it('tells the period of each column (F-11)', () => {
    expect(data.period).toBe('Durchschnitt: September–November 2026. Budget: Dezember 2026. Vorschlag: Jänner 2027, der erste Monat des Plans.');
  });

  it('keeps income and expenses in 2 lists (F-3)', () => {
    expect(data.income.rows.map((row) => row.account).every((account) => account.startsWith('Income:'))).toBe(true);
    const expenses = data.expenses.groups.flatMap((group) => group.rows);
    expect(expenses.some((row) => row.account.startsWith('Income:'))).toBe(false);
    expect(data.expenses.count).toBe(expenses.length);
    expect(data.income.rows.map((row) => row.label)).toEqual(['Gehalt Vollzeit', 'Gehalt Teilzeit', 'Familienbeihilfe']);
  });

  it('groups the expenses, with the sums of each group and the largest amount first (PG-9)', () => {
    expect(data.expenses.groups.map((group) => group.name)).toEqual(['Fixkosten', 'Variabel', 'Sparen und Kredit']);
    const fixed = data.expenses.groups[0];
    expect(fixed.rows[0]).toMatchObject({ label: 'Miete', average: 1150, budget: 1150, proposal: 1150, change: 0 });
    expect(fixed.proposal).toBe(fixed.rows.reduce((sum, row) => sum + row.proposal, 0));
    for (const group of data.expenses.groups) {
      const values = group.rows.map((row) => row.proposal);
      expect(values).toEqual([...values].sort((a, b) => b - a));
    }
  });

  it('shows the change of the debt that gets the extra amount (F-4)', () => {
    const card = data.expenses.groups[2].rows.find((row) => row.account === 'Liabilities:Kreditkarte')!;
    expect(card).toMatchObject({ label: 'Kreditkarte', average: 80, budget: 0, proposal: 130, change: 50 });
    expect(data.expenses.sums.change).toBe(50);
    expect(data.balance.proposal).toBe(data.balance.average - 50);
  });

  it('names the categories that are not booked each month, outside the sum (Q19)', () => {
    expect(data.income.notEachMonth).toBe(`Nicht jeden Monat gebucht und nicht in der Summe: Sonderzahlungen (${euro('867')} im Durchschnitt).`);
    expect(data.expenses.notEachMonth).toBeNull();
    expect(data.income.sums.average).toBe(4510);
  });

  it('gives a category that the report does not have the group of its account', () => {
    const book = { ...demoHousehold(), categories: [] };
    const plain = overview(plan, demoUsualMonth(), book);
    expect(plain.period).not.toContain('Budget');
    const groups = Object.fromEntries(plain.expenses.groups.map((group) => [group.name, group.rows.map((row) => row.account)]));
    expect(groups['Sparen und Kredit']).toEqual(expect.arrayContaining(['Assets:Sparkonto', 'Liabilities:Kredit']));
    expect(groups.Variabel).toContain('Expenses:Wohnen:Miete');
    expect(groups.Fixkosten).toBeUndefined();
  });
});

describe('tab "Kategorien und Monate" (PT-13)', () => {
  it('shows the expenses of one year of the plan, without income', () => {
    const grid = planGrid(plan, demoHousehold(), 2028);
    expect(grid.title).toBe('Ausgaben des Plans in €, 2028, nach Kategorie und Monat');
    const rows = grid.groups.flatMap((group) => group.rows);
    expect(rows.some((row) => row.id.startsWith('Income:'))).toBe(false);
    expect(rows.every((row) => row.months.length === 12 && row.months.every((cell) => cell.value !== null))).toBe(true);
    expect(grid.texts.explanation).toContain('Jänner 2027–Dezember 2028');
  });

  it('leaves the months outside the plan empty', () => {
    const grid = planGrid(short, demoHousehold(), 2027);
    const rent = grid.groups.flatMap((group) => group.rows).find((row) => row.name === 'Miete')!;
    expect(rent.months.map((cell) => cell.value)).toEqual([1150, 1150, 1150, 1150, 1150, 1150, 1150, 1150, 1150, null, null, null]);
    expect(rent.years).toEqual([9 * 1150]);
  });
});

describe('tab "Konten und Schulden"', () => {
  it('shows each account with its balance, and the 2 values of a debt (F-3, F-15)', () => {
    const rows = accountRows(demoBalances(), demoDebts());
    expect(rows.map((row) => [row.name, row.balance, row.rate, row.minimum])).toEqual([
      ['Giro', 2340.18, '', ''],
      ['Sparkonto', 6200, '', ''],
      ['Kredit', -7400, `4,0${NBSP}%`, euro('320')],
      ['Kreditkarte', -2600, `12,9${NBSP}%`, euro('80')],
    ]);
  });

  it('tells a value that the book does not have', () => {
    const debts = demoDebts();
    debts.debts[0] = { ...debts.debts[0], interest_rate: null, minimum_payment: null, missing: ['interest_rate', 'minimum_payment'] };
    const card = accountRows(demoBalances(), debts).find((row) => row.name === 'Kreditkarte')!;
    expect([card.rate, card.minimum]).toEqual(['Fehlt', 'Fehlt']);
  });

  it('shows the debts of the plan with the balance of today and the month of the last payment', () => {
    const rows = debtRows(plan, demoDebts());
    expect(rows.map((row) => [row.name, row.balance, row.rate, row.lastPayment])).toEqual([
      ['Kreditkarte', 2600, `12,9${NBSP}%`, 'November 2028'],
      ['Kredit', 7400, `4,0${NBSP}%`, 'Dezember 2028'],
    ]);
    expect(rows.reduce((sum, row) => sum + row.interest, 0)).toBeCloseTo(amountOf(plan.interest_total), 2);
    // A debt that is paid today is not in the list of the tool: its balance is 0.
    expect(debtRows(plan, { ...demoDebts(), debts: [] }).map((row) => row.balance)).toEqual([0, 0]);
  });
});

describe('amountOf', () => {
  it('reads a decimal string of a tool', () => {
    expect([amountOf('1150.00'), amountOf(12.5), amountOf(null), amountOf(undefined), amountOf('x')]).toEqual([1150, 12.5, 0, 0, 0]);
    expect(MINUS).toBe('−');
  });
});
