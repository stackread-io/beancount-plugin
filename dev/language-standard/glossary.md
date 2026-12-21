# Language standard: Glossary

This file is a module of the language standard. Read the core rules in
[`dev/language-standard.md`](../language-standard.md) first. The rules in this module are mandatory in the
same way. The section [End user](../language-standard.md#end-user) describes the end user.

## Use of the glossary

This module gives the German term for each thing of the book, and the plain German word for each
technical word of the tools.

- When UI text names a thing of this glossary, use the term of the column "Term (German)".
- Use the same term in all UI text (V-11).
- Write the terms in German (Austria), in sentence case (CR-1, L-1). The term "Forecast" is the
  one exception ([L-1](text.md#language-and-spelling)).

This module has no definition text for the end user. The German definition of each term for the
end user is in `plugin/ui/src/help/terms.ts` (H-27). Ticket #467 of spec #450 creates the file.

"Plan for a period" and "Way to a goal" are two things. The first is "Budget" and the second is
"Plan". Do not use "Plan" for the amounts of a period in UI text.

"Notiz" is the note on a transaction or a difference. The `note` directive of the book is a
different thing: its term is "Kontonotiz". Do not use "Notiz" for it (V-11).

The chart of accounts has two groups. The label of a group is the plural of its term: "Konten"
for the accounts under `Assets` or `Liabilities`, "Kategorien" for the accounts under `Expenses`
or `Income`. In a compound word and in the name of the menu section, "Konto" is each account of
the book: "Kontenplan", "Konto eröffnet", "Kontonotiz", "Konten".

<!-- The old anchor keeps the link of the accepted ADR 0135 working. -->
<a id="terms-of-the-target-groups"></a>

## Terms

The column "Term (Beancount)" names the thing in the book. The column "Term (German)" gives the
word for UI text and for chat answers in German.

| Term (Beancount) | Term (German) |
| --- | --- |
| Account under `Expenses` or `Income` | Kategorie |
| Account under `Assets` or `Liabilities` | Konto |
| `Expenses` | Ausgaben |
| `Income` | Einnahmen |
| Plan for a period | Budget |
| Payee (`payee`) | Empfänger |
| Book | Haushaltsbuch |
| Test book (copied demo data) | Testbuch |
| Actual amount of `Expenses` in a period | Ausgegeben |
| Actual amount of `Income` in a period | Eingenommen |
| Projected amount at the end of the month | Erwartet bis Monatsende |
| Projected amount at the end of the year | Erwartet bis Jahresende |
| Forecast of a balance or of the amounts of a period | Forecast |
| Amount of a category in a period: booked up to the last booked day plus the plan for the remaining months of the period | Forecast |
| Actual amount minus the budget | Unterschied zum Budget |
| Budget of `Expenses` minus the actual amount: the remaining amount (no "+", F-4) | Übrig |
| Category that has booked amounts and no budget entries in the period | Ohne Budget |
| Balance of the booked transactions | Gebucht |
| Expected part of the balance line after the last booked day: the label of the line (`EXPECTED_LABEL` in `balanceChart.ts`) | Erwartet |
| Bank account under `Assets` for the daily payments: the account of the balance line of the tab "Forecast" | Girokonto |
| Negative balance down to which the bank allows payments from the bank account (metadata `rahmen:` on the `open` directive of the bank account) | Überziehungsrahmen |
| Note on a transaction or a difference (`narration`, metadata) | Notiz |
| Kinds of a rule: the rule matches the IBAN, the payee or the note (`narration`) | IBAN, Empfänger, Notiz |
| Way to a goal: steps and amounts over more than one period | Plan |
| List of all entries of the book in the order of their dates: transactions, balance checks, account notes, documents | Journal |
| Entry of the type `transaction` | Buchung |
| Entry of the type `balance`: a check of the balance of an account on a date | Saldoprüfung |
| Entry of the type `note`: a dated note on an account | Kontonotiz |
| Entry of the type `document`: a file that belongs to an account | Dokument |
| Entry of the type `open` | Konto eröffnet |
| Entry of the type `close` | Konto geschlossen |
| Way to a goal that is not approved yet. It is in the working state, not in the book | Entwurf |
| Message of the end user on a draft that Claude has not answered yet (a task for Claude) | Aufgabe |
| Approval of a draft: the way to a goal becomes the budget of the book | Freigabe |
| List of all accounts of the book (`open`) | Kontenplan |
| Dated events of the book that are not transactions (`event`) | Ereignisse |
| Payment that repeats at a fixed interval | Dauerauftrag |
| `Income` minus `Expenses` of a period, with a sign (F-4) | Überschuss |
| `Income` minus `Expenses`, divided by `Income`: a share, negative when `Expenses` exceed `Income`, without "+" (F-4) | Sparquote |
| `Assets` minus `Liabilities` on one day | Nettovermögen |
| Share of the expense group "Fixkosten" in `Expenses` | Fixkosten |
| Months until the balances of `Liabilities` are paid, with the minimum payments and the usual surplus of a month | Schuldenfrei in |
| Status of a period or a category whose actual amount of `Expenses` is not over the budget | Im Budget |

## Words of the tools

The tools of the plugin use technical words: Beancount, git, the file formats of the banks. The
end user does not know these words. In a chat answer and in UI text, use the plain German word of
the column "Plain word" (CH-5). Use a technical word only when the end user used it first.

The term for the book is "Haushaltsbuch", the row "Book" of the [terms](#terms) (CH-6).

The skill [`beancount-voice`](../../plugin/skills/beancount-voice/SKILL.md) repeats this table,
because the installed plugin does not hold `dev/`. Change both tables together.

| Technical word | Plain word |
| --- | --- |
| transaction | Buchung |
| posting | Buchungszeile |
| ledger, Beancount file, `main.beancount` | Haushaltsbuch |
| directory, path | Ordner |
| commit | gespeicherter Stand |
| history, git log | Verlauf |
| revert | rückgängig machen |
| bean-check, validation | Prüfung |
| flag `!` | zu prüfen |
| `Expenses:Unclassified`, `Income:Unclassified` | ohne Kategorie |
| query, BQL | Abfrage |
| CSV, OFX, QFX, bank export | Umsatzliste |
| PDF statement | Kontoauszug |
| import, ingest | übernehmen |
| receipt | Beleg |

## Add a term

1. Add one row to the table [Terms](#terms).
2. Name the thing of the book in the first column, in English.
3. Give the German term in the second column. Do not leave a cell empty.

To add a word of the tools, add the row to the table "Words of the tools" of this file and of the
skill `beancount-voice`. Then change the number of rows in `tests/test_design_docs.py`.

`tests/test_design_docs.py` checks the two columns of the table [Terms](#terms).
