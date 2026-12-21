# Plan: Give help and side information in the help patterns of EUI

Status: rough plan (step 4 of `feature-design`). Round 1 of the grilling is open. The plan shows
the recommendation for each open decision. Section 9 holds only the answers of the developer.

## 1. Goal

- End user: a person who keeps a household book and has no knowledge of accounting.
- Time of the end user: a few minutes on a page, some times each month.
- Primary goal: understand a term or a mark of a page without a search and without the chat.
- Secondary goals: find help of one type always at the same place, with the same control.

## 2. Pattern and base

- Pattern: no new pattern. The change adds help to PT-10, PT-12, PT-13, PT-16, PT-17 and PT-19.
- Base in the code:
  - `plugin/ui/src/grid/MonthGrid.tsx` (`TermsPopover`) — adapt: move to its own module, one link
    text.
  - `plugin/ui/src/list/columns.tsx:202` (column option `help`) — reuse for each column term.
  - `plugin/ui/src/list/SyntaxHelp.tsx` — reuse.
  - A module of definitions, for example `plugin/ui/src/help/terms.ts` — build new.
  - `tools/check_ui_standard.py` — adapt: new checks for H rules.
- Data source: none. The definitions are fixed text.

## 3. Layout

One place for each type of help (recommendation, open in Q4 to Q8):

1. Definition of one term: question-mark icon in the primary color after the term, tooltip (H-4).
2. Definitions of 2 or more terms of one table or chart: link "Begriffe anzeigen" with a list
   icon, at the right end of the toolbar or at the upper right of the panel, popover (H-25).
3. Syntax of a search field: button "Suchsyntax anzeigen" under the field, push flyout (H-21).
4. A fact of the data of one chart, table or tree (period, cut date, meaning of a mark): one text
   line directly below the element, `EuiText size="xs" color="subdued"` (new rule).
5. A message that needs attention: callout below the page header (E and ST rules). Not help.

## 4. UI text

| Element | Text (German) | Rule |
| --- | --- | --- |
| Link of the legend of definitions | "Begriffe anzeigen" | H-25, V-11 |
| Title of the popover | "Begriffe" or "Begriffe anzeigen": open, H-26 asks for the words of the link | H-26 |
| Tooltip of a term | "<Begriff>: <Definition>." or "<Begriff>. <Definition>." Fewer than 40 words. | H-5, H-6 |
| Accessible name of the icon | "Erklärung zu <Begriff>" | A-11 |

The definition of each term is written in the first ticket and approved by the developer.

## 5. Rules that apply

| Rule | How the design applies it |
| --- | --- |
| H-4 to H-6 | Tooltip for one term, by the shared helper. |
| H-25 to H-27 | One legend for each table or chart with 2 or more terms. One text for each term. |
| H-21, H-34 | No change of the syntax reference. |
| H-6a, AP-11, C-22 | Open: Q8. |
| H-15, H-24 | Open: Q2. |
| A-11 | No `title` attribute. `EuiToolTip` on a focusable anchor. |
| V-11 | One word for one thing: one link text, one definition for each term. |
| D-17, D-36, D-37 | The color legend of a chart stays. |
| CR-15, IM-1 | The EUI pages of section 10. |
| IM-2 | EUI props only. |

## 6. Budget

| Budget | Value in this design | Maximum |
| --- | --- | --- |
| BU-9 | at most 39 words in each tooltip (the largest today: 28) | 39 |
| BU-10 | at most 2 lines of hint text | 2 |
| BU-11 | not used: no popover with paragraphs | 3 |

## 7. Conflicts and gaps

| Rule or gap | Conflict | Decision of the developer |
| --- | --- | --- |
| H-15 and H-11 | "Escape closes it" against the EUI page: a push flyout does not close on Escape. | open: Q2 |
| H-15, H-24 | Exception "no footer" against EUI: "Add an explicit Close action to the footer". | open: Q2 |
| C-22 and H-6a | The subtitle of a metric card is a definition. | open: Q8 |
| H-27 and the feedback "Use tooltips" | H-27 forbids to distribute the definitions of one table over many tooltips. | Q4: variant B. The developer decides against H-27. The spec changes H-25 to H-27. |
| gap | No rule for a text line under a chart, a table or a tree. | open: Q6 |
| gap | No rule for a focusable anchor, for the `title` attribute and for "inline first". | open: Q3 |
| gap | The glossary has no definition text for the end user. | open: Q5 |
| gap | The load matrix and 6 patterns do not name the module `help`. No check for an H rule. | open: Q9 |

## 8. Prototype

- Needed: yes, UI. After round 1.
- Branch: `proto/2026-12-20-eui-help-patterns`
- Variants: depend on Q4. A: legend "Begriffe anzeigen" on each table with 2 or more terms.
  B: a tooltip at each column header, no legend. Pages for the prototype: "Jahresbericht" (tab
  "Unterschiede") and "Kennzahlen".
- Built on 2026-12-20, before the answers to round 1. The developer asked for the prototype. It
  uses the recommendations of round 1 as assumptions, not as decisions.
- URLs (dev server `npm run dev` in `plugin/ui`):
  - `http://localhost:5173/?variant=A#bericht/unterschiede` and `?variant=B`: `a-unterschiede.png`,
    `b-unterschiede.png`
  - `http://localhost:5173/?variant=A#bericht/prognose/variabel/6` and `?variant=B`:
    `a-forecast-variabel.png`, `b-forecast-variabel.png`
  - `http://localhost:5173/?variant=A#bericht/prognose/zahlungen/6`: a table with one term has a
    tooltip in both variants, `ab-forecast-zahlungen.png`
  - `http://localhost:5173/?variant=A#berichte/kennzahlen`: `a-kennzahlen.png`
- Code of the prototype: `plugin/ui/src/help/terms.tsx` (one definition for each term, the
  variant, the switch bar), `terms` of `ListConfig`, `MetricGrid.tsx`, `DifferencesTab.tsx`,
  `ForecastTab.tsx`, `monthGrid.ts` (link text).
- Check: `tsc --noEmit` passes. No console error on the 6 URLs. No horizontal overflow.
  `tools/check_ui_standard.py` gives 0 findings on the 8 changed files. The screenshot tool of the
  config did not start: the Chromium of the Playwright version of `plugin/ui` is not installed in
  the cloud session. The screenshots come from the pre-installed Playwright.
- Defects seen in the screenshots:
  1. The title of the popover is "Begriffe anzeigen" (H-26: the words of the link). It reads as
     an action. Open: title "Begriffe".
  2. The popover of `TermsPopover` is narrow at the right edge of the page: 3 to 6 words in a
     line.
  3. Variant B on "Kennzahlen" does not exist: a card is a chart of `@elastic/charts`, and its
     title takes no icon. Only the legend of the row is possible there.
  4. Variant B gives 3 icons in one header row beside the sort icons ("Unterschiede").

## 9. Decisions

Filled in step 5 (grilling) and step 6 (selected variant).

| # | Question | Answer | Rules |
| --- | --- | --- | --- |
| Q4 | "Begriffe anzeigen" (A) or a tooltip at each column title (B)? | B, approved on 2026-12-21 after the prototype: each column title with a term has a question-mark icon in the primary color with a tooltip. The table has no link "Begriffe anzeigen". The decision is against the recommendation and against H-27 as it is today: H-27 changes (section 0 of the standards). | H-4 to H-6, H-25 to H-27 |
| Q10 | How do the cards of "Kennzahlen" get help? A card title takes no icon. | Each row of cards has the link "Begriffe anzeigen" at the upper right, with a popover. H-25 stays for an element whose titles take no icon. | H-25, H-26 |
| Q11 | Do the links "Begriffe" (year grid) and "Begriffe anzeigen" ("Übersicht", "Forecast") go away? | Yes. Each column title of these tables gets a tooltip. The terms of the view buttons of the year grid get a tooltip at the column of the year sum. | H-4, V-11 |
| Q1 | Scope | The spec changes the standard, the checker and each page with a deviation. Tickets: the standard with the definitions, the checker, one ticket for each page group. | — |
| Q2 | Differences to EUI in H-15 and H-24 | Keep the exception "no footer" with its reason (ADR 0014). Correct the sentence about Escape after a test of the flyout. | H-11, H-15, H-24 |
| Q3 | New rules from the EUI tooltip page | Two rules: a tooltip has an anchor that the keyboard reaches; no HTML `title` attribute as a tooltip. The rule "an icon with a tooltip is the last resort" is not added: Q4 is against it. | H-4, A-11 |
| Q5 | Source of the definitions | One module `plugin/ui/src/help/terms.ts` holds one German definition for each term. Each tooltip and each legend reads it. The glossary links to it. The developer approves the texts in the first ticket. | V-11 |
| Q6 | Text line under a chart, a table or a tree | New rule: one line directly below the element, `EuiText size="xs" color="subdued"`, at most 2 sentences, only facts of the data (period, cut date, meaning of a mark). | gap |
| Q7 | Callouts | No callout changes. `help.md` gets one sentence: a callout holds no definition. Spec #457 decides about the banner of the last booking. | E, ST |
| Q8 | Definitions in descriptions | H-6a covers only titles and panel headers. One sentence of description under a page title and the subtitle of C-22 are allowed. | H-6a, C-22, AP-11 |
| Q9 | Prevention and overlap | The load matrix loads `help` for each table, chart and metric with a term, and PT-1, PT-4, PT-9, PT-12, PT-17 and PT-19 name it. The checker gets 4 checks: a tooltip of 40 words or more, a `title` attribute, a help icon outside the shared helper, a hint text of more than 2 sentences. This spec owns `help.md` and the help components; the specs #451, #453, #454, #457, #458 and #459 proceed and use them. | H-5, H-17, BU-9, BU-10 |

The developer accepted Q1 to Q3 and Q5 to Q11 on 2026-12-21 with "Accept all ten". The frontier
is empty.

## 10. EUI pages

Paths are under `https://eui.elastic.co/docs/`. Read on 2026-12-20.

| Component | EUI page | Props used | "Do" and "Don't" items |
| --- | --- | --- | --- |
| Help content | `patterns/help-content/` | — | Icon in the primary color directly after the term. Fewer than 40 words. Legend: "explicit text link", popover, title with the words of the link. |
| `EuiToolTip`, `EuiIconTip` | `components/display/tooltip/` | `content`, `position`; `EuiIconTip`: `type="question"`, `color="primary"`, `aria-label` | "Put only plain text in tooltips." "Tooltips must be anchored to focusable elements." "Always prefer EuiToolTip over the HTML title attribute." `EuiIconTip` "as a last resort". |
| `EuiPopover` | `components/containers/popover/` | `button`, `isOpen`, `closePopover`, `EuiPopoverTitle` | "Popovers must not be activated by hover or focus events". |
| `EuiDescriptionList` | `components/display/description-list/` | `listItems` | — |
| `EuiFlyout` | `components/containers/flyout/` | `type="push"` | A push flyout does not close on Escape. |
| `EuiCallOut` | `components/display/callout/` | `title`, `size="s"` | "Minimize the number of callouts per page." "Always provide a title for the callout." |
| `EuiFormRow` | `components/forms/layouts/row/`, `components/forms/layouts/usage` | `helpText` | "Keep the hint text short, maximum two sentences long." |
