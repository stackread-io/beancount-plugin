# Plan: Settings shows the book, the rules and the schedules

Spec #136. Status: rough plan (step 4). Section 9 is empty until the developer answers (step 5).
Each item with "(proposal)" is a recommendation, not a decision.

## 1. Goal

- End user: a person of the target group "Private" who keeps a book with the plugin (proposal).
- Time of the end user: a few minutes, a few times in a year. The pages are for a check, not for
  daily work (proposal).
- Primary goals (proposal):
  - "Allgemein": which book is open, and where are its files on the computer?
  - "Regeln": which rule gave a transaction its category, and in which order do the rules apply?
  - "Daueraufträge": which payments repeat, when is the next one, and is one missing?
- Secondary goals: learn what to tell the chat to change a fact, a rule or a schedule (ST-2).

## 2. Pattern and base

- Pattern: PT-11 (frame, no change), PT-10 (lists "Regeln" and "Daueraufträge"), PT-4 (status of
  a schedule), PT-8 (details, proposal), PT-0 (data). "Allgemein": no pattern; candidate for a
  new pattern "PT-15: Facts of one object".
- Base in the code:
  - `plugin/ui/src/list/ListPage.tsx`, `ListTable.tsx` with the search of spec #81 — reuse.
  - `plugin/ui/src/demo/regeln.ts` — adapt (columns of spec #71, Q8; no write action).
  - `plugin/ui/src/report/forecast.ts` (`PaymentStatus`, `upcomingPayments`) and the status texts
    of `ForecastTab.tsx` — reuse for the status of a schedule.
  - `plugin/ui/src/detail/DetailFlyout.tsx` — reuse, if the developer wants details.
  - A page of facts for "Allgemein" — build new.
- Data source (the prototype uses demo data; the build follows spec #71, Q24 to Q26):
  - Rules: the tool `list_rules` (typed result of spec #71).
  - Schedules: `schedules` of `Book` (`report_book` of spec #71, Q18), and the transactions of the
    same book for the status.
  - Book facts: a new read tool or new fields (title, location, source of the location,
    currency, counts, last change). User: open.

## 3. Layout

Each page: `AppFrame`, then `EuiPageTemplate.Header` with the title (the menu label, V-11) and a
description of one sentence (PG-1). No primary action: no page writes (BU-4, PT-9 rule "none
when the user can do the action only in the chat").

### Allgemein (`#einstellungen/allgemein`)

Rows from top to bottom. Two variants for the prototype:

- Variant A, description lists: one panel for each group. Each panel has a title (`h2`), an
  `EuiDescriptionList` (`type="responsiveColumn"`) and one sentence that tells the chat action.
  - Group "Haushaltsbuch": Name, Ort (path in `EuiCode`, button "Pfad kopieren"), Währung.
  - Group "Inhalt": Konten, Buchungen, Erste Buchung, Letzte Buchung, Letzte Änderung.
  - Group "Benutzer": Name.
- Variant B, read-only form: `EuiDescribedFormGroup` for each group (title and description on
  the left side, read-only fields on the right side). It looks like a form that the end user can
  edit later (spec #71, Q7).
- Not on the page (proposal): language and display mode (the header has the controls, V-11,
  P-2), target group (no data, specs #12 and #48).
- If `BEANCOUNT_BOOK` sets the location: a hint text at "Ort" tells it (H-16).

### Regeln (`#regeln`)

`ListPage`. Description: one sentence about what a rule does. A second sentence or a help icon
tells the order (H-4, REF-A10). Two variants for the prototype:

- Variant A, columns of spec #71, Q8, and the order: "Reihenfolge" (1, 2, 3 …), "Art"
  ("Buchungstext", "IBAN", "Empfänger"), "Muster", "Kategorie" (short name, F-12), "Status"
  ("Aktiv", "Fehler"). Filters: "Art", "Kategorie", "Status".
- Variant B, one sentence for each rule, as the reference screenshot and REF-A10: "Reihenfolge",
  "Regel" ("Empfänger enthält `BILLA|HOFER` → Kategorie Lebensmittel"), "Status".
- Default sort: the order of force (R4). Search fields: `art`, `muster`, `kategorie`, `status`.
- A rule with the status "Fehler" has a tooltip with the cause and the chat action (HS-3).
- Details (proposal): the row opens a `DetailFlyout` with the field table: Art, Muster,
  Kategorie with the full account (F-12), Datum, Datei und Zeile, Status and cause.
- No row action, no check boxes, no "Regel anlegen" (no write action).

### Daueraufträge (`#einstellungen/dauerauftraege`)

`ListPage`. One variant (the structure follows PT-10 and R6):

- Columns: "Empfänger", "Kategorie" (F-12), "Nächster Termin" (F-8), "Status", "Betrag" (right,
  F-1), "Wiederholung" (text: "Monatlich", "Jährlich", "4-mal im Jahr", "Einmalig").
- Status of the next payment, as badges with text (CR-4, HS-9): "Überfällig" (HS-3, tooltip),
  "Fällig" (HS-3, tooltip), "Geplant" (HS-2), "Bezahlt" (HS-1). A single payment of a past year:
  "Beendet" (HS-0) (proposal).
- Default sort: "Nächster Termin", the soonest first (PG-9). Filters: "Status", "Kategorie",
  "Wiederholung".
- A callout under the page header when the plugin found the schedules in the transactions
  (`size="s"`, primary color, with a title): the list is a proposal of the plugin, and the chat
  writes a schedule into the book.
- Footer row "Summe" (PG-8): no. A sum of amounts with different intervals has no meaning.
- Details (proposal): `DetailFlyout` with the months, the day, the source, and the related
  section "Letzte Zahlungen" (the newest 5 transactions that match).

## 4. UI text

| Element | Text (German) | Rule |
| --- | --- | --- |
| Page titles | "Allgemein", "Regeln", "Daueraufträge" | L-3, V-11, ADR 0010 |
| Description "Allgemein" | "Diese Seite zeigt, welches Haushaltsbuch offen ist und wo seine Dateien liegen." | PG-1, L-11 |
| Group titles | "Haushaltsbuch", "Inhalt", "Benutzer" | L-3, glossary |
| Facts | "Name", "Ort", "Währung", "Konten", "Buchungen", "Erste Buchung", "Letzte Buchung", "Letzte Änderung" | L-12, L-21 |
| Copy button | "Pfad kopieren"; tooltip after the action: "Pfad kopiert" | CR-2, A-11, W-33 |
| Chat sentence, location | "Einen anderen Ort wählst du im Chat mit `/beancount:location`." | ST-2, L-22 |
| Chat sentence, name | "Frag im Chat nach einem neuen Namen für das Haushaltsbuch." | ST-2 |
| Description "Regeln" | "Eine Regel ordnet importierte Buchungen einer Kategorie zu." | PG-1 |
| Order help | "Reihenfolge. Die erste Regel, die passt, gilt. Buchungstext kommt vor IBAN, IBAN vor Empfänger. In einer Art gilt die neuere Regel." | H-4, H-5 (22 words) |
| Kinds | "Buchungstext", "IBAN", "Empfänger" | L-7, glossary ("Empfänger") |
| Status of a rule | "Aktiv", "Fehler"; tooltip "Fehler. Das Haushaltsbuch überspringt diese Regel: (cause). Frag im Chat nach einer Korrektur." | HS-3, spec #71 Q8 |
| Empty state "Regeln" | Title "Noch keine Regeln". Description "Eine Regel ordnet importierte Buchungen einer Kategorie zu. Frag im Chat nach einer Regel für einen Empfänger." No button. | ST-1, ST-2 |
| Description "Daueraufträge" | "Ein Dauerauftrag ist eine Zahlung, die sich in festen Abständen wiederholt." | PG-1, glossary |
| Columns | "Empfänger", "Kategorie", "Nächster Termin", "Status", "Betrag", "Wiederholung" | L-21, PG-5 |
| Status of a schedule | "Überfällig", "Fällig", "Geplant", "Bezahlt", "Beendet" | V-11 (texts of `ForecastTab`) |
| Callout, found schedules | Title "Aus deinen Buchungen erkannt". Body "Das Haushaltsbuch hat keine Daueraufträge. Diese Liste zeigt Zahlungen, die sich in den letzten Monaten jeden Monat wiederholt haben. Frag im Chat, wenn du einen Dauerauftrag ins Haushaltsbuch schreiben willst." | E-13, E-14, ST-2 |
| Empty state "Daueraufträge" | Title "Noch keine Daueraufträge". Description "Das Haushaltsbuch hat keine Zahlung, die sich wiederholt. Frag im Chat nach einem Dauerauftrag für eine Zahlung." No button. | ST-1, ST-2 |
| No results | "Keine Regeln gefunden", "Keine Daueraufträge gefunden"; action "Filter zurücksetzen" | ST-2, FL-9 |
| Error while loading | The states of spec #71, Q21 and Q31. No new text. | E-15, E-16 |

## 5. Rules that apply

| Rule | How the design applies it |
| --- | --- |
| PG-1, BU-4 | Each page has a page header with the title and one sentence. No primary action. |
| PG-2, PT-11, V-11 | No breadcrumbs. The page title is the menu label. |
| CR-10, ST-1, ST-2 | Each list has a first-use empty state and a no-results empty state. Each action is "only in the chat": no button, the description tells the chat action. |
| CR-11, FL-1, FL-6 | Not applicable: no page writes (spec #71, Q7). |
| CR-9, TB-2, TB-7 to TB-10 | Count line, 25 rows, pagination: from `ListTable`. |
| TB-1, PG-10 | No check boxes and no row actions: no bulk action and no write action exist. |
| PG-4 to PG-7 | "Betrag" right-aligned with tabular numerals; dates and amounts not cut. |
| PG-9 | Schedules sorted by the next date, the soonest first. Rules in the order of force. |
| CR-4, PG-11, HS-9, CR-13 | Each status is a badge with a text, through `StatusConfig`. |
| HS-3 | "Überfällig", "Fällig" and "Fehler" have a tooltip that tells where to repair. |
| F-1, F-8, F-12, F-13 | Amounts, dates and account names through `plugin/ui/src/format.ts`. Short account name; the full account in the details. |
| FL-9 | Search and filters from `ListTable`, with "Filter zurücksetzen". |
| H-4 to H-6, CR-12 | The order of the rules in a tooltip of fewer than 40 words. |
| H-16, H-20c | Hint text only where it adds a fact (the source of the location). |
| P-2 | "Allgemein" shows no control that the header already has. |
| L-22 | A slash command is inside a sentence, in `EuiCode`. |
| A-11 | The icon button "Pfad kopieren" has a tooltip with its accessible name. |
| PG-12, PG-14 | Each page in the 4 display modes; only tokens of the theme (AP-15). |
| CR-15, IM-1 | Section 10. |

## 6. Budget

| Budget | Value in this design | Maximum |
| --- | --- | --- |
| BU-4 | 0 primary actions in each page header | 1 |
| BU-5 | 0 metrics | 4 |
| BU-6 | 0 tabs | 6 |
| BU-7 | 0 row actions | 2 |
| BU-9 | 22 words in the longest tooltip | 39 |
| BU-10 | 1 line of hint text | 2 |

## 7. Conflicts and gaps

| Rule or gap | Conflict | Decision of the developer |
| --- | --- | --- |
| R6 of spec #136 ("name", "account") | A schedule has no name and no bank account in the data (`Schedule`). The design shows the payee and the category. | open |
| ADR 0010, menu | No product of the research has schedules under settings (REF-A10, REF-F3). The menu of #131 has "Daueraufträge" under "Einstellungen". | open |
| Spec #71, Q8 | Variant B of "Regeln" replaces the columns "Muster", "Art" and "Kategorie" by one sentence. | open |
| R7 of spec #136 (examples "missed, due, upcoming, planned") | `forecast.ts` has "overdue, due, planned, paid". "Upcoming" has no own status: "Fällig" covers the next 7 days. | open |
| Gap: read-only field | No rule tells how a page shows a fact that the end user cannot change in the app. EUI has no guideline. | open (pattern PT-15) |
| Gap: PT-5 | PT-5 names a stage and the matches of a rule. The rules of the book have kinds, no stage, and no tool lists the matches. | open |
| IM-1 | `EuiCopy`, `EuiDescriptionList`, `EuiDescribedFormGroup` and `EuiTextTruncate` have no row in the table of `implementation.md`. The first ticket adds the rows. | — |

## 8. Prototype

- Needed: yes, UI (K3).
- Branch: `proto/2026-12-13-settings`, started from `spec/131-app-frame-five-sections` (the frame
  is there, not on `claude/wonderful-feynman-036dsc`). Fetch the spec branch again before the
  build.
- Variants: "Allgemein" A (description lists) and B (read-only form). "Regeln" A (columns) and B
  (sentence). "Daueraufträge": one variant, with the callout state and the empty state.
- Logic prototype: no. The status of a schedule exists and has tests (`forecast.test.ts`).

## 9. Decisions

Filled in step 5 (grilling) and step 6 (selected variant).

| # | Question | Answer | Rules |
| --- | --- | --- | --- |
| Q1 | End user and goal | Target group "Private". A check of facts a few times in a year. Goals as section 1, now decided. | B-1 |
| Q2 | Writes from the app | No. All 3 pages only read. Each page tells the chat action in a sentence, without a button. | ST-2, spec #71 Q7 |
| Q3 | Place of "Daueraufträge" | Stays under "Einstellungen". No change of the menu. | ADR 0010, PT-11 |
| Q4 | Scope "Regeln" | The page exists (`plugin/ui/src/app/regeln.ts`). Add a column "Reihenfolge" as the default sort and a help icon for the order. Keep the columns of spec #71 Q8 and the kind "Notiz". Variant B is dropped. | R4, H-4, PG-9, V-11 |
| Q5 | Source of the user name | A key `user` in `~/.beancount/config.json`. Without a name: "Benutzer" and a sentence with the chat action. | R3, ST-2 |
| Q6 | Fields of "Allgemein" | "Haushaltsbuch": Name, Ort (copy button, source of the location), Währung. "Inhalt": Konten, Buchungen, Erste Buchung, Letzte Buchung, Letzte Änderung. "Benutzer": Name. No language, display mode or target group. | P-2, V-11 |
| Q7 | Columns of "Daueraufträge" | "Empfänger", "Kategorie", "Nächster Termin", "Status", "Betrag", "Wiederholung". R6 changes: no name, no bank account. | R6, F-12, PG-5 |
| Q8 | Statuses of a schedule | "Überfällig", "Fällig" (inside 7 days), "Geplant", "Bezahlt" from `forecast.ts`, and "Beendet" for a single payment of a past year. Badges with text; tooltips for "Überfällig" and "Fällig". | R7, V-11, HS-1 to HS-3, HS-9, CR-4 |
| Q9 | Data source of the schedules | A new read tool `list_schedules`: all schedules of the book with a field `source` (`book` or `found`). With `found`: callout "Aus deinen Buchungen erkannt". | spec #71 Q24, E-13 |
| Q10 | Detail flyout | No flyout in this spec. "Letzte Zahlungen" belongs to "Budget > Prognose" (#132). | PT-8 |
| Q11 | Data source of "Allgemein" | A new typed read tool `book_info`: title, location and its source, currency, counts, first and last booking date, last change, user name. `book_status` stays for the chat. The header shows the title (replaces `BOOK_NAME`) and the user name. | spec #71 Q24, spec #131 R6 |
| Q12 | Write tool for the user name | A new chat tool `set_user_name` writes the key `user`. | R3 |
| Q13 | Gap: page of read-only facts | New pattern PT-15 "Facts of one object" in `dev/design/patterns.md`. The prototype selects its form. | plan section 7 |
| Q14 | Prototype | On `proto/2026-12-13-settings`, demo data. "Allgemein" A and B; "Regeln" with "Reihenfolge"; "Daueraufträge" with list, callout and empty state. | step 6 |
| Q15 | Slices | T1 docs (ADR, PT-15, IM-1 rows). T2 "Regeln". T3 "Allgemein" (`book_info`, `set_user_name`, header). T4 "Daueraufträge" (`list_schedules`, page). T3 and T4 blocked by T1. | step 4 of develop |
| Q16 | Variant of "Allgemein" | Variant A: one panel for each group with `EuiDescriptionList` (`type="responsiveColumn"`), the chat sentence under the list. Variant B (read-only form) is rejected: its fields look like inputs that the end user can change (F5). | step 6, PT-15, ST-2 |

## 10. EUI pages

Source and date: `research.md`, section "EUI pages (CR-15)". Paths are under
`https://eui.elastic.co/docs/`.

| Component | EUI page | Props used | "Do" and "Don't" items |
| --- | --- | --- | --- |
| `EuiPageTemplate.Header` (through `ListPage`, and direct on "Allgemein") | `components/layout/page-header/`, `components/templates/page-template/` | `pageTitle`, `description` | IM-1 row "Page". |
| `EuiDescriptionList` (variant A) | `components/display/description-list/` | `listItems`, `type="responsiveColumn"`, `columnWidths={[1, 3]}` | No items on the page. |
| `EuiDescribedFormGroup`, `EuiFormRow`, `EuiFieldText` (variant B) | `components/forms/layouts/described-groups/`, `components/forms/layouts/row/`, `components/forms/layouts/controls/` | `title={<h2>}`, `description`, `ratio="third"`; `label`, `helpText`; `readOnly`, `value` | Do: one column of inputs, more space between groups than between fields, help text in full sentences. Don't: nest form rows, panels inside panels. |
| `EuiPanel` (variant A) | `components/containers/panel/` | `hasBorder`, `paddingSize="l"` | Don't: the same panel style 3 levels deep. One level here. |
| `EuiCopy` | `utilities/copy/` | `textToCopy`, render prop with `EuiButtonIcon iconType="copy"` | — |
| `EuiCode` | `components/display/code/` | children | For static code: the path, the slash command. |
| `EuiToolTip`, `EuiIconTip` | `components/display/tooltip/` | `content`; `type="question"` | IM-1 row "Tooltip". |
| `EuiCallOut` | `components/display/callout/` | `title`, `size="s"`, `iconType` | Always a title. Few callouts on a page: one here. |
| `EuiBasicTable`, `EuiFieldSearch`, `EuiFilterGroup` (through `ListTable`) | `components/tables/basic/`, `components/forms/search-and-filter/search/`, `components/navigation/buttons/filter-group/` | The props of `ListTable` | Don't: an ellipsis in the search placeholder. |
| `EuiBadge` (through `StatusConfig`) | `components/display/badge/` | `color` from `SEVERITY_BADGE_COLOR` | HS-9. |
| `EuiEmptyPrompt` (through `ListTable`) | `components/display/empty-prompt/` | `title={<h2>}`, `body`, `layout="vertical"` | Vertical layout for 1 or 2 sentences. No button for an action of the chat (ST-2). |
| `EuiFlyout` (through `DetailFlyout`) | `components/containers/flyout/` | `type="push"`, `onClose`, `aria-labelledby` | Push has no focus trap by default; `DetailFlyout` handles the focus. |

## 11. Prototype findings (step 6)

Prototype on `proto/2026-12-13-settings`, demo data, checked in the browser pane at 1280 px:
no console error, no horizontal overflow, `tools/check_ui_standard.py` 0 findings.
`tools/ui_look.mjs` did not run: Playwright is not installed ("automatisch geprüft" is not
true either; the look was in the browser pane).

URLs (`npm run dev` in `plugin/ui/`):

- `/?variant=A#einstellungen/allgemein`: one panel for each group, description lists.
- `/?variant=B#einstellungen/allgemein`: one read-only form with described form groups.
- `/?user=none#einstellungen/allgemein`: no user name.
- `/#regeln`: column "Reihenfolge" with a help icon, default sort by it.
- `/?state=list|found|empty#einstellungen/dauerauftraege`: schedules of the book, schedules that
  the plugin found (callout), empty state.

Findings for the tickets:

- F1 (T2): a skipped rule has no order (null). EUI sorts null first: the rules with "Fehler" stand
  at the top. The build puts them after the active rules.
- F2 (T2): the demo source gives the rules in an order that is not the order of force ("Empfänger"
  before "IBAN"). The build makes `demoSource.rules()` follow the order of `list_rules`.
- F3 (T4): the status "Bezahlt" shows only for a payment that is booked before its date. A
  payment of this month that is booked moves the row to its next date ("Geplant").
- F4 (T4): `ListPage` has no place for a callout between the page header and the list. The
  prototype adds a prop `notice`. The build adds it to `ListPage` with a test.
- F5 (T3, variant B): a read-only `EuiFieldText` looks like an input that the end user can change.
- F6: the group "Inhalt" has no chat sentence. A sentence without a fact is filler (L-11).
