# Research: Show the correct balance of each account over time

| Question | What exists (file, branch, tool or URL) | Decision | Reason |
| --- | --- | --- | --- |
| How does the chart calculate a balance at a month end? | `balanceAtMonthEnd()` in `plugin/ui/src/konten/accountTree.ts`: the balance of `today` minus the postings in euro after the month end. `kontenplanChartConfig()` in `plugin/ui/src/konten/kontenplanChart.ts` drops each row with a value `null`. | build new | The UI cannot know a price of an earlier month. See the defects below. |
| Defect 1: a row with a position has no line. | `balanceAtMonthEnd()` gives `null` for a row with `units`, and for a row with a later posting in a different currency. The test `accountTree.test.ts` (lines 179 to 187) fixes this behaviour. A broker row with a cash account and a securities account shows only the cash line. The title and the text below the chart do not name the missing row. | build new | The data has only the price of `today`. |
| Defect 2: a `pad` is in the balance, not in the entries. | `book_accounts()` in `plugin/mcp/beancount_mcp/reportbook.py` counts the transactions with the flag "P". `book_entries()` leaves them out. So `balanceAtMonthEnd()` gives a wrong value for each month before the date of a `pad`. | build new | Read from the code. No test covers it. |
| Is the value of a pure euro account correct? | Yes, for each month after the last `pad`: balance of `today` minus the later postings is the sum of the postings from the first day. | reuse the result as a test case | The new values must agree with it. |
| Where does the balance of `today` come from? | `book_accounts()`: the sum of each posting up to `today`; a position counts at the last `price` on or before `today` (`prices.get_price`). `null` without a price. | adapt | The same function can give the value at each month end. `prices.get_price(price_map, pair, date)` takes a date. |
| Which contract does the page read? | `ReportAccount` in `reportbook.py`, generated into `plugin/ui/src/api/types.gen.ts` (`tools/gen_ui_types.py`). Rule of the module: "Add a field for a new need. Do not change a field." | adapt | Add a field. |
| Which test data has a position? | `tests/fixtures/book_private/` (`Assets:Depot:Wertpapiere`, FONDS, 3 prices, purchases and one sale). UI: `plugin/ui/src/demo/` and `accountTree.test.ts` (`Assets:Depot`). No test data has a `pad` or a broker with a cash account. | adapt | Add a broker with a cash account, a `pad` and balance checks. |
| How do other tools value a position over time? | REF-B5 (Fava tree table): a switch "At Cost", "At Market Value", "Units". REF-V1: "At Market Value" shows each position at the last price. REF-B4: the account page shows balances per interval. | reuse (market value) | The balance of `today` already uses the market value (spec #133, Q10). |
| Which text does the chart have for a note? | `TimeChart` has `subtitle` and `explanation` (a text line below the plot, PT-12). `kontenplanChart.ts` uses `explanation` for the running month. | reuse | No new element. |
| Does the glossary have "Saldo"? | No row "Saldo" in `dev/language-standard/glossary.md`. It has "Saldoprüfung", "Gebucht" and "Nettovermögen". | build new | Add a row (V-11). |
| Branches that are not merged | `spec/48-…` (PR #421), `spec/425-…`, `ticket/432-…`, `screenshots/189-…`: none changes `plugin/ui/src/konten/` or `book_accounts()`. | — | No base on a branch. |

## Not found

- The case of the developer (review of 2026-12-20). The real book is local. No session of the
  cloud can read it. Q1 of the plan asks the developer.

## New references

None. The research used only the repository and the reference catalog.
