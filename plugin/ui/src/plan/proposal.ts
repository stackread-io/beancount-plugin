// The model of the results below the chat of a draft (spec #134, R6, ticket #191; PT-0): the
// facts of a proposal, the chart of the debts, the tables of the 3 tabs. No EUI component (IM-1):
// src/plan/ProposalView.tsx shows the model.
// Rules: F-1 to F-5 and F-13 (each text of an amount through src/format.ts; whole euros, because
// the chart shows whole euros and one value has one precision on the page), F-3 (income and
// expenses in 2 tables, each with positive amounts; a balance of an account with its sign), F-4
// (a change and "Einnahmen minus Ausgaben" with a sign), F-9 to F-11 (months, ranges, the period
// of each column), F-12 (short names of accounts), F-15 (interest rate), D-7 (the title of the
// chart: measure, unit, period, split), D-33 (description), D-37 (plan values are projected: a
// dash and their own name in the legend), BU-1 (5 series at maximum), PG-9 (categories by value,
// the largest first), PG-13 (the grid of categories × months), V-11 (one word for one thing:
// "Vorschlag", "Änderung", "Schulden"), glossary ("Kategorie", "Budget", "Plan").
import { accountLabels } from '../account';
import type { TimeChartProps, TimeSeries } from '../chart/TimeChart';
import type { AccountBalances, DebtList, DebtPath, PlanProposal, UsualCategory, UsualMonth } from '../data/DataSource';
import {
  formatMonth,
  formatMonthRange,
  formatRate,
  formatWholeAmount,
} from '../format';
import type { MonthGridConfig } from '../grid/MonthGrid';
import type { Book, CategoryGroup } from '../report/types';

/** A decimal string of a tool ("1150.00") or a number, as a number. */
export function amountOf(value: number | string | null | undefined): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

const cents = (value: number): number => Math.round(value * 100) / 100;
const sum = (values: number[]): number => cents(values.reduce((total, value) => total + value, 0));
const pad = (n: number): string => String(n).padStart(2, '0');

/** "2027-01" and −1 → "2026-12". */
export function addMonths(month: string, count: number): string {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + count;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** Each month of the plan, from its first month to the month of the goal. */
export function planMonths(proposal: Pick<PlanProposal, 'first_month' | 'goal_month'>): string[] {
  const months: string[] = [];
  // The check of the tool refuses a goal before the first month. 600 months: the limit of a plan.
  for (let month = proposal.first_month; month <= proposal.goal_month && months.length < 600; month = addMonths(month, 1)) {
    months.push(month);
  }
  return months;
}

/** The calendar years of the plan, in their order. */
export function planYears(proposal: Pick<PlanProposal, 'first_month' | 'goal_month'>): number[] {
  return [...new Set(planMonths(proposal).map((month) => Number(month.slice(0, 4))))];
}

/** The accounts of the proposal that are saving accounts: the tool `usual_month` needs them. */
export function savingAccounts(proposal: Pick<PlanProposal, 'amounts'>): string[] {
  return Object.keys(proposal.amounts)
    .filter((account) => account.startsWith('Assets:'))
    .sort();
}

// ---------------------------------------------------------------------------------------------
// The goal that is not reachable (E-20) and the facts of the proposal.

/** The warning callout of a goal that is not reachable. `null`: the proposal reaches the goal. */
export function notReachable(proposal: PlanProposal): { title: string; text: string } | null {
  if (proposal.reachable) return null;
  const earliest = formatMonth(proposal.goal_month);
  const result =
    proposal.goal_kind === 'schulden' ? `Damit bist du im ${earliest} schuldenfrei.` : `Damit erreichst du das Ziel im ${earliest}.`;
  return {
    // A draft from before ticket #191 does not have the wanted month.
    title: proposal.wanted_month ? `Ziel bis ${formatMonth(proposal.wanted_month)} nicht erreichbar` : 'Ziel nicht erreichbar',
    text: `Der Vorschlag nimmt den größten Betrag, den deine Zahlen erlauben. ${result} Für ein früheres Datum schreib Claude, wo du mehr sparen kannst.`,
  };
}

export interface Fact {
  title: string;
  description: string;
}

/** The facts of the panel "Vorschlag" (BU-5: 4 at maximum). */
export function proposalFacts(proposal: PlanProposal): Fact[] {
  const facts: Fact[] = [
    { title: proposal.reachable ? 'Ziel erreicht' : 'Frühestes Datum', description: formatMonth(proposal.goal_month) },
    { title: 'Gilt ab', description: formatMonth(proposal.first_month) },
  ];
  if (proposal.payment !== null) {
    facts.push({ title: 'Für Schulden pro Monat', description: formatWholeAmount(amountOf(proposal.payment)) });
  }
  if (proposal.interest_total !== null) {
    facts.push({ title: 'Zinsen bis zum Ziel', description: formatWholeAmount(amountOf(proposal.interest_total)) });
  }
  return facts;
}

// ---------------------------------------------------------------------------------------------
// The chart: the balance of each debt at the end of each month.

/** The largest number of series without groups (BU-1, D-26). */
const MAX_SERIES = 5;
const OTHER_DEBTS = 'Weitere Schulden';

/**
 * The configuration of `TimeChart` (PT-12) for the debts of a proposal: one series for each debt,
 * from the month before the plan (the balance at the start) to the month of the goal. The plan
 * values are projected (D-37). `null`: the proposal has no debt.
 */
export function debtChart(proposal: PlanProposal): Pick<TimeChartProps, 'title' | 'description' | 'series' | 'unit'> | null {
  const debts = proposal.debts ?? [];
  if (debts.length === 0) return null;
  const months = planMonths(proposal);
  const before = addMonths(proposal.first_month, -1);
  const balances = (debt: DebtPath): number[] => [amountOf(debt.balance), ...months.map((month) => amountOf(debt.months[month]?.balance))];

  // BU-1: with more than 5 debts, the chart shows the 4 largest and the sum of the others.
  const sorted = debts.length > MAX_SERIES ? [...debts].sort((a, b) => amountOf(b.balance) - amountOf(a.balance)) : debts;
  const shown = debts.length > MAX_SERIES ? sorted.slice(0, MAX_SERIES - 1) : sorted;
  const others = sorted.slice(shown.length);
  const lines = shown.map((debt) => ({ id: debt.account, label: debt.name, values: balances(debt) }));
  if (others.length > 0) {
    const values = others.map(balances);
    lines.push({ id: 'other-debts', label: OTHER_DEBTS, values: values[0].map((_, index) => sum(values.map((row) => row[index]))) });
  }
  const dates = [before, ...months];
  const series: TimeSeries[] = lines.map((line) => ({
    id: line.id,
    label: line.label,
    type: 'line',
    data: dates.map((date, index) => ({ date, value: line.values[index] })),
    projected: { from: proposal.first_month, label: `${line.label} laut Plan` },
  }));

  const goal = formatMonth(proposal.goal_month);
  const each = debts
    .map((debt) => `${debt.name}: ${formatWholeAmount(amountOf(debt.balance))} am Beginn, letzte Zahlung im ${formatMonth(debt.paid_off_month)}`)
    .join('. ');
  return {
    title: `Schulden in € am Monatsende, ${formatMonthRange(before, proposal.goal_month)}, nach Konto`,
    description: `Der Plan zahlt die Schulden bis ${goal} ab. ${each}.`,
    series,
    unit: 'month',
  };
}

// ---------------------------------------------------------------------------------------------
// Tab "Übersicht": the usual month, the budget and the proposal of each category.

export type ExpenseGroup = Exclude<CategoryGroup, 'Einnahmen'>;
const EXPENSE_GROUPS: ExpenseGroup[] = ['Fixkosten', 'Variabel', 'Sparen und Kredit'];

export interface OverviewRow {
  account: string;
  /** The short name of the category (F-12). */
  label: string;
  /** The amount of a usual month. */
  average: number;
  /** The budget of the book in the month of its last booked day. 0: no budget. */
  budget: number;
  /** The amount of the first month of the plan. */
  proposal: number;
  /** The proposal minus the average (F-4). */
  change: number;
}

/** The sums of some rows, in the form of a row. */
export type OverviewSums = Pick<OverviewRow, 'average' | 'budget' | 'proposal' | 'change'>;

export interface OverviewGroup extends OverviewSums {
  name: ExpenseGroup;
  rows: OverviewRow[];
}

export interface Overview {
  /** The period of each column, for the subtitle (F-11). */
  period: string;
  income: { rows: OverviewRow[]; sums: OverviewSums; notEachMonth: string | null };
  expenses: { groups: OverviewGroup[]; count: number; sums: OverviewSums; notEachMonth: string | null };
  /** Income minus expenses, for the average and for the proposal. */
  balance: { average: number; proposal: number };
}

function sumsOf(rows: OverviewSums[]): OverviewSums {
  return {
    average: sum(rows.map((row) => row.average)),
    budget: sum(rows.map((row) => row.budget)),
    proposal: sum(rows.map((row) => row.proposal)),
    change: sum(rows.map((row) => row.change)),
  };
}

/** The group of an account that the report does not have: the rule of the tool `report_book`. */
function defaultGroup(account: string): ExpenseGroup {
  return account.startsWith('Expenses:') ? 'Variabel' : 'Sparen und Kredit';
}

/** "Nicht jeden Monat gebucht und nicht in der Summe: Sonderzahlungen (867 € im Durchschnitt)." (Q19). */
function notEachMonthText(categories: UsualCategory[], labelOf: (account: string, name: string) => string): string | null {
  if (categories.length === 0) return null;
  const items = categories.map((item) => `${labelOf(item.account, item.name)} (${formatWholeAmount(amountOf(item.amount))} im Durchschnitt)`);
  return `Nicht jeden Monat gebucht und nicht in der Summe: ${items.join(', ')}.`;
}

/** "Durchschnitt September–November 2026." A book without a complete month has no average. */
function averagePeriod(months: string[]): string {
  if (months.length === 0) return 'Durchschnitt: noch kein voller Monat mit Buchungen.';
  if (months.length === 1) return `Durchschnitt: ${formatMonth(months[0])}.`;
  return `Durchschnitt: ${formatMonthRange(months[0], months[months.length - 1])}.`;
}

/**
 * The rows of the tab "Übersicht": each category of the usual month and of the proposal, with
 * the budget of the book. The report gives the label, the group and the budget of a category.
 */
export function overview(proposal: PlanProposal, usual: UsualMonth, book: Book, noun: 'Vorschlag' | 'Plan' = 'Vorschlag'): Overview {
  const first = proposal.first_month;
  const categories = new Map(book.categories.map((category) => [category.account, category]));
  const usualOf = new Map(usual.categories.map((category) => [category.account, category]));
  const budgetMonth = Number(book.today.slice(5, 7));
  const accounts = [...new Set([...usualOf.keys(), ...Object.keys(proposal.amounts)])];
  // An account without a label of the report and without a name of the usual month.
  const fallback = accountLabels(accounts);
  const labelOf = (account: string, name?: string): string =>
    categories.get(account)?.label ?? name ?? usualOf.get(account)?.name ?? fallback.get(account) ?? account;

  const rows = accounts.map((account): OverviewRow => {
    const average = amountOf(usualOf.get(account)?.amount);
    const planned = amountOf(proposal.amounts[account]?.[first]);
    return {
      account,
      label: labelOf(account),
      average,
      budget: categories.get(account)?.budget[budgetMonth - 1] ?? 0,
      proposal: planned,
      change: cents(planned - average),
    };
  });
  // PG-9: the largest amount of the proposal first, then the name.
  const byValue = (a: OverviewRow, b: OverviewRow) => b.proposal - a.proposal || b.average - a.average || a.label.localeCompare(b.label, 'de');
  const isIncome = (account: string) => account.startsWith('Income:');
  const incomeRows = rows.filter((row) => isIncome(row.account)).sort(byValue);
  const expenseRows = rows.filter((row) => !isIncome(row.account));
  const groups = EXPENSE_GROUPS.map((name): OverviewGroup => {
    const ofGroup = expenseRows
      .filter((row) => {
        const group = categories.get(row.account)?.group;
        return (group && group !== 'Einnahmen' ? group : defaultGroup(row.account)) === name;
      })
      .sort(byValue);
    return { name, rows: ofGroup, ...sumsOf(ofGroup) };
  }).filter((group) => group.rows.length > 0);

  const incomeSums = sumsOf(incomeRows);
  const expenseSums = sumsOf(groups);
  const budget = categories.size > 0 ? ` Budget: ${formatMonth(`${book.year}-${pad(budgetMonth)}`)}.` : '';
  return {
    period: `${averagePeriod(usual.months)}${budget} ${noun}: ${formatMonth(first)}, der erste Monat des Plans.`,
    income: {
      rows: incomeRows,
      sums: incomeSums,
      notEachMonth: notEachMonthText(usual.not_each_month.filter((item) => item.kind === 'income'), labelOf),
    },
    expenses: {
      groups,
      count: expenseRows.length,
      sums: expenseSums,
      notEachMonth: notEachMonthText(usual.not_each_month.filter((item) => item.kind !== 'income'), labelOf),
    },
    balance: {
      average: cents(incomeSums.average - expenseSums.average),
      proposal: cents(incomeSums.proposal - expenseSums.proposal),
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Tab "Kategorien und Monate": the expenses of the plan for each month of one year.

/**
 * The configuration of `MonthGrid` (PT-13) for one year of the plan: each account of the
 * proposal that is not an income account, in the groups of the report. A month outside the plan
 * has an empty cell.
 */
export function planGrid(proposal: PlanProposal, book: Book, year: number, noun: 'Vorschlag' | 'Plan' = 'Vorschlag'): MonthGridConfig {
  const categories = new Map(book.categories.map((category) => [category.account, category]));
  const accounts = Object.keys(proposal.amounts).filter((account) => !account.startsWith('Income:'));
  const fallback = accountLabels(accounts);
  const debtNames = new Map((proposal.debts ?? []).map((debt) => [debt.account, debt.name]));
  const inPlan = new Set(planMonths(proposal));
  const rowsOf = (group: ExpenseGroup) =>
    accounts
      .filter((account) => {
        const own = categories.get(account)?.group;
        return (own && own !== 'Einnahmen' ? own : defaultGroup(account)) === group;
      })
      .map((account) => {
        const months = Array.from({ length: 12 }, (_, index) => {
          const month = `${year}-${pad(index + 1)}`;
          return { value: inPlan.has(month) ? amountOf(proposal.amounts[account][month]) : null };
        });
        return {
          id: account,
          name: categories.get(account)?.label ?? debtNames.get(account) ?? fallback.get(account) ?? account,
          months,
          years: [sum(months.map((cell) => cell.value ?? 0))],
        };
      })
      // PG-9: the largest sum of the year first.
      .sort((a, b) => b.years[0] - a.years[0] || a.name.localeCompare(b.name, 'de'));
  return {
    title: `Ausgaben des Plans in €, ${year}, nach Kategorie und Monat`,
    rowColumnName: 'Kategorie',
    year,
    runningMonth: null,
    monthFormat: 'amount',
    yearColumns: [{ id: 'summe', name: `Summe ${year}`, format: 'amount' }],
    groups: EXPENSE_GROUPS.map((group) => ({ id: group, name: group, rows: rowsOf(group) })).filter((group) => group.rows.length > 0),
    texts: {
      count: { one: 'Kategorie', other: 'Kategorien' },
      sum: 'Summe',
      overBudget: 'Über Budget',
      withNote: 'Mit Notiz',
      runningMonth: 'laufender Monat',
      explanation: `Zeitraum des Plans: ${formatMonthRange(proposal.first_month, proposal.goal_month)}. Ein leeres Feld: Der Monat liegt außerhalb des Plans.`,
      empty: { title: 'Keine Ausgaben im Plan', body: `Der ${noun} hat keinen Betrag für eine Ausgabe.` },
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Tab "Konten und Schulden".

export interface AccountRow {
  account: string;
  name: string;
  /** The balance with the sign of the book: a debt is below 0 (F-3). */
  balance: number;
  /** The interest rate of a debt: "12,9 %". "Fehlt": the book does not have it. "": not a debt. */
  rate: string;
  /** The minimum payment of a debt in whole euros, "Fehlt" or "". */
  minimum: string;
}

const MISSING = 'Fehlt';

/** The accounts of the book with their balances, and the 2 values of each debt. */
export function accountRows(balances: AccountBalances, debts: DebtList): AccountRow[] {
  const debtOf = new Map(debts.debts.map((debt) => [debt.account, debt]));
  return balances.accounts.map((item) => {
    const debt = debtOf.get(item.account);
    return {
      account: item.account,
      name: item.name,
      balance: amountOf(item.balance),
      rate: debt ? (debt.interest_rate === null ? MISSING : formatRate(amountOf(debt.interest_rate))) : '',
      minimum: debt ? (debt.minimum_payment === null ? MISSING : formatWholeAmount(amountOf(debt.minimum_payment))) : '',
    };
  });
}

export interface DebtPlanRow {
  account: string;
  name: string;
  /** The amount that the account owes today, as a positive amount. 0: the debt is paid. */
  balance: number;
  /** "12,9 %" (F-15). */
  rate: string;
  /** The interest of the debt in the plan. */
  interest: number;
  /** The month of the last payment: "März 2028". */
  lastPayment: string;
}

/** The debts of the proposal, in the order of their payments, with their balances of today. */
export function debtRows(proposal: PlanProposal, debts: DebtList): DebtPlanRow[] {
  const today = new Map(debts.debts.map((debt) => [debt.account, amountOf(debt.balance)]));
  return (proposal.debts ?? []).map((debt) => ({
    account: debt.account,
    name: debt.name,
    balance: today.get(debt.account) ?? 0,
    rate: formatRate(amountOf(debt.interest_rate)),
    interest: amountOf(debt.interest_total),
    lastPayment: formatMonth(debt.paid_off_month),
  }));
}
