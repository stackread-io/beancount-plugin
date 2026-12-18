# Language standard for all text of this repository

This standard is mandatory. It applies to every text that this repository produces: the UI text
of prototypes and views, the chat answers and messages of the plugin, the documentation, the
skills, the ADRs, the commit messages and the replies to the developer. The design of a view
follows the [design standard](design-standard.md).

The reader is an agent (Claude, Codex or a similar tool) or a person. The text uses ASD-STE100
(Simplified Technical English).

The standard has two parts:

- **This file.** It has the rules for all text tasks: the audiences, voice and tone, the terms,
  the core rules, the anti-patterns, the budget, the rules for developer text and the load matrix.
  Always read all of this file.
- **The modules** in [`dev/language-standard/`](language-standard/). Each module has the full
  text of a group of rules, or a reference such as the glossary. Load the modules that the load matrix names for the task.
  One module is outside this folder: the skill
  [`beancount-voice`](../plugin/skills/beancount-voice/SKILL.md) of the plugin, with the rules
  CH-1 to CH-9 for the voice of Claude. Its full text is the reference.

## 0. How to use this standard

- Find the audience of the text in the [table of audiences](#audiences). It sets the language and
  the rules.
- For UI text: read this file and load the modules that the [load matrix](#load-matrix) names. In
  the plan, list the modules that you loaded.
- Each rule has an identifier, for example `W-22`. Give the identifier when you refer to a rule in
  a plan, a review or a commit message. The identifiers are unique across the language standard
  and the design standard.
- "Must" and "do not" are mandatory. "Prefer" is the default: do not use the alternative without
  a reason.
- If a rule is in conflict with an explicit instruction from the developer, obey the developer.
  Record the conflict in the plan.
- The full text of a rule in a module is the reference. A core rule in this file is a short form.
  If the two do not agree, the module is correct. Report the difference.
- Run `python3 tools/check_ui_standard.py <files>` on each changed UI file. Each finding gives the
  rule and the repair.

## Audiences

| Text | Audience | Language and style | Rules |
| --- | --- | --- | --- |
| UI text: report, workbook, prototypes | End user | German (Austria), voice and tone of this file | Core rules, modules |
| Chat answers of Claude: after a command, after a tool, without a command (UI class K1) | End user | The language of the end user's message, German (Austria) when it is not clear; German (Austria) on a page (CH-6). Voice and tone of this file. | Core rules, [`beancount-voice`](../plugin/skills/beancount-voice/SKILL.md), `text`, `numbers`, `messages` |
| Messages of the MCP tools | Agent | English until spec #12 decides. Claude does not copy them into the chat (CH-7). | [Developer text](#developer-text) |
| `description` in the front matter of a command (`plugin/commands/*.md`), UI class K1 | End user | English until the spec for a multilanguage UI decides | Core rules except CR-1, `text` |
| Body of a command, `plugin/skills/*/SKILL.md`, docstrings of the MCP tools | Agent | English, ASD-STE100 | [Developer text](#developer-text), `write-docs`: text for agents |
| Documentation for end users: `README.md`, `plugin/README.md`, `docs/`, issue forms in `.github/ISSUE_TEMPLATE/` | End user | English. Short sentences, steps as numbered lists. | [Developer text](#developer-text), rules 1 to 4, `write-docs`: end-user branch |
| Documentation for developers: `dev/`, skills, ADRs, `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `THIRD_PARTY_LICENSES.md` | Developer, agent | English, ASD-STE100 | [Developer text](#developer-text), `write-docs`: developer branch |
| Commit messages, PR descriptions, issues | Developer | English, ASD-STE100 | [Developer text](#developer-text) |
| Replies and questions to the developer in the chat | Developer | The language of the developer's message, ASD-STE100 carried over to that language | [Developer text](#developer-text) |

The skill [`write-docs`](../.claude/skills/write-docs/SKILL.md) has the workflow and the rules for
each kind of documentation.

### Target groups

The end user of the plugin is in one of three target groups. Each group uses different words for
the same thing of the book. The [glossary](language-standard/glossary.md) gives the term for each
target group.

| German name | English name | Who it is | What the book is for |
| --- | --- | --- | --- |
| Kleinunternehmen | small business | A sole trader or a small company that keeps its own books. | The book records the income and the expenses of the business for the accounts and the tax return. |
| Private | private | A person or a household that keeps track of its own money. | The book records the money of the household: income, expenses, accounts and budgets. |
| Projektmanager | project manager | A person who is responsible for the budget of a project. | The book records the costs and the income of a project against its budget. |

## Voice and tone

Voice is the character of the text. Tone changes with the situation. The full rules are in
[`text.md`](language-standard/text.md), sections 1 and 2.

- **Conversational.** Speak to the user directly, as a professional person speaks (V-1, V-4).
- **Practical.** Each text has a function. Give help when the user needs it (V-7, V-8).
- **Authentic.** Tell what happens, also when it is bad news. Do not promise more than the
  product does.
- **Calm.** Do not praise, do not dramatize, no exclamation marks (L-9). An error is a fact and a
  next step, not an apology (CR-5).
- **Friendly.** In a chat answer, Claude says "du" to the end user and "ich" for each own action,
  names the next step and does not blame. Friendly is behaviour, not decoration: no praise, no
  exclamation mark, no "bitte", no "leider", no emoji (CH-1).

The voice of Claude in the chat has its own module: the skill
[`beancount-voice`](../plugin/skills/beancount-voice/SKILL.md) (rules CH-1 to CH-9). It is in
`plugin/`, so that the installed plugin holds it. Its full text is the reference.

### Terms

| Term | Meaning in this standard |
| --- | --- |
| UI text | All text that the user can see or hear in the product. This includes labels, titles, messages, help, alt text and accessible names. Chat answers are UI text. Messages of the MCP tools are text for the agent (CH-7). |
| Label | The short text on or next to a control: a button, a tab, a field, a menu item. |
| Title | The heading of a page, a section, a panel, a dialog, a message or a chart. |
| Description | One or more full sentences under a title or a label. |

The terms for design elements (control, panel, toast, tooltip …) are in the
[design standard](design-standard.md#terms).

## Core rules

These are the ultimate requirements for UI text. They apply to every text task, also when you
load no module.

| ID | Core rule | Full text |
| --- | --- | --- |
| **CR-1** | All UI text is German (Austria), in sentence case: "Jänner", "Konto anlegen". Do not mix languages. Exceptions: the term "Forecast" (L-1); a chat answer of Claude in the language of the end user's message (CH-6). | L-1, L-3 |
| **CR-2** | A button or an action has a verb and a noun: "Regel speichern". Do not use "OK", a verb alone or "Neu anlegen". | V-10, W-3, W-34 |
| **CR-3** | Do not use the words of W-22 to W-34, Latin abbreviations or exclamation marks. Do not write "erfolgreich", "bitte", "einfach". | W-22 to W-34, L-9, L-20 |
| **CR-5** | An error message tells the problem, the cause if it helps, and what the user can do. Select the error pattern by the type of error. | E-1 to E-4, E-12 to E-14 |
| **CR-6** | Write amounts as "1.234,56 €", negative values with "−" (U+2212), dates as "07.12.2026". Use one shared format function. | F-1, F-2, F-8, F-13 |
| **CR-12** | A tooltip has fewer than 40 words. Do not put a definition into a title. | H-5, H-6a |

## Anti-patterns

These patterns show that the standard was not applied. Each one is a finding in a review.

| ID | Anti-pattern | Instead | Rule |
| --- | --- | --- | --- |
| **AP-5** | "OK", "Absenden", "Erfolgreich gespeichert!" | "Regel speichern"; toast "Regel gespeichert". | W-33, W-34, L-9 |
| **AP-6** | The account path as label: "Expenses:Food:Groceries". | The short name: "Lebensmittel". | F-12 |
| **AP-7** | Two formats of amounts on one page: "€ 1.234" and "1.234 €". | One shared format function. | F-1, F-13, V-11 |
| **AP-9** | English text or title case in the German UI: "Total Balance", "Neue Buchung Anlegen". | "Saldo", "Buchung anlegen". The term "Forecast" is no finding (L-1). | L-1, L-3 |
| **AP-11** | A definition in the panel header. | A short title and a question-mark icon with a tooltip. | H-6a |

## Budget

| ID | Element | Maximum | Rule |
| --- | --- | --- | --- |
| **BU-9** | Words in a tooltip | 39 | H-5 |
| **BU-10** | Lines of hint text under a field | 2 | H-17 |
| **BU-11** | Paragraphs in a popover | 3 | H-9 |
| **BU-12** | One chat answer of Claude, and a question or a message of Claude on a page (V-17): sentences of running text, words in a sentence, questions. A sentence ends with ".", "?" or ":". Lists, tables and a proposal of V-18 do not count. The skill `beancount-voice` repeats this row. | 5 sentences, 20 words, 1 question | CH-3, CH-4, V-12, T-1 |

## Developer text

These rules apply to all text for developers and agents, and to the replies to the developer.
They follow ASD-STE100. For a reply in a language other than English, apply them to that language.

1. Write short sentences: instructions at most 20 words, descriptions at most 25 words.
2. Write one idea per sentence.
3. Use the active voice. Write instructions in the imperative.
4. Write steps as a numbered list. Write results as a bulleted list.
5. Always use the same word for one thing. A word has only one meaning.
6. Use no filler words, no colloquial language and no figures of speech.
7. Give numbers, names, files and commands exactly.
8. Write short paragraphs of at most six sentences.
9. Write no personal data. The repository is public.

## Load matrix

Always read this file. Then load the modules that the task needs. The UI classes K0 to K3 are in
[`classify.md`](../.claude/skills/develop/classify.md).

| Module | Sections | Rules | Load for |
| --- | --- | --- | --- |
| [`text.md`](language-standard/text.md) | 1 to 5 | V, T, L, W, A | Each task of class K1, K2 or K3 |
| [`numbers.md`](language-standard/numbers.md) | 17 | F | Amounts, numbers, dates, account names. Also class K1. |
| [`messages.md`](language-standard/messages.md) | 8 | E | Input, import, checks, each error message, each warning callout. Also class K1. |
| [`help.md`](language-standard/help.md) | 6 | H | Forms, new terms, settings, syntax |
| [`glossary.md`](language-standard/glossary.md) | Terms of the target groups, words of the tools | — | Each task that writes UI text with a term of the glossary |
| [`beancount-voice`](../plugin/skills/beancount-voice/SKILL.md) | All | CH | Each task of class K1, and each text that Claude writes for the end user |
