# ADR 0048: A synthetic Testbuch for Private, no Testbuch for Projektmanager

Status: accepted, 2026-12-20. Changes [ADR 0005](0005-demo-books.md), item 2 (data of Private
and of Projektmanager). It does not change the other decisions of ADR 0005.

## Context

ADR 0005 planned the Testbuch for Private from the book of the developer, anonymized with
`tools/anonymize_book.py` (spec #48, Q11, Q14, Q15). It planned the Testbuch for Projektmanager
from the structure of an Excel file of the developer (Q12, Q20).

An anonymized book still holds the real pattern of a real household: the amounts, the dates and
the categories. The repository is public. A generator with a fixed seed holds no data of the
developer, and a test can compare its output with the committed files. The Testbuch for
Kleinunternehmen already comes from such a generator (ticket #51).

## Decision

| # | Decision |
| --- | --- |
| Q43 | The Testbuch for Private is synthetic, like the Testbuch for Kleinunternehmen: `tools/generate_demo_book.py private`, seed 54, title „Testbuch Private“, chart `de-AT` (`charts.TARGET_GROUPS["private"]`). It holds no data of the developer. It replaces Q11, Q14 and Q15 for the Testbuch. |
| Q44 | Spec #48 makes no Testbuch and no chart for Projektmanager. The developer builds it in a different way. No Excel file. |

The household of the Testbuch is made up: two adults, one child, a rented flat in Austria. Each
month has the two salaries, the rent, the energy, the ORF-Beitrag, phone and internet,
subscriptions, insurance, groceries, mobility, restaurants, the kindergarten, the loan payment, the
bill of the credit card and a transfer to or from the savings account. The Sonderzahlungen come two
times a year. Some months have holidays and purchases. The giro account and the savings account
never go below zero. Each has a balance assertion at the first of each month.

## Alternatives

- **The anonymized book of the developer** (ADR 0005, Q11). Not selected: the real pattern of a
  household stays in a public repository, and each new version needs a manual review.
- **A Testbuch for Projektmanager from the Excel file** (ADR 0005, Q12). Not selected by the
  developer (Q44).

## Consequences

- Both Testbücher come from one generator. `tests/test_demo_books.py` checks both.
- `create_demo_book` and `/beancount:onboarding` offer „Kleinunternehmen“ and „Private“.
- `tools/anonymize_book.py` makes no Testbuch any more. Finding #416 decides about the tool.
- ADR 0005 stays unchanged.

## Sources

- Spec #48, Q43 and Q44, ticket #54.
- ADR 0005.
