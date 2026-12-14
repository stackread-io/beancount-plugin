// Demo drafts of a plan for the demo source and the catalog (spec #134). No EUI component.
// The data is invented: no real book data (AGENTS.md).
// Rules: F-1 and F-7 (amounts from format.ts), L-1 ("Jänner"), V-16 (a question has at most 3
// answers, the recommended one first with "(empfohlen)").
// The 2 drafts with a proposal use the arithmetic of dev/debt-plan.md on the demo household, so
// the page shows a plan that fits its numbers of today.
import type {
  AccountBalances,
  DebtList,
  DebtPath,
  PlanDraft,
  PlanMessage,
  PlanProposal,
  UsualCategory,
  UsualMonth,
} from '../data/DataSource';
import { formatAmount, formatMonth, formatRate, formatWholeAmount } from '../format';
import { DEMO_HOUSEHOLD_TODAY, demoHousehold } from './haushalt';

const DAY = '2026-12-13';
/** A message of the demo day at "HH:MM", Central European Time. */
function message(author: PlanMessage['author'], time: string, text: string, answers: string[] | null = null): PlanMessage {
  return { author, time: `${DAY}T${time}:00+01:00`, text, answers };
}

/** The longest name of a draft, as `NAME_LENGTH` of the tool `request_claude_task`. */
const NAME_LENGTH = 28;

/** The name of a new demo draft: the start of its first message, cut with "…" (L-8). */
export function demoDraftName(text: string): string {
  const line = text.split(/\s+/).filter(Boolean).join(' ');
  return line.length <= NAME_LENGTH ? line : `${line.slice(0, NAME_LENGTH - 1).trimEnd()}…`;
}

/** The sentence for the Claude desktop app, as the tool `request_claude_task` writes it (L-22). */
export function demoPrompt(draftName: string): string {
  return `Bearbeite im Haushaltsbuch die offene Nachricht zum Entwurf „${draftName}“ mit \`/beancount:inbox\`.`;
}

const TRIP = formatWholeAmount(2400);
const SAVINGS = formatWholeAmount(6200);
const RATE = formatWholeAmount(400);

// ---------------------------------------------------------------------------------------------
// The numbers of today of the demo household: the usual month, the debts and the balances.

const cents = (value: number): number => Math.round(value * 100) / 100;
/** An amount as the tool gives it: a decimal string with a point. */
const decimal = (value: number): string => cents(value).toFixed(2);
const pad = (n: number): string => String(n).padStart(2, '0');

/** "2027-01" and 3 → "2027-04". */
function addMonths(month: string, count: number): string {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + count;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** The 2 debts of the demo household. The household pays 320 € and 80 € in a usual month. */
const DEBTS = [
  { account: 'Liabilities:Kreditkarte', name: 'Kreditkarte', balance: 2600, rate: 12.9, minimum: 80 },
  { account: 'Liabilities:Kredit', name: 'Kredit', balance: 7400, rate: 4, minimum: 320 },
];
const SAVING_ACCOUNT = 'Assets:Sparkonto';
const THIS_MONTH = DEMO_HOUSEHOLD_TODAY.slice(0, 7);
/** The first month of a demo plan: the month after the last booked day. */
export const DEMO_PLAN_START = addMonths(THIS_MONTH, 1);

function kindOf(account: string): UsualCategory['kind'] {
  if (account.startsWith('Income:')) return 'income';
  if (DEBTS.some((debt) => debt.account === account)) return 'debt';
  return account === SAVING_ACCOUNT ? 'saving' : 'expense';
}

/**
 * The usual month of the demo household: the average of the 3 complete months before the last
 * booked day. A category without a booked amount in each of them is "not each month".
 */
export function demoUsualMonth(): UsualMonth {
  const months = [3, 2, 1].map((back) => addMonths(THIS_MONTH, -back));
  const book = demoHousehold();
  const booked = new Map<string, Map<string, number>>();
  const add = (account: string, month: string, amount: number) => {
    const byMonth = booked.get(account) ?? new Map<string, number>();
    byMonth.set(month, (byMonth.get(month) ?? 0) + amount);
    booked.set(account, byMonth);
  };
  for (const item of book.transactions) {
    if (months.includes(item.date.slice(0, 7))) add(item.account, item.date.slice(0, 7), item.amount);
  }
  // The report of the demo household has no category for the credit card: its payment of each month.
  for (const month of months) add(DEBTS[0].account, month, DEBTS[0].minimum);

  const labels = new Map(book.categories.map((category) => [category.account, category.label]));
  const all = [...booked.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([account, byMonth]): UsualCategory => ({
      account,
      name: labels.get(account) ?? account.split(':').pop()!,
      kind: kindOf(account),
      amount: decimal(Math.max(0, [...byMonth.values()].reduce((sum, value) => sum + value, 0) / months.length)),
      booked_months: byMonth.size,
    }));
  const categories = all.filter((category) => category.booked_months === months.length);
  const sum = (income: boolean) =>
    decimal(categories.filter((c) => (c.kind === 'income') === income).reduce((total, c) => total + Number(c.amount), 0));
  return {
    months,
    categories,
    not_each_month: all.filter((category) => category.booked_months < months.length),
    income: sum(true),
    expenses: sum(false),
  };
}

/** The debts of the demo household, as the tool `list_debts` gives them. */
export function demoDebts(): DebtList {
  return {
    as_of: DEMO_HOUSEHOLD_TODAY,
    debts: DEBTS.map((debt) => ({
      account: debt.account,
      name: debt.name,
      currency: 'EUR',
      balance: decimal(debt.balance),
      interest_rate: String(debt.rate),
      minimum_payment: decimal(debt.minimum),
      missing: [],
      text: {
        balance: formatAmount(debt.balance),
        interest_rate: formatRate(debt.rate),
        minimum_payment: formatAmount(debt.minimum),
      },
      problems: [],
      other_currencies: [],
    })),
    message: `${DEBTS.length} Schulden. Zinssatz und Mindestrate sind bei jeder Schuld eingetragen.`,
  };
}

/** The accounts of the demo household with their balances of the last booked day. */
export function demoBalances(): AccountBalances {
  return {
    as_of: DEMO_HOUSEHOLD_TODAY,
    currency: 'EUR',
    accounts: [
      { account: 'Assets:Giro', name: 'Giro', kind: 'asset', balance: '2340.18' },
      { account: SAVING_ACCOUNT, name: 'Sparkonto', kind: 'asset', balance: '6200.00' },
      ...DEBTS.map((debt) => ({
        account: debt.account,
        name: debt.name,
        kind: 'liability' as const,
        balance: decimal(-debt.balance),
      })).sort((a, b) => a.account.localeCompare(b.account)),
    ],
  };
}

// ---------------------------------------------------------------------------------------------
// A debt plan of the demo household (dev/debt-plan.md, "Simulation of the debts").

interface DebtStep {
  interest: number;
  payment: number;
  balance: number;
}

/**
 * Pay `payment` each month until each debt is 0: the interest of a month, then each minimum
 * payment, then the rest to the first debt that still owes an amount. `null`: 600 months do
 * not pay the debts.
 */
function simulate(payment: number): DebtStep[][] | null {
  const balances = DEBTS.map((debt) => debt.balance);
  const paths: DebtStep[][] = DEBTS.map(() => []);
  for (let month = 0; month < 600; month++) {
    if (balances.every((balance) => balance === 0)) return paths;
    let left = payment;
    const interest = DEBTS.map((debt, i) => cents((balances[i] * debt.rate) / 1200));
    const paid = DEBTS.map((debt, i) => {
      balances[i] = cents(balances[i] + interest[i]);
      const amount = Math.min(balances[i], debt.minimum, left);
      left = cents(left - amount);
      return amount;
    });
    DEBTS.forEach((_, i) => {
      const extra = Math.min(cents(balances[i] - paid[i]), left);
      paid[i] = cents(paid[i] + extra);
      left = cents(left - extra);
      balances[i] = cents(balances[i] - paid[i]);
      paths[i].push({ interest: interest[i], payment: paid[i], balance: balances[i] });
    });
  }
  return null;
}

/**
 * The proposal for "debt-free by `wanted`": the smallest payment in steps of 10 € that pays the
 * debts by that month. The extra amount comes from the surplus of the usual month. A goal that
 * the surplus does not reach gives the plan for the earliest month.
 */
export function demoProposal(goalText: string, wanted: string): PlanProposal {
  const usual = demoUsualMonth();
  const usualPayment = DEBTS.reduce((sum, debt) => sum + debt.minimum, 0);
  const capacity = cents(usualPayment + Math.max(0, Number(usual.income) - Number(usual.expenses)));
  const wantedLength = Math.max(1, (Number(wanted.slice(0, 4)) - Number(DEMO_PLAN_START.slice(0, 4))) * 12
    + Number(wanted.slice(5, 7)) - Number(DEMO_PLAN_START.slice(5, 7)) + 1);
  let payment = Math.ceil(usualPayment / 10) * 10;
  let paths = simulate(payment);
  while ((paths === null || paths[0].length > wantedLength) && payment < capacity) {
    payment = Math.min(payment + 10, capacity);
    paths = simulate(payment);
  }
  if (paths === null) throw new Error('The demo plan does not pay the debts.');
  const months = paths[0].map((_, index) => addMonths(DEMO_PLAN_START, index));

  const debts: DebtPath[] = DEBTS.map((debt, i) => {
    const last = paths[i].reduce((found, step, index) => (step.payment > 0 ? index : found), 0);
    return {
      account: debt.account,
      name: debt.name,
      balance: decimal(debt.balance),
      interest_rate: String(debt.rate),
      minimum_payment: decimal(debt.minimum),
      paid_off_month: months[last],
      payments_total: decimal(paths[i].reduce((sum, step) => sum + step.payment, 0)),
      interest_total: decimal(paths[i].reduce((sum, step) => sum + step.interest, 0)),
      months: Object.fromEntries(
        months.map((month, index) => [
          month,
          {
            interest: decimal(paths[i][index].interest),
            payment: decimal(paths[i][index].payment),
            balance: decimal(paths[i][index].balance),
          },
        ]),
      ),
    };
  });
  const amounts: PlanProposal['amounts'] = {};
  for (const category of usual.categories) {
    if (category.kind !== 'debt') amounts[category.account] = Object.fromEntries(months.map((month) => [month, category.amount]));
  }
  debts.forEach((debt) => {
    amounts[debt.account] = Object.fromEntries(months.map((month) => [month, debt.months[month].payment]));
  });
  return {
    goal_kind: 'schulden',
    goal_text: goalText,
    first_month: months[0],
    goal_month: months[months.length - 1],
    reachable: months.length <= wantedLength,
    amounts,
    wanted_month: wanted,
    payment: decimal(payment),
    interest_total: decimal(debts.reduce((sum, debt) => sum + Number(debt.interest_total), 0)),
    debts,
  };
}

/** A draft with a proposal: the goal, one question about the source and the answer of Claude. */
function proposalDraft(id: string, name: string, goal: string, wanted: string): PlanDraft {
  const proposal = demoProposal(goal, wanted);
  const payment = formatWholeAmount(Number(proposal.payment));
  const interest = formatWholeAmount(Number(proposal.interest_total));
  const answer = proposal.reachable
    ? `Mit ${payment} pro Monat für die Schulden bist du im ${formatMonth(proposal.goal_month)} schuldenfrei. Der Plan gilt ab ${formatMonth(proposal.first_month)}. Der Plan zahlt zuerst die Kreditkarte ab, weil dort der Zinssatz am höchsten ist. Bis zum Ziel zahlst du ${interest} Zinsen.`
    : `Bis ${formatMonth(wanted)} ist das Ziel mit den Zahlen deines Haushaltsbuchs nicht erreichbar. Der früheste Monat ist ${formatMonth(proposal.goal_month)}, mit ${payment} pro Monat für die Schulden. Der Vorschlag zeigt diesen Plan.`;
  return {
    id,
    name,
    state: 'vorschlag',
    messages: [
      message('du', '19:02', goal),
      message('claude', '19:03', 'Woher kommt das Geld für die höheren Raten?', [
        'Nur aus dem Überschuss (empfohlen)',
        'Auch aus dem Betrag für „Sparen“',
        'Auch aus den variablen Ausgaben',
      ]),
      message('du', '19:07', 'Nur aus dem Überschuss'),
      message('claude', '19:08', answer),
    ],
    proposal,
  };
}

/** The id of the demo draft with a proposal of 24 months, and of the one with a goal that is not reachable. */
export const DEMO_PROPOSAL_ID = 'schulden-24';
export const DEMO_NOT_REACHABLE_ID = 'schulden-3';

/**
 * 4 drafts in the order of their names: one waits for Claude after the first message, one has a
 * proposal of 24 months, one has a proposal for a goal that is not reachable, and one has 6
 * messages and a question of Claude.
 */
export function demoDrafts(): PlanDraft[] {
  return [
    {
      id: 'schuldenfrei',
      name: 'Schuldenfrei in 2 Jahren',
      state: 'wartet',
      messages: [message('du', '10:02', 'Ich will in 2 Jahren schuldenfrei sein.')],
      proposal: null,
    },
    proposalDraft(DEMO_PROPOSAL_ID, 'Schuldenfrei in 24 Monaten', 'Ich will in 24 Monaten schuldenfrei sein.', addMonths(DEMO_PLAN_START, 23)),
    proposalDraft(DEMO_NOT_REACHABLE_ID, 'Schuldenfrei in 3 Monaten', 'Ich will in 3 Monaten schuldenfrei sein.', addMonths(DEMO_PLAN_START, 2)),
    {
      id: 'urlaub',
      name: 'Urlaub im Sommer 2027',
      state: 'frage',
      messages: [
        message('du', '09:15', `Ich will bis Juli 2027 für einen Urlaub ${TRIP} sparen.`),
        message('claude', '09:16', `Auf dem Sparkonto sind ${SAVINGS}. Zählt dieses Geld für den Urlaub?`, [
          `Nein, der Plan spart ${TRIP} neu an (empfohlen)`,
          'Ja, der Urlaub kommt vom Sparkonto',
        ]),
        message('du', '09:18', `Nein, der Plan spart ${TRIP} neu an`),
        message('claude', '09:19', 'Ab welchem Monat sparst du für den Urlaub?', [
          'Ab Jänner 2027 (empfohlen)',
          'Ab Februar 2027',
        ]),
        message('du', '09:21', 'Ab Jänner 2027'),
        message('claude', '09:22', `Bei welcher Kategorie sparst du die ${RATE} pro Monat ein?`, [
          'Freizeit (empfohlen)',
          'Lebensmittel',
          'Verteilt auf alle variablen Ausgaben',
        ]),
      ],
      proposal: null,
    },
  ];
}
