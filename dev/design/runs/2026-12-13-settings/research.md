# Research: Settings shows the book, the rules and the schedules

Date: 2026-12-13. Spec #136. Sources of the repository: branch
`spec/131-app-frame-five-sections` at `ada38c5`, `origin/main`, the issues #37, #71, #131, #132.

## Repository

| Question | What exists (file, branch, tool or URL) | Decision | Reason |
| --- | --- | --- | --- |
| Frame, menu and routes | `plugin/ui/src/app/menu.ts` on `spec/131-app-frame-five-sections`: section "Einstellungen" with "Allgemein" (`#einstellungen/allgemein`), "Regeln" (`#regeln`), "Daueraufträge" (`#einstellungen/dauerauftraege`). `App.tsx` maps the first part of the hash to a page. Ticket #140 (open) gives the 2 new hashes an empty state. | reuse | PT-11, ADR 0010. This spec replaces the 2 empty states and changes no menu link. |
| User name in the header | Ticket #142 (open): `AppFrame` takes the user name as a prop, default "Benutzer". "Spec #136 gives the name." The user menu has "Einstellungen öffnen" to `#einstellungen/allgemein`. | adapt | "Allgemein" is the place of the user name. The source of the name is open (see "User"). |
| List "Regeln" | `plugin/ui/src/demo/regeln.ts` (demo configuration of `ListPage`: "Suchtext", "Kategorie", "Status" aktiv or pausiert, "Treffer", actions create, duplicate, delete), `RegelnPage` in `src/catalog/ListDemoPage.tsx`. | adapt | The demo list has fields and actions that the book does not have (spec #71, Q8). |
| Data of the rules | `plugin/mcp/beancount_mcp/rules.py`: `custom "rule"` entries with kind (`text`, `iban`, `payee`), pattern, account, date, place. Order: `text` before `iban` before `payee`; in one kind the newer rule wins. A broken rule is skipped and is in `problems`. Tool `list_rules` gives the rules in the order of force. | reuse | The model has one condition and one action for each rule, and no stage that the end user sets. R4 fits: the order of `list_rules` is the order in which the plugin applies the rules. |
| Columns of the list "Regeln" with book data | Spec #71, Q8: "Muster", "Art", "Kategorie", "Status" ("Aktiv", or "Fehler" for a rule that the book skips). No "Treffer", no "Pausiert". | reuse | Decided in spec #71. This run adds only what R4 needs: the order and the sentence form of condition and action. |
| Search of a list | `origin/main`: `plugin/ui/src/list/querySyntax.ts`, `SyntaxHelp.tsx`, `hashQuery.ts` (spec #81, closed). The syntax `feld:wert`, the help and the search in the URL are parts of `ListTable`. The spec branch of #131 is older than this merge. | reuse | R5 and R8 need only `searchFields` and the field names of each list. |
| Type of a schedule | `plugin/ui/src/report/types.ts`: `Schedule` = account, payee, amount, day, months, optional year. No name, no start, no end, no source account. | adapt | R6 asks for name, payee, account, next date, status, amount, repeats. "Name" has no field: the payee is the name today. |
| Source of the schedules | `tools/export_report_ui.py`: `custom "schedule"` entries (`2026-01-01 custom "schedule" Expenses:Wohnen:Miete 1150.00 EUR` with the metadata `payee`, `day`, `months`, `year`). If the book has none, `find_schedules` detects monthly payments: one payment of a category and a payee in each of the last complete months, amount inside a tolerance. Spec #71, Q18 moves this logic into the tool `report_book`. | reuse | The open question "Where does a schedule come from?" is answered. The page must tell the two sources apart: written in the book, or found by the plugin. |
| Status of a schedule | `plugin/ui/src/report/forecast.ts`: `upcomingPayments` gives each payment `paid`, `overdue`, `due` (inside 7 days) or `planned`. `ForecastTab.tsx` shows them as badges "Bezahlt" (HS-1), "Überfällig" and "Fällig" (HS-3, with a tooltip), "Geplant" (HS-2). | reuse | R7. One vocabulary for one thing (V-11): the schedule list uses the same 4 statuses and texts for its next payment. |
| Place of the forecast | Spec #132 (design run on `proto/2026-12-13-budget`): "Budget > Prognose" starts from `ForecastTab` and shows "Kommende Zahlungen" (single payments in date order, PT-4). | — | Border: #132 shows payments (one row for each date). #136 shows schedules (one row for each repeating payment). |
| Name of the book | `ledger.py`: `option "title"` of `main.beancount`, set by `create_book`. `book_status` prints title, currency, location, count of accounts, last commits. `App.tsx`: `BOOK_NAME = 'Haushaltsbuch'` until the data have a name (spec #131, R6). | adapt | R1. The data source must give the title. |
| Location of the book | `server.py`: `book_location` (directory, who chose it: `BEANCOUNT_BOOK`, `~/.beancount/config.json`, default; state). `set_book_location` saves a different directory; it does not move or copy a book. | reuse | R2 reads `book_location`. A change of the location is a write action and belongs to spec #37 (switch of books). |
| User of the book | Nothing. `~/.beancount/config.json` has one key, `book`. The book has no owner field. `ledger.py` writes the fixed identity `beancount-plugin` into the `.git/config` of the book: the commits name no person. Spec #37 plans the user state (books, last book, maybe target group and language). | build new | R3 has no data today. Decision of the developer in step 5. |
| Writes from the browser | Spec #71, Q7 and Q25: HTTP gives only read tools. "Each group of write actions gets its own later spec, with the XSRF check." Q15: a task inbox with a prompt to copy, not built. | — | No page of this spec writes. Each action is "only in the chat" (ST-2). |
| Data layer | Spec #71 (branch `spec/71-open-ui-in-browser`, in phase B): `DataSource` with an HTTP and a demo implementation, generated types from Pydantic models (Q24 to Q26). Not on the spec branch of #131 yet. | reuse | Each new page needs a read tool or a field (Q24): book facts, schedules. The prototype uses demo data. |
| Display mode and language | Spec #131: the header has the controls (tickets #141, #142). | — | "Allgemein" does not repeat them as controls (V-11, P-2). Candidate: show them as read-only facts or not at all. |
| Target group | Spec #48 (open): a Testbuch for each target group. Glossary: the term depends on the target group; "The UI does not select a term yet. Spec #12 brings the terms into the UI." | — | A fact "Zielgruppe" on "Allgemein" has no data today. |

## Pattern catalog

- PT-10 fits the lists "Regeln" and "Daueraufträge" without a change of `ListTable`.
- PT-4 names the statuses "due, overdue, paid, skipped" and a running balance. The schedule list
  takes the status and leaves the running balance to "Budget > Prognose" (#132).
- PT-5 names an editor with matches. The editor writes; the matches need a tool that does not
  exist (`rules.py` has `match` for one row, no tool lists the matches of a rule).
- No pattern has a page of facts of one object ("Allgemein"). `EventDetailPage` (PT-9) has a grid
  of facts, but for an event with a chart.

## EUI pages (CR-15)

Source: the docs source of EUI, `github.com/elastic/eui`, branch `main`, commit `9524f197`
(2026-12-11), folder `packages/website/docs/`, EUI 124.0.0. Read 2026-12-13. `eui.elastic.co`
renders in the browser and gives no text to a fetch. Prop tables are generated and are not in the
source: a prop that no example shows is "not verified".

| Component | EUI page | Props that the design uses | "Do" and "Don't" items, facts |
| --- | --- | --- | --- |
| `EuiDescriptionList` | `components/display/description-list/` | `listItems`, `type="column"` or `"responsiveColumn"`, `columnWidths={[1, 3]}`, `compressed`, `rowGutterSize`, `descriptionProps` | No items. `responsiveColumn` returns to rows on a small screen. `textStyle="reverse"` "works best for key/value type content". |
| `EuiDescribedFormGroup`, `EuiForm`, `EuiFormRow` | `components/forms/layouts/described-groups/`, `components/forms/layouts/row/` | `title={<h3>}`, `description`, `ratio="third"`, `fullWidth`; `EuiFormRow` with `label`, `helpText`, `display="center"` for a child that is not a control | Do: one column of inputs; more space between groups than between fields; the label says what the field is, the help text adds information, in full sentences. Don't: nest form rows; panels inside panels; everything in the label. Use a described group for a long description (3 sentences at maximum) or for several inputs under one heading. |
| `EuiFieldText` with `readOnly` | `components/forms/layouts/controls/`, `components/forms/text/basic/` | `readOnly`, `value`, `aria-label` | The page shows `readOnly` only in one example with `controlOnly`. No guideline for a page of read-only fields. |
| `EuiCopy` | `utilities/copy/` | `textToCopy`, render prop `(copy) => <EuiButtonIcon iconType="copy" onClick={copy} />` | `beforeMessage` and `afterMessage`: not verified. |
| `EuiCode` | `components/display/code/` | children | For read-only static code: a path, a slash command (L-22). |
| `EuiTextTruncate` | `utilities/text-truncation/` | `text`, `truncation="middle"` or `"start"` | A tooltip and a screen reader give the full text. Many instances are slow. |
| `EuiBadge`, `EuiHealth` | `components/display/badge/`, `components/display/health/` | Through `StatusConfig` of `ListTable` (`display: 'badge'`). `EuiBadge`: `color`, `iconType`. | A badge is a status indicator "where there are a lot of repeated statuses, e.g. in tables". The guidelines cover only "Beta" badges. |
| `EuiBasicTable`, `EuiInMemoryTable` | `components/tables/basic/`, `components/tables/in-memory/` | Through `ListTable`: `render`, `sortable`, `truncateText`, `mobileOptions`, `pagination` | `tableLayout="auto"` breaks `truncateText`. A cell with `render` needs `textOnly: true` to wrap. |
| `EuiEmptyPrompt` | `components/display/empty-prompt/` | `title={<h2>}`, `body`, `actions`, `iconType`, `layout="vertical"` | Do: with several empty states on one page, use secondary actions and no icons. Don't: mix types of empty states. Vertical layout for 1 or 2 sentences. |
| `EuiPanel` | `components/containers/panel/` | `hasBorder`, `paddingSize`, `color` | Don't: the same panel style 3 or more levels deep; several shadowed panels. Do: emphasize only the main content. |
| `EuiCallOut` | `components/display/callout/` | `title`, `color`, `iconType`, `size="s"` | Few callouts on a page. Always a `title`. `size="s"` for a permanent callout. One primary action at maximum. |
| `EuiFlyout` | `components/containers/flyout/` | Through `DetailFlyout`: `type="push"`, `onClose`, `aria-labelledby` | Push has no focus trap, no Escape and no dialog role by default: `DetailFlyout` handles them (PT-8). |
| `EuiFieldSearch`, `EuiFilterGroup`, `EuiFilterButton` | `components/forms/search-and-filter/search/`, `components/navigation/buttons/filter-group/` | Through `ListTable` | Do: tell what to search for in the placeholder. Don't: an ellipsis in the placeholder. |
| `EuiIcon` | `components/display/icons/` | `clock`, `calendar`, `warning`, `refresh`, `check`, `error`, `dot` exist. `alert` is deprecated. `checkInCircleFilled` does not exist: `checkCircle`, `checkCircleFill`. | — |

Hosts: `api.github.com` is blocked for the sub-agent (HTTP 403). No other host is blocked.


## Other products

Read 2026-12-13 by a sub-agent, from primary sources. Prefixes: ACT =
`github.com/actualbudget/actual` (branch `master`, docs in `packages/docs/docs/`), FF =
`github.com/firefly-iii/firefly-iii` (branch `main`), FFD = `github.com/firefly-iii/docs`,
FAVA = `github.com/beancount/fava` (branch `main`). `docs.firefly-iii.org` gave HTTP 403: the
sub-agent read the source repositories. `github.com/actualbudget/docs` is old: the current docs
are in ACT.

| Question | What exists | Decision | Reason |
| --- | --- | --- | --- |
| What does a general settings page show? | Actual (ACT `packages/docs/docs/settings/index.md`, `packages/desktop-client/src/components/settings/`): editable groups (themes, formatting, language), a read-only block "About", and under "Advanced" the read-only "Budget ID". No path field. Fava (FAVA `frontend/src/reports/options/`): 2 read-only tables "Key" and "Value" for the Fava options and the Beancount options; the user changes an option in the ledger file. YNAB (`support.ynab.com/en_us/how-to-adjust-your-plan-settings-SyFt35cAq`): plan name, currency, number format, date format, all editable. Firefly III (FF `resources/views/preferences/index.blade.php`): tabs with language, locale, fiscal year, page size. | adapt | The model for a read-only page on a plain-text book is Fava: facts of the book, and the place where the user changes them. Here that place is the chat. |
| Are rules and schedules settings? | Actual (ACT `packages/docs/docs/settings/index.md`): the sidebar shows Budget, Reports and Schedules; Rules, Payees and Tags are in the Settings navigation by default. Firefly III (FF `resources/views/components/layout/sidebar.blade.php`): "Automation" with Rules and Recurring transactions, outside the preferences. YNAB: scheduled transactions are a section of the account register. | — | No product has schedules under settings. Rules are under settings in Actual. ADR 0010 put both under "Einstellungen". Question for step 5. |
| Rules list | Actual (ACT `packages/desktop-client/src/components/rules/`): columns select, "Stage", "Rule". The rule cell has the conditions, an arrow icon and the actions. Text above: "Rules are always run in the order that you see them." Order: automatic rank from least to most specific, stages `pre` and `post` force it. Search "Filter rules…". Firefly III (FF `resources/views/rules/index.blade.php`, FFD `how-to/firefly-iii/features/rules.md`): rule groups, manual order with a drag handle, columns name, triggers, actions, "See matching transactions". | adapt | The rules of this book have an automatic order too (kind, then date). A sentence above the list tells the order, as Actual does. A stage column has no data. |
| Schedules list | Actual (ACT `packages/desktop-client/src/components/schedules/`, `packages/loot-core/src/shared/schedules.ts`): columns Name, Payee, Account, Next date, Status, Amount, Recurring (a check icon). 6 statuses in this order of test: `completed`, `paid` (a transaction is linked), `due` (today), `upcoming` (inside the upcoming length, default 7 days), `missed` (before today), `scheduled` (each other case). No status "skipped". "Find schedules" proposes schedules from recurring transactions. Firefly III (FF `resources/views/bills/index.blade.php`): subscriptions with Name, Amount, "Paid this period", "Next expected match" or "Not expected this period", Repeats; no status badge. | adapt | `forecast.ts` has 4 statuses with the same logic and other borders: `paid`, `overdue` (= missed), `due` (inside 7 days = due and upcoming), `planned` (= scheduled). `find_schedules` is "Find schedules" without a confirmation of the user. |
| Schedules in a Beancount book | beanahead (`github.com/maread99/beanahead`, `README.md`): definitions as transactions in `rx_def.beancount` with the metadata `freq`, `roll`, `final`; generated transactions in `rx.beancount`. `beancount.plugins.forecast` (branch `v2`): flag `#` and a tag in the narration, "[MONTHLY UNTIL 2019-12-31]". Fava: `upcoming-events` uses `event` entries. | reuse | The `custom "schedule"` entry of this repository stays. It needs no plugin at load time. |

## New references

Added to `dev/design/references.md`:

- REF-A10 (Actual Budget, settings, rules list, schedules list and statuses), read 2026-12-13.
- REF-FV1 (Fava, options page), read 2026-12-13.
- REF-F3 (Firefly III, navigation, rules, subscriptions and recurring transactions), read 2026-12-13.
- REF-Y12 (YNAB, plan settings), read 2026-12-13.
- REF-B1 (beanahead and `beancount.plugins.forecast`), read 2026-12-13.
- REF-E11 (EUI, description list, described form group, copy, text truncation), read 2026-12-13.
