# Plan: Show the budget status only when the end user knows its budget

Rough plan before the grilling. The grilling can change each part.

## 1. Goal

- End user: a person of the target group "Private" who looks at the page "Budget › Übersicht".
- Time of the end user: some seconds for each visit, some visits in a week.
- Primary goal: see which categories are over the budget that the end user approved.
- Secondary goals: know where a budget value comes from; see the booked amounts without a budget.

## 2. Pattern and base

- Pattern: PT-16 (grouped table for a period), PT-0 for the logic of `report_book`.
- Base in the code: `plugin/mcp/beancount_mcp/reportbook.py` (`average_budget`) — adapt;
  `plugin/ui/src/budget/OverviewPage.tsx`, `overview.ts`, `model.ts` — reuse the state without
  budget months (ticket #206), adapt the text of the source.
- Data source: the tool `report_book` (`categories[].budget`) and the tool `active_plan`.

## 3. Layout

No new layout. Variant A, the recommendation:

1. `report_book` gives a budget only from `custom "plan"` entries. It gives no average budget.
2. "Übersicht" without budget months shows the existing state: the booked amounts only, and the
   callout "Kein Plan aktiv" with the link "Plan erstellen", or "Dein Plan gilt ab (Monat)".
3. "Übersicht" with budget months tells the source of the budget in one place (Q5).

Variant B: keep the average budget, and tell its source: "Budget: Durchschnitt (year)". The
status stays.

Variant C: keep the average as its own column "Durchschnitt (year)" without a status.

## 4. UI text

| Element | Text (German) | Rule |
| --- | --- | --- |
| Callout without a plan (exists) | "Kein Plan aktiv" / "Ohne Plan zeigt die Übersicht nur die gebuchten Beträge. Plan erstellen" | ST-2, A-4 |
| Callout before the plan (exists) | "Dein Plan gilt ab Jänner 2027" / "Für (period) hat das Haushaltsbuch kein Budget. Die Übersicht zeigt hier nur die gebuchten Beträge." | F-10 |
| Term "Budget" in "Begriffe anzeigen" (proposal) | "Der Betrag, den dein freigegebener Plan für die Kategorie im Zeitraum vorsieht. Der laufende Monat zählt mit seinem ganzen Budget." | H-26, H-27 |
| Source of the budget (proposal, Q5) | "Budget aus deinem Plan „(name)“, freigegeben am 13. Dezember 2026. Aktiven Plan ansehen" | F-8, A-4, V-8 |

## 5. Rules that apply

| Rule | How the design applies it |
| --- | --- |
| V-11 | One meaning of "Budget" on each page: the amounts of a plan that the end user approved. |
| Glossary, "Freigabe" | "The way to a goal becomes the budget of the book." No other source makes a budget. |
| HS-3 | A warning status gives the next step. "Über Budget" needs a budget that the end user knows. |
| ST-1, ST-2 | The state without a budget tells the situation and gives the action "Plan erstellen". |
| H-25 to H-27 | The definition of "Budget" stays in the one list of terms. |
| F-11 | The text line of the budget months stays when only some months have a budget. |
| A-4, CR-2 | A link tells what it opens: "Aktiven Plan ansehen", "Plan erstellen". |
| AP-1 | No metric row. |

## 6. Budget

| Budget | Value in this design | Maximum |
| --- | --- | --- |
| BU-4 | 0 primary actions in the page header | 1 |

## 7. Conflicts and gaps

| Rule or gap | Conflict | Decision of the developer |
| --- | --- | --- |
| ADR 0014, V5 | "The budget of a month is the budget entries of the book, whichever plan wrote them." It does not cover a budget that `report_book` calculates. | open (Q1) |
| gap | The standards have no rule for the source of a calculated value of the book. | open (Q1, Q5) |

## 8. Prototype

- Needed: yes, UI. The developer asked for a prototype for the approval (2026-12-20), before the
  answers to round 1. The prototype assumes the recommendations of Q1 to Q5.
- Branch: `proto/2026-12-20-budget-status-source`
- Place: `plugin/ui/src/budget/OverviewPage.tsx` (`ProtoOverview`), only in the dev server, with
  the demo household. URL: `http://localhost:5173/?plan=<state>&variant=<variant>#budget/uebersicht`.
- States (`plan`):
  - `mit`: the budget comes from an approved plan. The page tells the source (variants).
  - `ohne`: no plan and no average budget (Q1). The page shows the booked amounts and the callout
    "Kein Plan aktiv". Each element of this state exists today.
  - `heute`: the page of today for the comparison: a budget and a status without a plan.
- Variants of the source text (`variant`, only with `plan=mit`). In each variant, the term
  "Budget" of "Begriffe anzeigen" names the approved plan.
  - A: a block "Dein Budget kommt aus deinem aktiven Plan" directly below the page header, on the
    model of the block of "Forecast" (V26), with the link "Aktiven Plan ansehen".
  - B: one text line under the tables: "Budget aus deinem Plan „(name)“, freigegeben am
    (date). Aktiven Plan ansehen".
  - C: no new element. Only the term "Budget" names the plan and the date of the approval.
- Screenshots: `screenshots/` (1440 px, light mode, demo data).
- Check: type check passed, UI checker 0 findings, no console error, no horizontal overflow.
  The tool `tools/ui_look.mjs` did not start in the cloud session (the Chromium of the project
  version of Playwright is not installed). A script with the same browser engine took the
  screenshots.
- Defects seen:
  - A: the block is about 150 px high and moves the chart down. It repeats on each visit.
  - C: the end user sees the source only after a click on "Begriffe anzeigen".
  - Each variant: the name of the plan comes from `active_plan`. Budget months before the first
    month of that plan can come from an older plan (Q3). The build must name only what is true.

## 9. Decisions

Filled in step 5 (grilling) and step 6 (selected variant).

| # | Question | Answer | Rules |
| --- | --- | --- | --- |
| Q1 | Source of truth of the budget | open | V-11 |
| Q2 | Scope: each page that reads `report_book` | open | V-11 |
| Q3 | `plan` entries without an active plan | open | ADR 0014 V5 |
| Q4 | End or delete a plan | open | — |
| Q5 | Text that tells the source of the budget | Variant A of the prototype (developer, 2026-12-21): a block "Dein Budget kommt aus deinem aktiven Plan" directly below the page header, with the plan, the date of the approval, the first month and the link "Aktiven Plan ansehen". The term "Budget" of "Begriffe anzeigen" names the approved plan. I recommended variant B: the developer decided A. | V26 of ADR 0014, H-27, A-4 |
| Q6 | UI class | K2: a new block in an existing view. The prototype exists. | `classify.md` |
| Q7 | Overlap with #450, #454, #457 | open | `spec.md` |

## 10. EUI pages

| Component | EUI page | Props used | "Do" and "Don't" items |
| --- | --- | --- | --- |
| `EuiCallOut` (exists) | `components/display/callout/` | `title`, `iconType`, `text` | Read again before the build. |
| `EuiLink` (exists) | `components/navigation/link/` | `href` | Read again before the build. |
