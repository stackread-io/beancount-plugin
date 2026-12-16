# ADR 0017: Accounts shows a tree of accounts next to the entries, a journal and the events

Status: accepted, 2026-12-13

## Context

The app had no view of the accounts. Spec #133 asks for the section "Konten" of the side menu
(ADR 0010): the chart of accounts, the details of one account, the journal and the events. UI
class K3: new pages. The data of the app had one implicit bank account and only transactions.

The request named a flyout for the details of an account and the `EuiTimeline` for the journal
and the events. The design run showed two conflicts: a list of transactions does not fit into the
flyout of PT-8, and `EuiTimeline` has no pagination (TB-12, PT-10).

## Decision

**Konten › Kontenplan** (`#konten/kontenplan`, selection `#konten/kontenplan/<account>`):

- Page header with one period control, the control of spec #132, "Dieses Jahr" at first (FL-8).
  The period is in the hash: `?von=2026-01&bis=2026-12`.
- A line chart at the top (`TimeChart`, PT-12): one line for each account below the selection, 5
  at maximum (BU-1). An account shows the balance at the end of each month. A category shows the
  amount of each month. The title tells the measure, the period and the split (D-7).
- Below it two columns. Left: the tree of accounts. Right: the entries of the selected account
  and of the accounts below it, in `ListTable` (PT-10). Below the breakpoint `l`, the tree shows
  above the entries.
- The tree is a compressed custom `EuiTable`, not `EuiTreeView`: indented rows, an arrow button on
  each parent, a right-aligned column "Saldo" (PG-4, PG-7), all rows on one page (PG-13), a count
  line (TB-2). One tab stop, arrow keys, the roles of a tree grid (N-5, PG-12).
- Two groups: "Konten" (assets and liabilities) with a sum, "Kategorien" (income and expenses)
  without a sum. Equity is hidden. "Einnahmen" and "Ausgaben" have sums.
- An account shows its balance of the last booked day; an account in units shows a second line
  with the units (F-6). A category shows the sum of the period. A text under the tree tells both
  (F-11). Closed accounts are hidden at first; a filter shows them.
- Each row has an `EuiToken` for the type of the account: "Vermögen" square, `euiColorVis0`,
  icon `money` (in units: `chartLine`); "Schulden" square, `euiColorVis6`, icon `payment`;
  "Einnahmen" circle, `euiColorVis2`, icon `sortUp`; "Ausgaben" circle, `euiColorVis8`, icon
  `sortDown`. A closed account is gray and has the badge "Geschlossen".
- The entries have the search of spec #81, the filters "Art" and "Status", a link "Alle Konten
  anzeigen", and for a category a link "3 Regeln anzeigen" to "Einstellungen › Regeln". A row
  opens the existing `DetailFlyout` (PT-8).

**Konten › Journal** (`#konten/journal`): a `ListTable` with one row for each entry, the newest
first. Transactions, balance checks, notes and documents show at first. The filter "Art" adds
"Konto eröffnet" and "Konto geschlossen". The journal never shows `pad`, `custom`, `query`,
`price`, `commodity` and `event`. `#buchungen` shows "Seite nicht gefunden".

**Konten › Ereignisse** (`#konten/ereignisse`): an `EuiTimeline` with one item for each `event`
directive, the newest first. The description of the page tells the difference to the journal.

**Data:** the accounts come from the data that spec #132 adds. This spec adds the open and close
date and the parent of each account, the entries and the events. The UI only reads.

Note of 2026-12-14: spec #132 does not add the accounts (Q23 of spec #133). Ticket #218 of this
spec adds the list `accounts` to the data: each account with its type, the open and close date,
the balance at `today` and the units.

## Alternatives

- **A flyout for the details of an account** (the request, PT-8): not selected. The developer
  asked for the tree next to the table.
- **`EuiTreeView` for the tree:** not selected. A node has one label: the amounts do not align,
  and a click always toggles the node. The prototype showed both defects.
- **`EuiTimeline` for the entries** (variant B, the request): not selected. No pagination, no
  search, no filters.
- **The 5 Beancount types as groups**, or only assets and liabilities: not selected. Two products
  group the accounts by their use (REF-A11, REF-Y13).
- **One neutral color for each token** (HS-7): not selected. The developer keeps the colors.
- **New read tools of the MCP server for the accounts:** not selected. Spec #132 owns the account
  data.

## Consequences

- New patterns for `dev/design/patterns.md`: the tree table and the timeline of events. New rows
  in the table of IM-1: `EuiToken`, `EuiTimeline`, the tree table. New glossary terms: the types of an entry
  ("Buchung", "Saldoprüfung", "Kontonotiz", "Dokument", "Konto eröffnet", "Konto geschlossen")
  and the groups "Konten" and "Kategorien". The `note` directive is "Kontonotiz", not "Notiz":
  the glossary has "Notiz" for the note on a transaction (V-11).
- Accepted conflict with HS-7: the token colors are also status colors. A test measures a
  contrast of 3:1 for each token in each display mode (PG-12, PG-14). In the dark mode of the
  prototype, the tokens were hard to see.
- Requirements from `review.md` for the build: empty states (R9, R10), "Seite nicht gefunden"
  for an unknown account (R11), a second signal for the selected row (R14), spacing tokens (R15),
  the EUI pages of each component (R16), positive amounts in the entries of a category (R17), one
  format function for units (R18), an empty amount cell for an entry without an amount.
- The period control and the account data come from spec #132. Tickets of this spec wait for
  them.
- Spec #133 named two EUI paths that do not exist. The correct paths are
  `components/navigation/tree-view/` and `components/data-grid/`. `EuiToken` has no page
  `components/display/token/`: its page is `components/display/icons/`.

## Sources

- Prototype and run folder: branch `proto/2026-12-13-accounts`, folder
  `dev/design/runs/2026-12-13-accounts/` (`plan.md`, `research.md`, `review.md`, `screenshots/`).
  Prototype code: `plugin/ui/src/proto/`.
- References: REF-B2 to REF-B5, REF-A11, REF-Y13, REF-E13.
- Note of 2026-12-16: the merge of `main` renumbered the items of this spec. The pattern
  "Timeline of events" is PT-18 (PT-15 is "Facts of one object" of spec #136). The references
  REF-B1 to REF-B4 of this spec are REF-B2 to REF-B5, REF-Y8 "Accounts and register" is REF-Y13.
