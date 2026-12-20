---
description: Ingest financial data (bank/credit-card statements, CSV exports, receipts, or a plain-text description) into the book as validated double-entry transactions.
argument-hint: "[path to statement/CSV/receipt | free text]"
---

Ingest the data referenced by `$ARGUMENTS` into the user's Beancount book.

`$ARGUMENTS` may be a file path (CSV, OFX/QFX, a bank export such as the Bank Austria `.xls`, PDF,
an image of a receipt), a directory of such
files, or a plain-language description ("I got paid $4000, spent $200 on software"). If it's empty,
ask the user what to import.

## CSV, OFX, QFX and bank exports go through the importer, not through you

`propose_transactions` parses statements. Do **not** read a CSV yourself and work out which column
is the amount: that answer changes between runs, and the tool's does not.

A RECEIPT IS NOT A STATEMENT and takes the other path. Call `stage_receipt` with the full path first —
a receipt is the source document for the entry, and it is kept as evidence outside the book. Read
the image yourself (the tool does no OCR, deliberately), then call `propose_receipt_transaction`
with what you read and an honest confidence for each field. It returns a proposal with anything
uncertain flagged rather than filled in, and it will tell you BEFORE the write if the account is
pinned to another currency or was never opened. Show the proposal to the user, ask about anything
flagged, and only then pass its `beancount` to `add_transactions` unchanged.

**Bank exports** are recognised by their content, not by their name. Today that is the Bank
Austria "Umsatzliste" (`.xls`). Pass it by `file_path` like a CSV. The summary then has
`mapping.bank` and `mapping.own_iban`: the account holder's own IBAN, which is never treated as a
counterparty. `mapping.own_iban_source` says where it came from, in this order:

- the `iban:` metadata on the account's `open` entry (best: explicit);
- the IBAN in the file name (Bank Austria names the export `…-Umsatzliste-…-AT….xls`);
- the rows themselves (the IBAN in every row that has both account columns).

If the import is refused because the own IBAN is unclear, tell the user to add it to the account's
`open` entry in the book (`iban: "AT…"` on the line under it — there is no tool to amend an
existing `open`, so this is a manual edit) and import again. For SEPA direct debits the bank puts
the collecting company in the payer column; the importer handles that, so the creditor is the
payee and its IBAN is the counterparty IBAN.

A PDF bank STATEMENT is neither: extract the transactions from it (date, payee, amount, and
whether each line is a debit or credit).

1. **Hand the file to the tool — by path, not by contents.** Call
   `propose_transactions(file_path="<full path>", account="Assets:Checking")`, naming the account
   the statement belongs to. Use the FULL path (`~` is fine). The server reads the file itself;
   do **not** read it and do **not** copy or base64 it into `content` — a statement of a few
   hundred KB does not fit in one response, and the rows must not pass through you. If you were
   given a `statement_id` (`stm_…`), pass that instead — the file is already staged. Use
   `content` only if your client has no file access. It parses the statement and
   returns a SUMMARY with a `proposal_id`: counts, date range, totals, the column mapping, what it
   flagged, and each distinct payee once. It never returns the rows and never writes.

2. **Read `mapping` before you read the numbers.** It says which column was taken as the date,
   the description and the amount; which of the three amount shapes it found (a signed column,
   separate debit/credit columns, or a running balance); which date format and decimal separator;
   and whether a positive number was read as money in or money out, *with the evidence* —
   `balance_check` says whether the running balance confirmed it and how many rows it
   contradicted. If any of it is wrong, call again with the override (`amount_shape`, `columns`,
   `date_format`, `delimiter`, `decimal_separator`, `sign`, `opening_balance`) — never by editing
   the amounts.

3. **Check the categories, then fill the gaps.** Each entry in `payees` has a `category`: the
   account and where it came from. `rule` is a `custom "rule"` entry in the book. `history` means
   earlier transactions with the same counterparty used that account (`seen` says how many).
   `none` is the placeholder `Expenses:Unclassified` / `Income:Unclassified`. `ambiguous` means
   earlier transactions used different accounts: its `alternatives` are listed and nothing was
   guessed — ask the user. `mixed` means the rows of one payee got different accounts (a `text`
   rule on a payment provider). `categorised` counts the rows per source. Show the user each
   payee's account and source. For `none` and `ambiguous`, choose an account following the
   **beancount-accounting** skill, or ask. Broken rules are named in `notes`. Flagged rows (`!`)
   are rows the file itself could not settle; say so rather than guessing.

   **A payee is identified by the counterparty's IBAN, not by its name,** whenever the statement
   has an IBAN column. This is common in countries that use IBANs, for example a German Girokonto
   export ("IBAN", "Kontonummer/IBAN"). The column is found by its content, so the header language
   does not matter. Names change from
   one booking to the next ("REWE Markt GmbH", "REWE SAGT DANKE 4711"); the IBAN does not. Use the
   `payee` value exactly as listed — the IBAN — as the key in `overrides.payees`. Show the user the
   `names` beside each IBAN so they recognise it. If one IBAN carries several unrelated `names`, it
   is a payment provider (PayPal, Klarna, Amazon Payments): do not put them all on one account —
   ask, and use `overrides.rows` per row instead. `mapping.columns.counterparty_iban` says which
   column was read; if it is wrong or missing, call again with
   `columns='{"counterparty_iban": "<header>", "counterparty": "<header>"}'`. Only rows without an
   IBAN (card payments, cash) are grouped by name.

4. **Preview, then commit.** Show the user `counts`, the date range and anything flagged. Once
   they agree, call `commit_proposal(proposal_id, overrides='{"payees": {"<payee>":
   "<account>"}}')`, with overrides only for what should differ from the proposed `category`
   (overrides beat rules and history). It writes the parsed rows itself — do **not** re-type them into
   `add_transactions`. The server validates with bean-check and commits to git as one commit; rows
   already in the book are skipped. If it names accounts that are not open, confirm them with the
   user and call again with `open_new_accounts=true`. If it is refused, read the error, fix the
   overrides and retry — never leave the user thinking it saved when it didn't.

   **Remember the choices.** If the user chose accounts for payees, ask ONCE per import: "Save
   these accounts as rules for the next imports?" If yes, pass `remember=true`. Each chosen payee
   becomes a rule in `rules.beancount` (an IBAN as an `iban` rule, a name as an exact `payee`
   rule) in a second commit; the result's `remembered` says how many and its commit. If the
   book has no `rules.beancount` yet (`list_rules` → `rules_file`), say first that the file is
   created and included from `main.beancount`. A payment provider (one IBAN, many merchants)
   must not become an `iban` rule: put its rows in `overrides.rows` (never remembered) and
   suggest a `text` rule with `add_rule` instead.

5. **Report back** the commit id, how many landed, `categorised_by` (rule, history, override,
   none), how many were skipped as already imported, how
   many are still unclassified, and anything flagged. Suggest `/beancount:report` to see the
   updated numbers.

## Everything else

- **PDF statement, or a QIF / JSON export:** there is no importer for these yet. Extract the
  transactions (date, payee, amount, and whether each line is a debit or credit), open any missing
  accounts with `open_accounts`, show the user a preview and write them with `add_transactions`.
- **Plain-text description:** build the transactions directly from what the user said, preview
  them, and write them with `add_transactions`.
- In both cases call `list_accounts` first, map to existing accounts, make every transaction
  balance, and flag anything ambiguous with `!` rather than guessing.

Rules: never fabricate transactions that aren't in the source; keep the user's real payees and
dates; when unsure how to categorise, ask or flag rather than guess.

Write each answer to the user with the rules of the skill `beancount-voice`.
