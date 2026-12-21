# Review: Give help and side information in the help patterns of EUI

## 1. Automatic check

Command: `python3 tools/check_ui_standard.py plugin/ui/src/help/terms.tsx plugin/ui/src/app/App.tsx plugin/ui/src/list/ListTable.tsx plugin/ui/src/list/types.ts plugin/ui/src/report/DifferencesTab.tsx plugin/ui/src/report/ForecastTab.tsx plugin/ui/src/report/monthGrid.ts plugin/ui/src/kennzahlen/MetricGrid.tsx`
Result: no findings ("0 finding(s) in 8 file(s)."). `tsc --noEmit` passes.

## 2. Checklist

**Classification and context**

- [x] Is the UI class correct? Yes: K2, new help elements in existing views.
- [x] Did you load each module that the load matrix names? Yes: `brief.md`. The matrix did not
  name `help` for a table or a metric. The run loaded it. Q9 closes this gap.
- [x] Does the design use the pattern and the base from the plan? Yes: the column option `help`
  and `TermsPopover`.

**Text (CR-1 to CR-3, CR-6)**

- [x] Is all UI text German (Austria), in sentence case? Yes, after the repair of R8.
- [x] Does each button have a verb and a noun? Yes: "Begriffe anzeigen".
- [x] Are amounts, dates and account names in the format of section 17? Not applicable: the design
  adds no amount.

**Structure**

- [x] Is the view within the budget? Yes: the largest tooltip has 22 words (BU-9).
- [x] Is no anti-pattern present? Yes.
- [x] Does each area that can be empty have an empty state? Not applicable: no new area.
- [x] Is there one primary action for each group? Not applicable: no new button group.
- [x] Does the code use each EUI component as its page shows? Yes: `nameTooltip` of the basic
  table, `EuiPopover` with `EuiPopoverTitle`, `EuiBottomBar` for the switch bar.
- [x] EUI props instead of custom CSS? Yes: no new `style` or `css`.

**Charts and tables**

- [x] Chart title, accessible name: not applicable, no chart changes.
- [x] Amounts right-aligned: not applicable, no column changes its values.

**Errors and flows**

- [x] Not applicable: no error and no flow.

**Render and look**

- [x] Did you look at the screenshot of each variant? Yes: 6 screenshots.

## 3. Review with a fresh context

| # | File and line or screenshot | Rule | Finding | Repair | Status |
| --- | --- | --- | --- | --- | --- |
| R1 | `plugin/ui/src/help/terms.tsx`, `a-kennzahlen.png` | V-11, V-15 | "Fixkosten" was defined as a kind of expense. The card shows a share. | "Der Anteil der Gruppe Fixkosten an den Ausgaben." | repaired |
| R2 | `terms.tsx` | V-15 | "Tiefster Kontostand": "bis zum Jahresende" was wrong. The value covers the next 6 months. | "… in den nächsten 6 Monaten." | repaired |
| R3 | `plugin/ui/src/report/ForecastTab.tsx`, `b-forecast-variabel.png` | V-11, V-15 | "Budget" in "Variable Ausgaben laut Budget" is a sum of budgets, not the budget of one category. | A second definition for this table. | repaired. The spec lists both definitions. |
| R4 | `terms.tsx` | H-6, V-15 | "variable Ausgaben" is a special term in the definition of "Schon ausgegeben". | "… in den Kategorien ohne Dauerauftrag, bis heute." | repaired |
| R5 | `terms.tsx` | V-15, V-6 | "der übliche Monat" is jargon in "Schuldenfrei in". | "… wenn du jeden Monat den Betrag der Karte zahlst." | repaired |
| R6 | `terms.tsx`, `b-unterschiede.png` | H-6, H-3 | "Unterschied" was a formula only, without the meaning of the sign. | Add "Ein Betrag mit „+“ liegt über dem Budget." | repaired. The column title stays "Unterschied": the title of the list names the budget. |
| R7 | `terms.tsx`, `plugin/ui/src/kennzahlen/MetricGrid.tsx` | V-8 | The legend repeated the subtitle of the cards "Nettovermögen" and "Überschuss". | No entry for a term that the subtitle defines. A row without an entry has no link. | repaired |
| R8 | `terms.tsx` (`tooltipOf`) | L-3 | A capital article after the colon: "Budget: Der Betrag …". | Lowercase article after the colon. | repaired |
| R9 | `terms.tsx`, `ab-forecast-zahlungen.png` | H-3 | "Kontostand danach" is empty for a paid payment. The tooltip did not tell why. | Add "Eine bezahlte Zahlung hat keinen Wert." | repaired |
| R10 | `plugin/ui/src/list/columns.tsx:200-202` | A-2 | Each help icon has the accessible name "Erklärung". | The name "Erklärung zu <Begriff>" for each column. | exception in the prototype: the build does it (ticket of the helper). |

The screenshots show the state before the repairs R1 to R9: only text changed.

## Gaps in the standard

The first ticket of the spec closes these gaps in `dev/language-standard/help.md`.

- H-6 demands full punctuation in a tooltip. L-12 forbids a period after a list item that is not
  a full sentence. One text for a tooltip and a legend cannot follow both. Proposal: each
  definition ends with a period, in a tooltip and in a legend.
- H-26: the link "Begriffe anzeigen" gives the popover title "Begriffe anzeigen", a title with a
  verb. Proposal: the title is the noun of the link, "Begriffe".
- H-4 and PG-5 say nothing about a sortable column. EUI then draws the icon inside the sort
  button, and the tooltip is on the whole button. Proposal: the rule names this behaviour and the
  accessible name.
- No rule says how a metric card gives a definition (Q10 decides: the legend of the row).
- No rule covers a term with a different meaning in two tables (R3). Proposal: one definition for
  each meaning, and the definition names the difference.
- No rule says which terms need a definition. Proposal: each term of a column title, a card title
  or a chart legend that is not a word of everyday language.

## Render and look

- Screenshots: `a-unterschiede.png`, `b-unterschiede.png`, `a-forecast-variabel.png`,
  `b-forecast-variabel.png`, `ab-forecast-zahlungen.png`, `a-kennzahlen.png` in this folder.
- Defects found: the popover title reads as an action; the popover is narrow at the right edge;
  variant B gives 3 icons beside the sort icons in one header row; variant B is not possible on
  the cards of "Kennzahlen". Details: `plan.md`, section 8.
- The screenshot tool of the config did not start in the cloud session: the Chromium of the
  Playwright version of `plugin/ui` is not installed. The screenshots come from the pre-installed
  Playwright.
