# ADR 0018: One voice for Claude in the plugin, in the skill beancount-voice

Status: accepted, 2026-12-17. Spec #129, ticket #300.

## Context

Spec #129, step 0 of the user journey: "Claude's tone is friendly, patient, clear and concise,
with plain words." UI class K1: only text that the end user reads changes (chat answer, text that
Claude writes for a page).

Before the change, three commands had their own short tone note ("Keep it brief and friendly",
"Keep it concise", "Keep it short"). The skill `debt-plan` and the command `inbox.md` had their
own voice rules. The language standard had the voice "conversational, practical, authentic,
calm", but no rule for "friendly" and "patient", no budget for a chat answer and no plain word
for the technical words of the tools. The installed plugin holds only `plugin/`, so a command
cannot read `dev/language-standard.md` at run time.

## Decision

- One home: the skill `plugin/skills/beancount-voice/SKILL.md`. It is a module of the language
  standard; the load matrix of `dev/language-standard.md` links to it. Each command and each
  other skill of the plugin ends with one pointer line to it (Q5, Q12, Q18).
- New rules CH-1 to CH-9 and the budget BU-12 (plan, section 5a). BU-12 is in the table
  "Budget" of the core; `tests/test_design_docs.py` reads the skill as a module (Q23):
  - Friendly is behaviour, not decoration: "du" and "ich" (never "wir"), the next step, no
    blame. L-9, W-31 stay; no praise, no emoji, no "leider"; "Entschuldigung" only for E-10
    (Q1, Q21, Q22).
  - Patient: other words, then one example, then the recommended option. At most one question in
    each answer (Q2).
  - Shape: the result first, details when needed, one next step (Q19).
  - BU-12: 5 sentences of running text, 20 words in a sentence, at most 1 question. Lists, tables and a
    proposal of V-18 do not count (Q3, Q16).
  - A table "Words of the tools" in `glossary.md` gives a plain German word for 15 technical
    words (Q9, Q27).
  - Language: the end user's language in the chat, German (Austria) on a page; section 17 in
    each language; "Buch" before the target group is known (Q6, Q17, Q25, Q26).
  - Names of folders and files in German quotation marks, a path in code format only to copy
    (CH-9, Q24).
  - Tone: T-1 and T-2 only (Q10). Claude never copies a tool message (Q7).
- Good and bad examples for 5 kinds: question, choice, result, error, and "did not
  understand" with one example for each of the 3 attempts (Q11, review R4).
- A test in `tests/` checks the pointers, the absence of tone notes, the link in the load matrix
  and the good examples (Q13).
- `SERVER_INSTRUCTIONS` names the skill for a chat without a command (Q8).

## Alternatives

- The rules in `dev/language-standard/` only: not available at run time in the installed plugin.
- The rules in each command: the state before the change; the texts drift apart (R4).
- The rules in `SERVER_INSTRUCTIONS` only: their delivery to the model in Cowork is not verified.
- "Friendly" as tone T-3 with exclamation marks and praise: in conflict with the voice "calm"
  (L-9) and the reference of EUI, where "friendly" is the direct address.
- A change of `tools/check_ui_standard.py` for `.md` files: the command bodies are English text
  for the agent; the checker would report the agent text.

## Consequences

- Ticket 1 (#300) writes the skill, the links of the language standard (voice, tone table, BU-12,
  load matrix, audiences), the glossary table, the change of `tests/test_design_docs.py` (prefix
  `CH`, the skill as a module) and this ADR.
- Ticket 2 (#301) adds the pointer to the 8 commands and to the skills `beancount-accounting` and
  `debt-plan`, removes their tone notes, adds the sentence to `SERVER_INSTRUCTIONS`, adds the
  test and updates `plugin/README.md`.
- Accepted conflicts: CH-1 permits "ich" (exception to V-2, V-3 and E-11). CH-6 lets a chat answer be
  in a language other than German (exception to CR-1 and L-1 for chat answers, until spec #12).
- The tool messages stay English (assumption A2 of spec #48) until spec #12.
- Spec #130 builds the texts of `/beancount:init` on these rules and merges after #129.

## Sources

- Prototype and run folder: branch `proto/2026-12-13-voice-of-claude`, folder
  `dev/design/runs/2026-12-13-voice-of-claude/`. No prototype: K1. The plan of the run folder has
  the decisions Q1 to Q27 and the examples; its review has the findings R1 to R21.
- References: section "Voice of a chat assistant" in `dev/design/references.md` (EUI writing
  guidelines, Google conversation design, Alexa design guide, GOV.UK clear language, Claude Code
  plugin components).
