// Demo drafts of a plan for the demo source and the catalog (spec #134). No EUI component.
// The data is invented: no real book data (AGENTS.md).
// Rules: F-1 and F-7 (amounts from format.ts), L-1 ("Jänner"), V-16 (a question has at most 3
// answers, the recommended one first with "(empfohlen)").
import type { PlanDraft, PlanMessage } from '../data/DataSource';
import { formatWholeAmount } from '../format';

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

/**
 * 2 drafts in the order of their names: one waits for Claude after the first message, and one
 * has 6 messages and a question of Claude.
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
