# ADR 0018: /beancount:onboarding sorts a folder of bank files, creates the book in it and opens the app

Status: accepted, 2026-12-18

## Context

Spec #130, steps 1 to 7 of the user journey of 2026-12-12: a new end user installs the plugin,
starts one command, gives a folder of downloaded bank files, gets a sorted folder and a book, and
continues in the app "Haushaltsbuch" in the browser. Before the change, `/beancount:init` created
an empty book in a folder and offered a starter chart. The end user had to find the import
commands alone. UI class K2: the change adds steps to the flow of an existing command (chat
answers, tool messages, end-user docs). No page.

## Decision

- The command gets the name `/beancount:onboarding` (`plugin/commands/onboarding.md`).
  `init.md` goes away; each use of `/beancount:init` changes (Q9, Q10).
- Flow (plan §3, model chat plan §11): route (own files or Testbuch), target group, folder,
  scan, names of the accounts, proposal of the sort, book, sort, chart, one import preview for
  each account, summary, question for the app. Spec #130 takes over ticket #55 of spec #48
  (Q1, Q7).
- One folder holds the files and the book (Q4). The sort uses German folders:
  `Umsatzlisten/<Konto>/<Jahr>/` and `Belege/` (Q11, Q29). No file gets a new name. Other files
  and files in sub-folders stay (Q11, Q13).
- New MCP tools read the folder and move the files, not Claude (Q5): a scan (counts, kinds, IBAN,
  period; groups of files without an IBAN, Q24), a sort with a check of all moves first, all or
  nothing, no overwrite, no delete (Q15), a record `sortierung.json` in the history of the book
  and an undo (Q14, Q25).
- The bank exports go into the book with the importer, one preview and one yes for each account,
  without a category (Q3, Q16, FL-6). PDF files and images are only sorted.
- At the end, a numbered choice opens the app with `open_ui` (Q8, spec #71). No button in the
  chat.
- The chat texts follow the rules of spec #129 (`beancount-voice`, the limits for one chat
  answer, words of the tools, CH-9 for names, Q22, Q29).
- A new rule in `dev/design-standard/flows.md` for a flow that moves files of the user: FL-10
  (Q20).
- Pattern: PT-0, with the preview of FL-6. Rules: CR-11, FL-1, FL-6, FL-10, P-2, V-14, V-16,
  CR-2, CR-5, E-12 to E-14, F-9, F-10, F-12, L-22, ST-1, ST-2.

## Alternatives

- Keep `/beancount:init` next to a new command: two commands for one task (V-11, P-2).
- Two folders, one for the files and one for the book: the journey asks for one target folder.
- Claude reads and moves the files with its own file tools: a different result in each run, the
  rows pass through Claude, and the tools differ between Cowork and the Code tab.
- The Beancount layout of `option "documents"` (account path, a date in the file name, REF-BD1 to
  REF-BD3): English account paths as folder names (F-12, AP-6), and new file names that the
  Bank Austria importer and the end user do not expect.
- A sort without an undo, as beangulp and hledger (REF-BD2, REF-H1): FL-1 prefers an undo.
- An import for each file with the full flow of `/beancount:ingest`: 12 previews and a question
  for each payee in a first session.

## Consequences

- The tickets for the tools (scan, sort, undo) and for the rule in `flows.md` can start before
  spec #129 is on `main`. The tickets that change command files or docs wait for the merge of
  spec #129 (Q23).
- The rename touches each use of `/beancount:init` on `main` (37 files on 2026-12-18): app text,
  tool messages, docs, tests, the example of L-22.
- Ticket #55 of spec #48 closes with a link to the ticket of #130 that builds route b.
- The command does not ask for the name of the end user (Q27).
- Accepted conflicts: D6 of the spec (a button) becomes a numbered choice; Q7 changes Q28 of
  spec #48 (route first); CH-5 of spec #129 (folder names as paths in code format); the folder
  layout differs from REF-BD1.
- The gaps of the standards are in `review.md` of the run folder.

## Sources

- Prototype and run folder: branch `proto/2026-12-13-init-first-journey`, folder
  `dev/design/runs/2026-12-13-init-first-journey/`, logic prototype `tools/proto_scan_folder.py`.
  The run folder and the prototype are not on `main`.
- References: REF-BD1, REF-BD2, REF-BD3, REF-P1 and REF-H1 in
  [`dev/design/references.md`](../design/references.md). Spec #130 and the run folder name the
  first three REF-B1 to REF-B3. On `main`, REF-B1 is beanahead ([ADR 0015](0015-settings-pages-read-only.md)).
