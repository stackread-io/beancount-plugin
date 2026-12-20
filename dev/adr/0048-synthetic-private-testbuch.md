# ADR 0048: One synthetic Testbuch, only for private households

Status: accepted, 2026-12-20. Changes [ADR 0005](0005-demo-books.md) in parts: the table
[Outdated decisions of ADR 0005](#outdated-decisions-of-adr-0005) lists them. This ADR holds the
desired state of the Testbuch after spec #48.

## Context

ADR 0005 planned one Testbuch for each target group: Kleinunternehmen, Private and Projektmanager.
`/beancount:onboarding` asked for the target group first. The Testbuch
for Private was to come from the book of the developer, anonymized with `tools/anonymize_book.py`.
The Testbuch for Projektmanager was to come from the structure of an Excel file of the developer.

An anonymized book still holds the real pattern of a real household: the amounts, the dates and
the categories. The repository is public. A generator with a fixed seed holds no data of the
developer, and a test can compare its output with the committed files.

In the review of PR #421, the developer limited the plugin to private households (Q45). A second
target group adds a Testbuch, a chart, a question in the chat and a column in the glossary, with
no user for it.

## Decision

| # | Decision |
| --- | --- |
| Q43 | The Testbuch is synthetic: `tools/generate_demo_book.py`, seed 54, title „Testbuch Private“, chart `de-AT` (`charts.CHARTS["de-AT"]`). It holds no data of the developer. |
| Q44 | No Testbuch and no chart for Projektmanager. No Excel file. |
| Q45 | The plugin serves only private households. The target groups Kleinunternehmen and Projektmanager are removed: Testbuch, generator, chart, command texts, standards, glossary, voice skill, tests and docs. |
| Q46 | No parameter `target_group`: `create_demo_book(path)` and `starter_chart(language, currency)`. `/beancount:onboarding` asks no target group and uses the words of Private (Haushaltsbuch, Konten, Kategorien, Einnahmen, Ausgaben). |
| Q47 | This ADR holds the desired state. ADR 0005 gets only one line under its status line. `dev/design/runs/` and the old entries of `docs/changelog.md` stay unchanged. Finding #424 decides the rule for ADRs. |
| Q48 | The Testbuch is package data in `plugin/mcp/beancount_mcp/demo/`, without a folder for a target group. The default folder of `create_demo_book` is `~/.beancount/testbuch`. |

The household of the Testbuch is made up: two adults, one child, a rented flat in Austria. Each
month has the two salaries, the rent, the energy, the ORF-Beitrag, phone and internet,
subscriptions, insurance, groceries, mobility, restaurants, the kindergarten, the loan payment, the
bill of the credit card and a standing order to the savings account. The Sonderzahlungen come two
times a year. Some months have holidays and purchases. The giro account and the savings account
never go below zero. Each has a balance assertion at the first of each month.

The command is `/beancount:onboarding` ([ADR 0130](0130-onboarding-sorts-bank-files.md)).

## Outdated decisions of ADR 0005

| Decision | What replaces it | Date |
| --- | --- | --- |
| Q11: the Testbuch for Private comes from the anonymized book of the developer. | Q43: a generator with a fixed seed. | 2026-12-20 |
| Q12: the developer gives an Excel file for Projektmanager. | Q44: no Testbuch for Projektmanager, no Excel file. | 2026-12-20 |
| Q13: the Testbuch for Kleinunternehmen is synthetic. | Q45: no Testbuch for Kleinunternehmen. | 2026-12-20 |
| Q14: the anonymizer runs on the computer of the developer. | Q43: no anonymizer for the Testbuch. Finding #416 decides about `tools/anonymize_book.py`. | 2026-12-20 |
| Q15: what the anonymizer changes. | Q43: no anonymizer for the Testbuch. | 2026-12-20 |
| Q17: `/beancount:onboarding` asks for the target group. | Q46: no question for a target group. | 2026-12-20 |
| Q18: the default folder is `~/.beancount/demo-<target group>`. | Q48: `~/.beancount/testbuch`. | 2026-12-20 |
| Q19: one folder `demo/<target group>/` for each Testbuch. | Q48: the one Testbuch in `demo/`. | 2026-12-20 |
| Q20: generators for Kleinunternehmen and Projektmanager, the anonymizer for Private. | Q43, Q45: one generator for the one Testbuch. | 2026-12-20 |
| Q24: the Testbuch for Kleinunternehmen uses the Kleinunternehmerregelung. | Q45: no Testbuch for Kleinunternehmen. | 2026-12-20 |
| Q30: `create_demo_book(target_group, path)`. | Q46: `create_demo_book(path)`. | 2026-12-20 |
| Q34: `starter_chart` gets `target_group` and a chart for each target group. | Q46: `starter_chart(language, currency)`, the household charts only. | 2026-12-20 |
| Q38: the name of the book is the glossary term of the target group. | Q46: the name is „Haushaltsbuch“. | 2026-12-20 |
| A1: the identifiers of the target groups in code, files and folders. | Q45, Q48: no identifiers of target groups. | 2026-12-20 |
| A3: `/beancount:onboarding` lists only the target groups with a Testbuch and a chart. | Q46: no list of target groups. | 2026-12-20 |
| The old name of the command in ADR 0005. | `/beancount:onboarding` ([ADR 0130](0130-onboarding-sorts-bank-files.md)). | 2026-12-18 |

## Alternatives

- **The anonymized book of the developer** (ADR 0005, Q11). Not selected: the real pattern of a
  household stays in a public repository, and each new version needs a manual review.
- **A Testbuch for Projektmanager from the Excel file** (ADR 0005, Q12). Not selected by the
  developer (Q44).
- **Keep the Testbuch for Kleinunternehmen as a second Testbuch.** Not selected (Q45): the plugin
  serves only private households.
- **Keep the parameter `target_group` with one value.** Not selected (Q46): a parameter with one
  value is a question without a choice.

## Consequences

- `tools/generate_demo_book.py` takes no target group (only the option `--out`) and makes the one Testbuch.
  `tests/test_demo_books.py` compares its output with the committed files.
- The tests that use a Testbuch as a fixture use the Testbuch of this ADR.
- `tools/anonymize_book.py` makes no Testbuch any more. Finding #416 decides about the tool.
- Ticket #423 removes the target groups from the standards and the voice skill.
- ADR 0005 keeps its text, with one line under its status line that points to this ADR.

## Sources

- Spec #48, Q43 to Q48, tickets #54 and #422.
- Review of PR #421.
- ADR 0005, ADR 0130.
