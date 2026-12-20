# ADR 0005: A Testbuch for each target group, offered by /beancount:init

Status: accepted, 2026-12-10
Outdated in parts by ADR 0048 (2026-12-20). Read ADR 0048 first.

## Context

The plugin has three target groups: Kleinunternehmen, Private and Projektmanager
(`dev/language-standard.md`, table of target groups). A new end user runs `/beancount:init` and
gets an empty book. The end user sees what the plugin does only after the first own import. The
tests and the docs use scattered fixtures, not one realistic book for each target group.

The design run answered this question: how does a new end user of a target group see what the
plugin does, before the end user enters own data? The change adds steps to the flow of
`/beancount:init`. It is UI class K2, pattern PT-0 (function without a view).

## Decision

Variant A of the design run (Q28): `/beancount:init` asks for the target group first. Then it
offers the Testbuch of that target group (recommended) or an own book.

1. **Testbuch (Q36).** „Testbuch" is the one term for the test data, the same for all target
   groups. It gets a row in `dev/language-standard/glossary.md` (V-11).
2. **Data (Q11 to Q15, Q19 to Q26).** One Testbuch for each target group, as package data in
   `plugin/mcp/beancount_mcp/demo/<target group>/`, with the file layout of `Ledger.init`. Period
   Jänner 2025 to November 2026, account names in German (Austria).
   - Private: the book of the developer, anonymized on the developer's computer with
     `tools/anonymize_book.py`. Only the reviewed output goes into the repository.
   - Kleinunternehmen: a generator with a fixed seed. Kleinunternehmerregelung, no VAT.
   - Projektmanager: a generator with a fixed seed. An Excel file of the developer gives the
     structure only. The Excel file does not go into the repository.
   - Each Testbuch passes `bean-check` in a test. The tests and the docs use the same books.
3. **MCP tool (Q30, Q31).** A new tool `create_demo_book(target_group, path)` copies the
   Testbuch into its own directory, shifts all dates by whole months so that the book ends with
   the last full month, makes one git commit and saves the location. `create_book` does not
   change.
4. **Own directory (Q18, Q29).** The Testbuch never writes into the own book (CR-11). The flow
   offers it also when a book exists. Before the copy, it tells the consequence: the directory,
   and that the plugin then works with the Testbuch (FL-6, V-14). After the copy, it gives one
   next step and the real way back to the own book (H-1, V-15).
5. **Charts (Q34, Q38).** `starter_chart` gets a parameter `target_group`, with one chart for each
   target group. The defaults of `/beancount:init` change: the name is the glossary term of the
   target group for a book, the currency is EUR, the chart has German headings (CR-1, L-1).
6. **New rules (Q32, Q33, Q39).** UI text says „du". A choice in the chat is a numbered list of at
   most 3 options. The recommended option comes first with „(empfohlen)". Without a
   recommendation, no option gets „(empfohlen)" and the order is alphabetical. The rules go into
   `dev/language-standard/text.md`.
7. **No prototype (Q35).** The flow is a chat. The switch between books in the UI is spec #37.

## Alternatives

- **Variant B: own book or test data first, then the target group.** Not selected (Q28): the
  target group selects the Testbuch and the chart, so it comes first.
- **One test book for all target groups.** Not selected: each target group uses other terms and
  other accounts (spec #30).
- **`bean-example` of Beancount.** Not selected: GPLv2, a household in the USA, English.
- **The Testbuch in the own book or in a subdirectory of it.** Not selected: CR-11. The own data
  must stay apart.
- **An option `demo` of `create_book`.** Not selected (Q30): a new tool keeps `create_book`
  simple and testable.
- **Fixed dates in the Testbuch.** Not selected (Q31): the reports of the current month would be
  empty after some months.
- **Delete a Testbuch in this spec.** Not selected (Q37): it needs a confirmation (FL-1). Spec #37
  manages the books.

## Consequences

- The first ticket adds this ADR to `dev/adr/0005-demo-books.md` and the new rules and the
  glossary row to the language standard.
- The private Testbuch waits for the developer: run `tools/anonymize_book.py` locally, review the
  output, give the output to the ticket. No raw book data goes into the repository.
- The project manager Testbuch and chart wait for the Excel file of the developer. Until then,
  `/beancount:init` lists only the target groups that have a Testbuch and a chart.
- Each new MCP tool and each changed parameter needs an entry in
  `docs/reference/mcp-tools.md` (coverage test of `tests/test_docs.py`).
- The UI terms of the target groups outside `/beancount:init` stay as they are. Spec #12 brings
  the terms into the rest of the UI.
- Known gaps of the standards (from `review.md`): no pattern for an error in a chat answer, no
  rule for a confirmation in the chat, no format for plain counts, no maximum for P-2, no rule for
  paths and commands in UI text. `dev/design/patterns.md`, PT-0, names the module `errors`; the
  module is `messages`.

## Sources

- Prototype and run folder: branch `proto/2026-12-09-demo-books`, folder
  `dev/design/runs/2026-12-09-demo-books/` (no prototype, Q35)
- References: Actual Budget roadmap (demo budget), Firefly III data generator, GnuCash guide
  (sample business, account templates); read 2026-12-09, see `research.md`
- Spec #30 (target groups and the glossary), spec #37 (switch between books)
