// The pages of the app "Haushaltsbuch" that a later spec builds (spec #131, R9; specs #132 to
// #136). No EUI component: a typed configuration for PlannedPage, one entry for each hash.
// Rules: ST-1 and CR-10 (title, 2 sentences, an action if possible), ST-2 row "Action only in the
// chat" (no button; sentence 2 tells what the user does in the chat), L-22 (a slash command is
// inside the sentence, in code format), L-11 (each sentence ends with a period), V-1 ("du"),
// V-11 and the glossary (the words of the target group "Private").

/** A slash command inside a sentence. PlannedPage shows it in code format (L-22). */
export interface CommandPart {
  command: string;
}

/** One full sentence: text, and a slash command where the sentence names one. */
export type Sentence = ReadonlyArray<string | CommandPart>;

export interface PlannedPageConfig {
  /** Sentence 1: what the page shows. Sentence 2: what the user does until the page exists. */
  sentences: readonly [Sentence, Sentence];
  /**
   * The hash of the tab of the page "Jahresbericht" that shows these values today. The empty
   * state has the action that opens it. Not set: only the chat has the action, so the empty state
   * has no button (ST-2).
   */
  reportHash?: string;
}

/** The empty state of each hash of the side menu whose page a later spec builds. */
export const plannedPages: Readonly<Record<string, PlannedPageConfig>> = {
  '#budget/uebersicht': {
    sentences: [
      ['Diese Seite zeigt Budget, Ausgegeben und Unterschied zum Budget je Kategorie.'],
      ['Bis dahin zeigt der Jahresbericht diese Werte.'],
    ],
    reportHash: '#bericht/unterschiede',
  },
  '#budget/prognose': {
    sentences: [
      ['Diese Seite zeigt, wie sich die Konten entwickeln.'],
      ['Bis dahin zeigt der Jahresbericht die Prognose.'],
    ],
    reportHash: '#bericht/prognose',
  },
  '#konten/kontenplan': {
    sentences: [
      ['Diese Seite zeigt alle Konten mit ihrem Saldo.'],
      ['Bis dahin zeigst du die Konten im Chat mit ', { command: '/beancount:status' }, ' an.'],
    ],
  },
  '#konten/ereignisse': {
    sentences: [
      ['Diese Seite zeigt die Ereignisse des Haushaltsbuchs.'],
      ['Bis dahin fragst du im Chat nach den Ereignissen.'],
    ],
  },
  '#plan/neu': {
    sentences: [
      ['Auf dieser Seite legst du einen Plan für ein Ziel an.'],
      ['Bis dahin beschreibst du das Ziel im Chat.'],
    ],
  },
  '#plan/aktiv': {
    sentences: [
      ['Diese Seite zeigt den aktiven Plan.'],
      ['Bis dahin fragst du im Chat nach dem Plan.'],
    ],
  },
  '#einstellungen/allgemein': {
    sentences: [
      ['Diese Seite zeigt Name und Ort des Haushaltsbuchs.'],
      ['Bis dahin zeigst du den Ort im Chat mit ', { command: '/beancount:location' }, ' an.'],
    ],
  },
  '#einstellungen/dauerauftraege': {
    sentences: [
      ['Diese Seite zeigt die Daueraufträge des Haushaltsbuchs.'],
      ['Bis dahin fragst du im Chat nach den Daueraufträgen.'],
    ],
  },
};

/** The text of a sentence without its format, for example for a test or an accessible name. */
export function sentenceText(sentence: Sentence): string {
  return sentence.map((part) => (typeof part === 'string' ? part : part.command)).join('');
}
