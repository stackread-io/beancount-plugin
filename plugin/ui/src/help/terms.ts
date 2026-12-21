// The definitions of the special terms of the app: one entry for each term and each meaning
// (spec #450, Q5 and Q12c). Each tooltip and each legend of definitions reads this module. No
// other file holds the text of a definition.
// No EUI component. All text is German (Austria) (CR-1).
// Rules: H-5 (fewer than 40 words), H-6 (the tooltip starts with the full term; sentence case and
// full punctuation; plain text), V-11 (one word for one thing: the words of the page), V-15 (no
// jargon), Q12e of spec #450 (each definition ends with a period).
//
// To add a term:
// 1. Read the code that computes the value. The definition agrees with it.
// 2. Add one entry for each meaning. A term with two meanings has two entries with the same
//    `term`, for example "Budget".
// 3. Write the definition in the legend form: it starts with an uppercase letter.
//    `tooltipText()` makes the tooltip form from it.

/** One term with one meaning. */
export interface Term {
  /** The term as the page shows it, for example the column title (V-11). */
  term: string;
  /** The definition in the legend form: sentence case, a period at the end, one line (H-6). */
  definition: string;
}

export const TERMS = {
  /** A list or a grid with one row for each category and one month for each value. */
  budgetOfCategory: {
    term: 'Budget',
    definition: 'Der Betrag, den du für eine Kategorie in einem Monat geplant hast.',
  },
  /** The list "Variable Ausgaben laut Budget" (`variableBudget()` of src/report/forecast.ts). */
  budgetOfVariableExpenses: {
    term: 'Budget',
    definition: 'Die Summe der Budgets des Monats für alle Kategorien ohne Dauerauftrag.',
  },
  /** The list "Unterschiede zum Budget" (src/report/differences.ts). */
  spentInMonth: {
    term: 'Ausgegeben',
    definition: 'Die Summe der gebuchten Ausgaben der Kategorie in diesem Monat.',
  },
  /** The list "Unterschiede zum Budget" (src/report/differences.ts). */
  differenceToBudget: {
    term: 'Unterschied',
    definition: 'Ausgegeben minus Budget. Ein Betrag mit „+“ liegt über dem Budget.',
  },
  /** The list "Kommende Zahlungen" (`upcomingPayments()` of src/report/forecast.ts). */
  balanceAfter: {
    term: 'Kontostand danach',
    definition: 'Der erwartete Stand des Girokontos nach dieser Zahlung. Eine bezahlte Zahlung hat keinen Wert.',
  },
  /** The list "Variable Ausgaben laut Budget". */
  alreadySpent: {
    term: 'Schon ausgegeben',
    definition: 'Die gebuchten Ausgaben des Monats in den Kategorien ohne Dauerauftrag, bis heute.',
  },
  /** The list "Variable Ausgaben laut Budget". */
  inForecast: {
    term: 'Im Forecast',
    definition:
      'Das Budget minus die schon gebuchten Ausgaben des Monats. Der Forecast verteilt den Betrag gleichmäßig auf die restlichen Tage.',
  },
  /** The cards of the page "Kennzahlen". */
  savingsRate: {
    term: 'Sparquote',
    definition: 'Der Anteil des Überschusses an den Einnahmen.',
  },
  /** The cards of the page "Kennzahlen". */
  fixedCosts: {
    term: 'Fixkosten',
    definition: 'Der Anteil der Gruppe Fixkosten an den Ausgaben.',
  },
  /** The cards of the page "Kennzahlen". */
  debtFreeIn: {
    term: 'Schuldenfrei in',
    definition: 'Die Zeit, bis alle Schulden bezahlt sind, wenn du jeden Monat den Betrag der Karte zahlst.',
  },
  /** The cards of the page "Kennzahlen". */
  lowestBalance: {
    term: 'Tiefster Kontostand',
    definition: 'Der niedrigste erwartete Stand des Girokontos in den nächsten 6 Monaten.',
  },
} as const satisfies Record<string, Term>;

/** The articles that start a definition. In a tooltip, they are lowercase after the colon. */
const ARTICLES = new Set(['Der', 'Die', 'Das', 'Den', 'Dem', 'Des', 'Ein', 'Eine', 'Einen', 'Einem', 'Einer', 'Eines']);

/**
 * The tooltip text of a term: "<Begriff>: <Definition>" (H-6). An article after the colon starts
 * in lowercase: "Budget: der Betrag, …". Each other first word stays: "Unterschied: Ausgegeben
 * minus Budget." ("Ausgegeben" is a word of the page, V-11).
 */
export function tooltipText({ term, definition }: Term): string {
  const firstWord = definition.split(' ', 1)[0];
  const text = ARTICLES.has(firstWord) ? `${firstWord.toLowerCase()}${definition.slice(firstWord.length)}` : definition;
  return `${term}: ${text}`;
}
