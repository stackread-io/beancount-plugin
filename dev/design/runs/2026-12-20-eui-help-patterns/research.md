# Research: Give help and side information in the help patterns of EUI

All facts are from `origin/main` at `a04a6a2` and from the EUI pages, read on 2026-12-20 with a
browser (Playwright). Paths of the code are relative to `plugin/ui/src/`.

| Question | What exists (file, branch, tool or URL) | Decision | Reason |
| --- | --- | --- | --- |
| Does `help.md` differ from the EUI page "Help content"? | The page names 3 principles and 8 mechanisms. H-1 to H-27 cover each one. 3 differences, see "Differences". | adapt | The standard is current. Only 3 sentences differ. |
| Is "Begriffe anzeigen" an EUI pattern? | `TermsPopover` in `grid/MonthGrid.tsx:294-316`: text link with a list icon, popover, definition list. This is the EUI mechanism "Legends for graphs and tables" (H-25, H-26). | reuse | The mechanism is correct. The text is not: 2 link texts, 3 definitions of "Budget". |
| Where is the tooltip for a short definition? | The column option `help` in `list/columns.tsx:202` (question icon, primary color). 2 columns use it. `plan/ProposalView.tsx:202` builds its own. | reuse | One helper exists. Most terms do not use it. |
| Where does the UI not follow the standard? | See "Deviations". | adapt | — |
| Which terms have no help? | See "Terms without help". | build new | — |
| Where does the text of a definition come from? | `dev/language-standard/glossary.md` maps a thing of the book to the German term. It has no German definition text for the end user. The texts are in `budget/overview.ts:51-71`, `:273-285` and `report/monthGrid.ts:139-149`. | build new | No single source. "Budget" has 3 texts. |
| Why did the checks not find the deviations? | See "Causes". | adapt | — |
| Which legend has a chart of "Jahresbericht"? | Each chart has the color legend `TimeLegend` (`chart/TimeChart.tsx:732-785`, D-17, D-37). No chart has a legend of definitions. EUI has no rule for definitions in a chart legend. | reuse | The color legend follows D-17. |

## Differences between `help.md` and EUI

1. H-15, H-24: EUI says "Add an explicit Close action to the footer". The exception "no footer"
   is a rule of this repository (ADR 0014).
2. H-15 says "Escape closes it". The EUI flyout page says that a push flyout does "not close on
   Escape keypress". H-11 prefers push. The two rules are in conflict.
3. H-6 "no bold text, no lists, no code" is stricter than EUI. EUI says only that rich formatting
   shows that the text is not a simple definition.

Rules of the EUI tooltip page that `help.md` does not have:

- "Tooltips must be anchored to focusable elements." H-4 names only the pointer.
- "Always prefer EuiToolTip over the HTML title attribute."
- "When possible, surface explanations inline within the UI, and only hide them behind a
  EuiIconTip as a last resort."
- "Tooltips provide short, non-essential, contextual information."

Rules of `help.md` without an EUI source: H-6a, H-10a to H-10d, H-15a, H-20a to H-20c, the layout
of H-23, the toolbar position of H-25, H-27, H-28 to H-34.

EUI on callouts: "used to display important messages directly related to content on the page",
"Minimize the number of callouts per page." EUI has no rule for a text line under a chart or a
table.

## Deviations

| Page | Place | Deviation | Rule |
| --- | --- | --- | --- |
| Jahresbericht, Übersicht, Forecast | `grid/MonthGrid.tsx`, `budget/overview.ts`, `report/monthGrid.ts:139-149` | Link text "Begriffe" and "Begriffe anzeigen". 3 definitions of "Budget". The view "Unterschied" has no entry. | V-11, H-27 |
| Plan | `plan/ProposalView.tsx:202` | Help icon without the primary color, own API. | H-4 |
| Plan, Kontenplan | `plan/ProposalView.tsx:221`, `:349`, `:374`, `tree/accountToken.tsx:68` | HTML `title` attribute as tooltip: no keyboard access. | A-11, EUI tooltip page |
| Neuer Plan | `plan/PlanChat.tsx:62-63` | Hint text with 3 sentences. It mixes a limit, a disclaimer and an instruction. | H-17, H-10a |
| Jahresbericht (Unterschiede), Journal | `report/differenceText.ts:14`, `konten/entryList.ts:146` | Tooltip of a status does not start with the term. | H-6 |
| Ereignisse, Regeln, Plan | `konten/EreignissePage.tsx:58`, `app/regeln.ts:86`, `plan/PlanPages.tsx:146` | The description of the page is a definition. | H-6a (reading of the review of spec #136) |
| Kennzahlen | `kennzahlen/keyFigures.ts:249`, `:297` | The subtitle of a card is a definition. C-22 asks for it. | conflict C-22 and H-6a |
| Header | `frame/AppFrame.tsx:413` | Link to external docs. | H-15a, accepted in ADR 0010 |
| All charts, grids and trees | `chart/TimeChart.tsx:788-820`, `grid/MonthGrid.tsx:585-591`, `tree/TreeTable.tsx:389-395`, `plan/ProposalView.tsx:242-250` | Text line under the element in 3 forms: `xs` not subdued, `xs` subdued, `s` subdued. | gap: no H rule |

No tooltip has 40 words or more. No tooltip has formatting. No page has a popover behind an
information icon (H-7).

## Terms without help

| Page | Terms |
| --- | --- |
| Jahresbericht, lists "Unterschiede zum Budget", "Kommende Zahlungen", "Variable Ausgaben laut Budget" | Budget, Ausgegeben, Unterschied, Kontostand danach, Schon ausgegeben, variabel |
| Jahresbericht, charts | Erwartet bis Monatsende, Überziehungsrahmen, Erwartet |
| Kennzahlen | Sparquote, Fixkosten, Überschuss, Schuldenfrei in, Erwarteter Überschuss bis Jahresende, Tiefster Kontostand |
| Kontenplan | Saldo |
| Plan | Zinssatz, Mindestrate, Durchschnitt, Zinsen im Plan |
| Regeln, Daueraufträge | Muster, Art, Wiederholung |

## Causes

1. The load matrix of `dev/language-standard.md` loads `help.md` only for "Forms, new terms,
   settings, syntax". PT-1, PT-4, PT-9, PT-12, PT-17 and PT-19 of `dev/design/patterns.md` do not
   name the module. A design of "Jahresbericht", "Kennzahlen" or "Kontenplan" passes each gate
   without H-1 to H-34.
2. `tools/check_ui_standard.py` checks no H rule, and not CR-12, AP-11, BU-9, BU-10 or BU-11.
   Only 2 unit tests count the words of a tooltip.
3. `.claude/skills/feature-design/review.md` names no H rule. Of 8 ADRs of pages, only ADR 0015
   has its list of loaded modules on `main`.

## EUI pages read (CR-15)

| Component | Path under `https://eui.elastic.co/docs/` | Props and items that the design uses |
| --- | --- | --- |
| Help content | `patterns/help-content/` | Icons `question`, `info`, `documentation`, `listBullet`, each in the primary color. |
| `EuiToolTip`, `EuiIconTip` | `components/display/tooltip/` | Plain text. Focusable anchor, or `tabIndex={0}`. `EuiIconTip`: `type="question"`, `color="primary"`, `aria-label`. No `title` attribute. |
| `EuiPopover` | `components/containers/popover/` | Opens on click, not on hover. Anchor accepts keyboard focus. |
| `EuiFlyout` | `components/containers/flyout/` | `type="push"`. A push flyout does not close on Escape. |
| `EuiCallOut` | `components/display/callout/` | Always a title. Few callouts on a page. Size `s` for a permanent callout. |
| `EuiFormRow` | `components/forms/layouts/row/`, `components/forms/layouts/usage` | `helpText`: "maximum two sentences". |

## New references

The first ticket adds these entries to `dev/design/references.md`.

- https://eui.elastic.co/docs/patterns/help-content/, read 2026-12-20: 8 mechanisms. H-1 to H-27
  cover each one. 3 differences (see above).
- https://eui.elastic.co/docs/components/display/tooltip/, read 2026-12-20: focusable anchor, no
  `title` attribute, `EuiIconTip` only as the last resort.
- https://eui.elastic.co/docs/components/containers/flyout/, read 2026-12-20: a push flyout does
  not close on Escape.
