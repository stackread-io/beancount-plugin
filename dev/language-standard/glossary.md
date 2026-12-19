# Language standard: Glossary

This file is a module of the language standard. Read the core rules in
[`dev/language-standard.md`](../language-standard.md) first. The rules in this module are mandatory in the
same way. The target groups are in the [table of target groups](../language-standard.md#target-groups).

## Use of the glossary

This module gives the German term for each target group, and the plain German word for each
technical word of the tools.

- Find the target group of the text in the
  [table of target groups](../language-standard.md#target-groups).
- When UI text names a thing of this glossary, use the term in the column of that target group.
- Use the same term in all UI text for one target group (V-11).
- Write the terms in German (Austria), in sentence case (CR-1, L-1). The term "Forecast" is the
  one exception ([L-1](text.md#language-and-spelling)).

"Plan for a period" and "Way to a goal" are two things. For "Private" and "Projektmanager", the
first is "Budget" and the second is "Plan". Do not use "Plan" for the amounts of a period in
their UI text.

"Notiz" is the note on a transaction or a difference. The `note` directive of the book is a
different thing: its term is "Kontonotiz". Do not use "Notiz" for it (V-11).

The chart of accounts has two groups. The label of a group is the plural of the term of the
target group. For "Private": "Konten" for the accounts under `Assets` or `Liabilities`,
"Kategorien" for the accounts under `Expenses` or `Income`. In a compound word and in the name
of the menu section, "Konto" is each account of the book: "Kontenplan", "Konto eröffnet",
"Kontonotiz", "Konten".

The UI does not select a term yet. Spec #12 brings the terms into the UI.

## Terms of the target groups

The column "Term (Beancount)" names the thing in the book. Each other column is a target group.
Its heading is the German name of the target group.

| Term (Beancount) | Private | Projektmanager | Kleinunternehmen |
| --- | --- | --- | --- |
| Account under `Expenses` or `Income` | Kategorie | Kategorie | Buchungskonto |
| Account under `Assets` or `Liabilities` | Konto | Konto | Bestandskonto |
| `Expenses` | Ausgaben | Kosten | Aufwand |
| `Income` | Einnahmen | Einnahmen | Erlöse |
| Plan for a period | Budget | Budget | Plan |
| Payee (`payee`) | Empfänger | Lieferant | Lieferant |
| Book | Haushaltsbuch | Projektbuch | Buchhaltung |
| Test book (copied demo data) | Testbuch | Testbuch | Testbuch |
| Actual amount of `Expenses` in a period | Ausgegeben | Ist-Kosten | Ist-Aufwand |
| Actual amount of `Income` in a period | Eingenommen | Ist-Einnahmen | Ist-Erlöse |
| Projected amount at the end of the month | Erwartet bis Monatsende | Hochrechnung Monat | Hochrechnung Monat |
| Projected amount at the end of the year | Erwartet bis Jahresende | Hochrechnung Jahr | Hochrechnung Jahr |
| Forecast of a balance or of the amounts of a period | Forecast | Forecast | Forecast |
| Amount of a category in a period: booked up to the last booked day plus the plan for the remaining months of the period | Forecast | Forecast | Forecast |
| Actual amount minus the budget | Unterschied zum Budget | Abweichung | Plan-Abweichung |
| Budget of `Expenses` minus the actual amount: the remaining amount (no "+", F-4) | Übrig | Restbudget | Plan-Rest |
| Category that has booked amounts and no budget entries in the period | Ohne Budget | Ohne Budget | Ohne Plan |
| Balance of the booked transactions | Gebucht | Gebucht | Gebucht |
| Expected part of the balance line after the last booked day: the label of the line (`EXPECTED_LABEL` in `balanceChart.ts`) | Erwartet | Hochrechnung | Hochrechnung |
| Bank account under `Assets` for the daily payments: the account of the balance line of the tab "Forecast" | Girokonto | Girokonto | Geschäftskonto |
| Negative balance down to which the bank allows payments from the bank account (metadata `rahmen:` on the `open` directive of the bank account) | Überziehungsrahmen | Überziehungsrahmen | Überziehungsrahmen |
| Note on a transaction or a difference (`narration`, metadata) | Notiz | Kommentar | Anmerkung |
| Kinds of a rule: the rule matches the IBAN, the payee or the note (`narration`) | IBAN, Empfänger, Notiz | IBAN, Lieferant, Kommentar | IBAN, Lieferant, Anmerkung |
| Way to a goal: steps and amounts over more than one period | Plan | Plan | Zielplan |
| List of all entries of the book in the order of their dates: transactions, balance checks, account notes, documents | Journal | Journal | Journal |
| Entry of the type `transaction` | Buchung | Buchung | Buchung |
| Entry of the type `balance`: a check of the balance of an account on a date | Saldoprüfung | Saldoprüfung | Saldoprüfung |
| Entry of the type `note`: a dated note on an account | Kontonotiz | Kontonotiz | Kontonotiz |
| Entry of the type `document`: a file that belongs to an account | Dokument | Dokument | Dokument |
| Entry of the type `open` | Konto eröffnet | Konto eröffnet | Konto eröffnet |
| Entry of the type `close` | Konto geschlossen | Konto geschlossen | Konto geschlossen |
| Way to a goal that is not approved yet. It is in the working state, not in the book | Entwurf | Entwurf | Entwurf |
| Message of the end user on a draft that Claude has not answered yet (a task for Claude) | Aufgabe | Aufgabe | Aufgabe |
| Approval of a draft: the way to a goal becomes the budget of the book | Freigabe | Freigabe | Freigabe |
| List of all accounts of the book (`open`) | Kontenplan | Kontenplan | Kontenplan |
| Dated events of the book that are not transactions (`event`) | Ereignisse | Ereignisse | Ereignisse |
| Payment that repeats at a fixed interval | Dauerauftrag | Dauerauftrag | Dauerauftrag |
| `Income` minus `Expenses` of a period, with a sign (F-4) | Überschuss | Ergebnis | Ergebnis |
| `Income` minus `Expenses`, divided by `Income`: a share, negative when `Expenses` exceed `Income`, without "+" (F-4) | Sparquote | Marge | Umsatzrendite |
| `Assets` minus `Liabilities` on one day | Nettovermögen | Nettovermögen | Eigenkapital |
| Share of the expense group "Fixkosten" in `Expenses` | Fixkosten | Fixkosten | Fixkosten |
| Months until the balances of `Liabilities` are paid, with the minimum payments and the usual surplus of a month | Schuldenfrei in | Schuldenfrei in | Schuldenfrei in |
| Status of a period or a category whose actual amount of `Expenses` is not over the budget | Im Budget | Im Budget | Im Plan |

## Words of the tools

The tools of the plugin use technical words: Beancount, git, the file formats of the banks. The
end user does not know these words. In a chat answer and in UI text, use the plain German word of
the column "Plain word" (CH-5). Use a technical word only when the end user used it first.

The term for the book depends on the target group. Before the end user selects a target group,
say "Buch". After it, use the term of the row "Book" of the
[terms of the target groups](#terms-of-the-target-groups) (CH-6).

The skill [`beancount-voice`](../../plugin/skills/beancount-voice/SKILL.md) repeats this table,
because the installed plugin does not hold `dev/`. Change both tables together.

| Technical word | Plain word |
| --- | --- |
| transaction | Buchung |
| posting | Buchungszeile |
| ledger, Beancount file, `main.beancount` | the book term of the target group: Haushaltsbuch, Projektbuch, Buchhaltung; "Buch" before the target group is known |
| directory, path | Ordner |
| commit | gespeicherter Stand |
| history, git log | Verlauf |
| revert | rückgängig machen |
| bean-check, validation | Prüfung |
| flag `!` | zu prüfen |
| `Expenses:Unclassified`, `Income:Unclassified` | ohne Kategorie (Kleinunternehmen: ohne Buchungskonto) |
| query, BQL | Abfrage |
| CSV, OFX, QFX, bank export | Umsatzliste |
| PDF statement | Kontoauszug |
| import, ingest | übernehmen |
| receipt | Beleg |

## Add a term

1. Add one row to the table of terms of the target groups.
2. Give a term in each column of a target group. Do not leave a cell empty.
3. Name the thing of the book in the first column, in English.

To add a word of the tools, add the row to the table "Words of the tools" of this file and of the
skill `beancount-voice`. Then change the number of rows in `tests/test_design_docs.py`.

Add a target group in the [table of target groups](../language-standard.md#target-groups) first.
Then add its column here. `tests/test_design_docs.py` checks that the two tables agree.
