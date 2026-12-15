# Review: Settings shows the book, the rules and the schedules

Spec #136. Selected variant: "Allgemein" A. Date: 2026-12-14.

## 1. Automatic check

Command: `python3 tools/check_ui_standard.py plugin/ui/src/proto/settings/*.tsx
plugin/ui/src/app/regeln.ts plugin/ui/src/list/ListPage.tsx plugin/ui/src/list/columns.tsx
plugin/ui/src/app/App.tsx plugin/ui/src/app/planned.ts`
Result: no findings (before and after the repairs of section 3).

## 2. Checklist

**Classification and context**

- [x] UI class correct: yes, K3 (2 new pages, 1 changed page).
- [x] Each module of the load matrices loaded: yes, `brief.md`.
- [x] Pattern and base from the plan: yes, PT-10, PT-4, PT-11; `ListPage`, `forecast.ts`; PT-15 new.

**Text (CR-1 to CR-3, CR-6)**

- [x] German (Austria), sentence case: yes.
- [x] Each button has a verb and a noun: not applicable, the pages have no button. The icon
  button "Pfad kopieren" has its name in the tooltip (A-11).
- [x] Amounts, dates, account names in the format of section 17: yes, after R11 (one date format
  in the description list).

**Structure**

- [x] Within the budget: yes, 0 primary actions, 0 metrics, 0 tabs, 0 row actions; longest tooltip
  29 words.
- [x] No anti-pattern AP-1 to AP-15: yes. AP-11 repaired (R4).
- [x] Empty state for each area that can be empty: yes, "Regeln" and "Daueraufträge". "Allgemein"
  shows "Kein Name" and a chat sentence without a user name.
- [x] One primary action for each group: not applicable, no page writes (ST-2).
- [x] EUI components as their pages show: yes, `research.md` section "EUI pages".

**Charts and tables**

- [x] Chart title (D-7): not applicable, no chart.
- [x] Accessible chart name (D-31, D-33): not applicable.
- [x] Amounts right-aligned, tabular (PG-4, PG-7): yes, through `ListTable`.

**Errors and flows**

- [x] Error patterns (E-1 to E-4): not applicable in the prototype. The build uses the states of
  `PageState` (spec #71).
- [x] Preview of a write (FL-6): not applicable, no write.
- [x] Confirmation or undo (FL-1): not applicable, no write.

**Render and look**

- [x] Each variant looked at: yes, in the browser pane (section "Render and look").

## 3. Review with a fresh context

Sub-agent with a fresh context, 2026-12-14. Findings F1 to F6 of `plan.md` section 11 were
excluded.

| # | File and line or screenshot | Rule | Finding | Repair | Status |
| --- | --- | --- | --- | --- | --- |
| R1 | `DauerauftraegePage.tsx`, status "Überfällig" | V-11, HS-6 | Severity `risk` and a tooltip that differ from `ForecastTab`. | Severity `danger` and the tooltip of `ForecastTab`. The build shares one status config. | repaired |
| R2 | `DauerauftraegePage.tsx`, status "Fällig" | HS-3 | Warning level without an action in the tooltip. | Added "Prüfe den Kontostand danach." | repaired |
| R3 | `DauerauftraegePage.tsx`, "7 Tagen" | F-7 | Normal space between number and unit. | No-break space. | repaired |
| R4 | `DauerauftraegePage.tsx`, page description | H-6a, AP-11 | The description was a definition. | "Diese Seite zeigt die Zahlungen, die sich in festen Abständen wiederholen." | repaired |
| R5 | `DauerauftraegePage.tsx`, count line | CR-1, TB-2 | "von 12 Daueraufträge". | `pluralDative: 'Daueraufträgen'`. | repaired |
| R6 | `DauerauftraegePage.tsx`, callout | V-15 | "in den letzten Monaten" is vague. | "in den letzten 4 Monaten" (`MONTHS_TO_FIND = 4`). | repaired |
| R7 | `DauerauftraegePage.tsx`, callout title | V-1 | "deinen" without need. | "Aus den Buchungen erkannt". | repaired |
| R8 | `DauerauftraegePage.tsx`, empty state | ST-2, L-17, W-3 | "Frag … nach" with an example that creates a schedule. | "Leg im Chat einen Dauerauftrag an, zum Beispiel: …" | repaired |
| R9 | `ListPage.tsx`, empty state | ST-3, PG-1 | A fully empty list page keeps its page header. The behaviour is in `ListPage` on `main` (also "Regeln"). | Ticket T4 decides with a test: `EuiPageTemplate.EmptyPrompt` without a header, or a recorded exception of PT-10. | repaired in #224: `EuiPageTemplate.EmptyPrompt` without a header (PT-10) |
| R10 | `DauerauftraegePage.tsx`, column "Nächster Termin" | PG-9 | A row "Beendet" has no date; EUI sorts null first (as F1). | T4 sorts null last, with a test. | repaired in #222 and #224 |
| R11 | `AllgemeinPage.tsx`, "Letzte Änderung" | F-8, V-11 | Two date formats in one description list. | "07.12.2026, 18:42 Uhr". | repaired |
| R12 | `AllgemeinPage.tsx`, `lastChangeText` | F-13 | The page builds date and time itself. | T3 adds `formatDateTime` to `format.ts`. | open, for T3 |
| R13 | `AllgemeinPage.tsx`, "gewählt", "wählst" | W-8 | Verb of the glossary. | "festgelegt", "legst … fest". | repaired |

R9, R10 and R12 are prototype code that the build writes again. Each ticket names its finding.

## Gaps in the standard

- Empty table cell: no rule says if an empty cell is blank, "–" or a text (order of a skipped rule,
  next date of an ended schedule). Proposal: a rule in `pages` (PG) for an empty cell.
- Final state: HS-0 to HS-5 have no level for a known final state such as "Beendet". Proposal:
  HS-0 also for "over, nothing to do", or a new level.
- Page of read-only facts: date format in a description list, a hint under a value that is not a
  field (H-16 covers fields), `EuiCopy` and the IM-1 tooltip row. PT-15 closes this gap (T1).
- Content of the page description: PG-1 allows one sentence, but does not say what it contains.
  Proposal: "tells what the page shows, not a definition" (H-6a for the page header).
- German grammar of generated text (dative plural of the count line). Proposal: a rule in `text`.
- A chat example that contradicts the verb of its instruction. Proposal: an addition to ST-2.

## Render and look

- Screenshots: browser pane of the desktop app at 1280 px, dark mode: "Allgemein" A and B, without
  user name, "Regeln", "Daueraufträge" list, callout and empty state. `tools/ui_look.mjs` did not
  run: Playwright is not installed.
- Defects found: F1, F2, F5, F6 (`plan.md` section 11), the callout icon loads late in the
  dev server; no cut text, no overflow, no console error.
