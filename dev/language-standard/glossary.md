# Language standard: Glossary of the target groups

This file is a module of the language standard. Read the core rules in
[`dev/language-standard.md`](../language-standard.md) first. The rules in this module are mandatory in the
same way. The target groups are in the [table of target groups](../language-standard.md#target-groups).

## Use of the glossary

This module gives the German term for each target group.

- Find the target group of the text in the
  [table of target groups](../language-standard.md#target-groups).
- When UI text names a thing of this glossary, use the term in the column of that target group.
- Use the same term in all UI text for one target group (V-11).
- Write the terms in German (Austria), in sentence case (CR-1, L-1).

The UI does not select a term yet. Spec #12 brings the terms into the UI.

## Terms of the target groups

The column "Term (Beancount)" names the thing in the book. Each other column is a target group.
Its heading is the German name of the target group.

| Term (Beancount) | Private | Projektmanager | Kleinunternehmen |
| --- | --- | --- | --- |
| Account under `Expenses` or `Income` | Kategorie | Kategorie | Buchungskonto |
| `Expenses` | Ausgaben | Kosten | Aufwand |
| `Income` | Einnahmen | Einnahmen | Erlöse |
| Plan for a period | Budget | Budget | Plan |
| Payee (`payee`) | Empfänger | Lieferant | Lieferant |
| Book | Haushaltsbuch | Projektbuch | Buchhaltung |
| Test book (copied demo data) | Testbuch | Testbuch | Testbuch |

## Add a term

1. Add one row to the table of terms of the target groups.
2. Give a term in each column of a target group. Do not leave a cell empty.
3. Name the thing of the book in the first column, in English.

Add a target group in the [table of target groups](../language-standard.md#target-groups) first.
Then add its column here. `tests/test_design_docs.py` checks that the two tables agree.
