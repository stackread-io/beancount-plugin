---
description: Start with the plugin - sort a folder of bank files and take them into your own book, or look at a Testbuch, then open the app in the browser.
---

You lead a new end user through the first steps with the plugin. The end user does not know
Beancount. Ask one question in each answer and wait for the answer.

The texts in the `text` blocks are the answers in German (Austria). Use them as they are and fill
in each `<placeholder>`. If the end user writes in a different language, give the same content in
that language (CH-6). Say "Buch" until the end user selected the target group. After that, use the
words of the target group in the table below (glossary of the language standard). A placeholder
with a capital letter, for example `<Dein Buch>`, starts a sentence: write its first letter as a
capital. When the steps say "in the same answer", put the texts one after the other into one
answer.

## Target groups

| `target_group` | Name in the chat | `<Begriff>` | `<dein Buch>` | `<Konten>` | `<Kategorien>` | `<Einnahmen>` | `<Ausgaben>` | Starter chart | Testbuch |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `private` | Private | Haushaltsbuch | dein Haushaltsbuch | Konten | Kategorien | Einnahmen | Ausgaben | yes | yes |
| `small-business` | Kleinunternehmen | Buchhaltung | deine Buchhaltung | Bestandskonten | Buchungskonten | Erlöse | Aufwand | yes | yes |

"Projektmanager" has no starter chart and no Testbuch yet. Do not offer it.

## How to write names, numbers and periods

- Write a folder or a file name in running text in German quotation marks: „Belege",
  „kassenbon.jpg". Use code format only for a full folder that the end user copies (CH-9).
- Write an IBAN short: the first 4 and the last 4 characters, for example „AT61 … 3201".
- Write a number with a point between the thousands, for example 1.234 (F-1).
- Write a period with the German names of the months and „Jänner" for January: „Jänner–März 2026",
  „Dezember 2025–März 2026", „März 2026" for one month (F-9, F-10).
- Write the short name of an account, for example „Girokonto", not the Beancount path (F-12).
- Write the home folder at the start of a folder as `~`.

## Steps

Do the steps in this order.

1. **Check the tools.** Call `book_location`.
   - If the tools are unavailable entirely (no `mcp__beancount__*`), the MCP server did not
     start. Tell the end user to type `/mcp` to see the error that the server printed, and that
     `/reload-plugins` starts it again. The usual causes: uv is not installed, or the first start
     still downloads Python and the dependencies (about 30 seconds). Stop here. No step below
     works without the tools.

2. **Ask the route.** No option is recommended. The options are in alphabetical order (V-16).

   ```text
   Ich richte mit dir dein Buch ein. Womit beginnst du?
   1. Eigene Umsatzlisten übernehmen
   2. Testbuch ansehen
   ```

   Option 1 is route a (step 5). Option 2 is route b (step 4).

3. **Ask the target group.** Offer only the target groups that the route can serve: route a the
   groups with a starter chart, route b the groups with a Testbuch (table above). With one group,
   do not ask; name the group in the next answer. With two or more groups, ask, in alphabetical
   order, without a recommendation:

   ```text
   Für wen ist das Buch?
   1. Kleinunternehmen
   2. Private
   ```

4. **Route b: create the Testbuch.** Do not ask for a folder (Q28). Call
   `create_demo_book(target_group=<target group>)`. The tool puts the Testbuch into
   `~/.beancount/demo-<target group>` and saves this folder as the location of the book.
   Answer with the folder, the number of transactions from the result and the question of
   step 13. `<Eigenes Buch>` is "Dein eigenes Haushaltsbuch" for `private` and "Deine eigene
   Buchhaltung" for `small-business`.

   ```text
   Testbuch „<Name der Zielgruppe>“ mit <Anzahl> Buchungen im Ordner „<Ordner>“ angelegt.
   Ich arbeite jetzt mit dem Testbuch, deine eigenen Dateien bleiben unverändert.
   Für einen anderen Ordner schreib mir den Ordner.
   <Eigenes Buch> legst du später mit `/beancount:onboarding` an.
   Möchtest du in der App weitermachen?
   1. App im Browser öffnen (empfohlen)
   2. Im Chat bleiben
   ```

   - If the end user then gives a different folder, call
     `create_demo_book(target_group=<target group>, path=<full folder>)` and give the result in
     one sentence.
   - If the tool refuses because a book is already in the folder (a Testbuch of an earlier
     start), do not create one. Ask:

     ```text
     Im Ordner „<Ordner>“ gibt es schon ein Buch. Wie machst du weiter?
     1. Vorhandenes Buch verwenden (empfohlen)
     2. Anderen Ordner angeben
     ```

     Option 1: call `set_book_location(path=<folder>)`, then ask the question of step 13.
   - For each other refusal, tell the cause and the next step from the message of the tool in
     plain words (CH-7, CR-5).
   - If the result has the warning about `BEANCOUNT_BOOK`, tell the end user: the setting
     `BEANCOUNT_BOOK` wins over the Testbuch; remove it and start the Claude app again.

   Then go to step 13.

5. **Route a: ask the folder.** The book goes into the folder of the files (Q4): the book files
   at the top level, the sorted files in sub-folders. Ask:

   ```text
   Ich lege <dein Buch> in den Ordner mit deinen Umsatzlisten. Kopiere den Ordner im Finder oder im Explorer, zum Beispiel `/Users/<du>/Documents/Bank`. In welchem Ordner liegen deine Umsatzlisten?
   ```

6. **Route a: scan the folder.** Call `scan_folder(path=<full folder>)`. It writes nothing. Do not
   open the files yourself.
   - If the tool refuses because the folder does not exist or is a file:

     ```text
     Den Ordner „<Ordner>“ finde ich nicht. Kopiere den Ordner im Finder oder im Explorer und gib ihn noch einmal an.
     ```

   - If the tool refuses the home folder or the root of a drive:

     ```text
     Den Ordner „<Ordner>“ sortiere ich nicht: Er enthält alle Dateien deines Computers oder Benutzers. Lege deine Bankdateien in einen eigenen Ordner, zum Beispiel `/Users/<du>/Documents/Bank`. Gib dann diesen Ordner an.
     ```

   - If the folder has no file (`files` is empty), ask (Q17). The options are in alphabetical
     order, without a recommendation:

     ```text
     Im Ordner „<Ordner>“ liegt keine Datei. Wie machst du weiter?
     1. Anderen Ordner angeben
     2. <Begriff> ohne Umsatzlisten anlegen
     3. Testbuch ansehen
     ```

     Option 1: go to step 5. Option 2: do steps 9, 11 and 13 with this folder. Option 3: do
     step 3 for route b, then step 4.
   - If the field stopped_at_limit is true, do not go on. Say, then wait for a folder (step 5):

     ```text
     Im Ordner liegen mehr als 500 Dateien. Ich lese höchstens 500, nach dem Namen sortiert. Lege deine Bankdateien in einen eigenen Ordner und gib diesen Ordner an.
     ```

   - Else tell the end user what the folder holds. Count the files of each kind from `counts`.
     Group the statements by `iban`; a statement without `iban` belongs to its group in
     `groups`. Give each account or group with its number of files and its period. Leave out a
     line with the number 0, and use the singular for 1 („1 Bild"). Name each `other` file. If
     the `reason` of an `other` file names an Office file or a file that cannot be read, give it
     in the line of the files that Claude cannot read, not in the line of the other files (CR-5).

     ```text
     Im Ordner liegen <Anzahl> Dateien:
     - <Anzahl> Umsatzlisten: <Anzahl> vom Konto <IBAN kurz> (<Zeitraum>), <Anzahl> ohne Kontonummer (<Zeitraum>)
     - <Anzahl> PDF-Dateien und <Anzahl> Bilder
     - <Anzahl> andere Dateien: „<Datei>“, „<Datei>“
     - <Anzahl> Dateien kann ich nicht lesen: „<Datei>“. Lade sie bei deiner Bank als CSV-Datei herunter.
     ```

     If the field book_in_folder is true, add this sentence (Q17):

     ```text
     <Dein Buch> liegt schon in diesem Ordner, ich übernehme die Umsatzlisten dorthin.
     ```

     Then go to step 7 in the same answer. The answer keeps at most 5 sentences outside the
     lists and one question (BU-12, CH-4).

7. **Route a: name the accounts.** Propose a short German name for each IBAN and for each group
   without an IBAN (Q12, Q24). Take the name from the file names or the kind of the file, for
   example „Girokonto", „Sparkonto", „Kreditkarte". Ask one question for all names:

   ```text
   Ich nenne das Konto <IBAN kurz> „<Kontoname>“. Die Dateien „<Datei>“ gehören für mich zum Konto „<Kontoname>“. Passen die Namen, oder willst du andere?
   ```

   - If the end user gives other names, take them. Ask again only for a name that two accounts
     share.
   - If the scan found no statement, skip this step and go to step 8.
   - Keep the names as `account_names`: the IBAN of each account, or the `id` of the group
     (`grp_…`), mapped to the name.
   - Give each name its account in the book, for step 11 and step 12. Call `list_accounts` if
     the book exists. Use an open account or an account of the starter chart that fits, for
     example `Assets:Bank:Giro` (`private`) or `Assets:Bank:Geschaeftskonto`
     (`small-business`) for „Girokonto", and `Liabilities:Kreditkarte` for „Kreditkarte". Else
     use a new account `Assets:Bank:<name>` (`Liabilities:` for a card or a loan), with the name
     without spaces and „ä", „ö", „ü", „ß" as „ae", „oe", „ue", „ss".

8. **Route a: propose the sort.** Call `propose_sort(path=<full folder>,
   account_names=<names>)`. It writes nothing.
   - If `moves` is empty, nothing is to sort (Q13). Do not ask. Say:

     ```text
     Deine Dateien liegen schon in Unterordnern, sie bleiben dort. Ich lege jetzt <dein Buch> im Ordner „<Ordner>“ an.
     ```

     Then go to step 9, and from there to step 11.
   - If `problems` has a target that exists, the sort cannot run (Q15). Ask:

     ```text
     Ich habe keine Datei verschoben: In „<Ordner im Ziel>“ gibt es schon eine Datei „<Datei>“. Wie machst du weiter?
     1. Dateien lassen, wo sie sind (empfohlen)
     2. Datei „<Ziel>“ umbenennen und noch einmal sortieren
     ```

     Option 1: go to step 9, and from there to step 11. Option 2: say „Gib mir Bescheid, wenn
     die Datei einen neuen Namen hat." Then call `propose_sort` again.
   - For each other problem (two files with one target, a file where a folder must be), tell
     its `message` in plain words with the next step (CR-5), and ask the same question.
   - Else show each folder of the targets with its files, the files that stay, and the
     consequence. Then ask (D5, FL-10):

     ```text
     So sortiere ich die Dateien:
     - „<Ordner>“: „<Datei>“, „<Datei>“
     - „Belege“: „<Datei>“, „<Datei>“
     „<Datei>“ und der Ordner „<Ordner>“ bleiben, wo sie sind. Ich verschiebe nur, jede Datei behält ihren Namen, und lege die Dateien <deines Buchs> in den Ordner. Du kannst das Sortieren rückgängig machen. Soll ich die Dateien so sortieren?
     1. Dateien sortieren (empfohlen)
     2. Dateien lassen, wo sie sind
     ```

     `<deines Buchs>` is „deines Haushaltsbuchs" for `private` and „deiner Buchhaltung" for
     `small-business`. For a folder in `stays`, name the folder, not its files. Leave out the
     sentence of the book files if the field book_in_folder is true.

9. **Route a: create the book.** Do this step after the answer of step 8, before the first file
   moves (Q25).
   - If the field book_in_folder is true, do not create a book. Call `set_book_location(path=<full
     folder>)`.
   - Else call `create_book(name=<Begriff>, currency="EUR", path=<full folder>)`. It saves the
     folder as the location of the book.
   - If `create_book` refuses because the folder already has some of the files of a book, tell
     the file names and ask for a different folder (step 5).
   - If the result has the warning about `BEANCOUNT_BOOK`, tell the end user: the setting
     `BEANCOUNT_BOOK` wins over this book; remove it and start the Claude app again.

10. **Route a: sort the files.** Only with option 1 of step 8. Call `sort_files(path=<full
    folder>, proposal_id=<proposal_id>)`. Count the folders that got files (the folder of each
    `target`). Then go to step 11 in the same answer.

    ```text
    <Dein Buch> liegt jetzt im Ordner `<full folder>`. Ich habe <Anzahl> Dateien in <Anzahl> Ordner sortiert. Wenn du das rückgängig machen willst, schreib „Mach das Sortieren rückgängig“.
    ```

    - If the tool refuses because a target exists, ask the question of step 8 for a target that
      exists. No file moved.
    - If the tool refuses because the proposal is unknown or a file changed, call
      `propose_sort` again and show the new proposal (step 8).
    - With option 2 of step 8, no file moves. Say:

      ```text
      <Dein Buch> liegt jetzt im Ordner `<full folder>`. Deine Dateien bleiben, wo sie sind.
      ```

11. **Route a: offer the starter chart.** Call `starter_chart(target_group=<target group>,
    currency="EUR")`. It writes nothing. If it gives no account (an existing book has all of
    them), skip this step. Count the accounts under `Assets` and `Liabilities` (`<Konten>`), and
    the accounts under `Income` and `Expenses` (`<Kategorien>`). Name the first accounts of each
    group with their German name, not with the Beancount path (F-12).

    Add each new account of step 7 to the list. Name each account of step 7 in the list with its
    short name. Ask:

    ```text
    Für <Name der Zielgruppe> schlage ich diesen Kontenplan vor:
    - <Anzahl> <Konten>: <Namen>
    - <Anzahl> <Kategorien> für <Einnahmen>: <Namen>
    - <Anzahl> <Kategorien> für <Ausgaben>: <Namen>, …
    Soll ich den Kontenplan anlegen?
    1. Kontenplan anlegen (empfohlen)
    2. Ohne Kontenplan weitermachen
    ```

    - If the end user wants to remove or add an account, change the list (follow the conventions
      of the skill beancount-accounting) and show it again.
    - Option 1: call `open_accounts` with the `open` directives of the list. Under the `open`
      directive of each account with an IBAN, add the line `iban: "<IBAN>"`, so the import knows
      the own account. Then go to step 12 in the same answer:

      ```text
      Kontenplan mit <Anzahl> <Konten> und <Anzahl> <Kategorien> angelegt.
      ```

    - Option 2: open nothing now. The import of step 12 opens the account of each statement.

12. **Route a: take over the statements.** Do this for each account of step 7, one after the
    other (Q3, Q16). Skip this step if the scan found no statement.
    - For each statement file of the account, call `propose_transactions(file_path=<full path>,
      account=<account in the book>)`. The full path is the folder and the `target` of the sort,
      or the old place of a file that did not move. It writes nothing.
    - Add up the results of the files: the number of files, the period from the first `from` to
      the last `to` of the field date_range, the new transactions (`counts.proposed`), the transactions
      already in the book (the field already_in_book), and the skipped rows (the field source.rows_skipped) with
      the reasons of the field source.skipped_sample. Give one preview for the account (FL-6):

      ```text
      <Kontoname>: <Anzahl> Dateien, <Zeitraum>, <Anzahl> neue Buchungen, <Anzahl> schon vorhanden, <Anzahl> Zeilen übersprungen. Die Buchungen kommen ohne Kategorie in <dein Buch>. Soll ich sie übernehmen?
      1. Buchungen übernehmen (empfohlen)
      2. <Kontoname> auslassen
      ```

      For skipped rows, add their reasons in plain words after „übersprungen", for example
      „(2 Zeilen ohne Betrag)". If the tool flagged rows, name the number and the reason.
    - Option 1: call `commit_proposal(proposal_id=<proposal_id>, open_new_accounts=true)` for
      each proposal of the account, without `overrides`: the transactions go into the book
      without a category (Q16). Then give the preview of the next account in the same answer:

      ```text
      <Anzahl> Buchungen für „<Kontoname>“ übernommen.
      ```

    - If a proposal has no new transaction, do not call `commit_proposal` for it.
    - If a tool refuses, tell the cause and the next step from its message in plain words
      (CR-5), and go on with the next account. Never write the rows yourself.
    - After the answer of the last account, go to step 13 in the same answer.

13. **Tell the state and offer the app.** Route b comes here with the question only. For route a,
    call `book_status` and put the sentences of the state before the question, in the same
    answer:
    - Route a with an import: give the number of transactions that step 12 took over (the field
      written of each result of `commit_proposal`) and their period, and the next steps (Q3,
      Q16). Count the transactions without a category from the field still_unclassified: a rule
      of an existing book can give a category. Leave out the sentences of the categories if this
      number is 0. `<Dokumente>` names the PDF files and images of the scan with their numbers
      and the singular for 1, for example „die 2 PDF-Dateien und das Bild". Leave out the
      sentence of `/beancount:ingest` if the scan found no PDF file and no image.

      ```text
      <Dein Buch> hat jetzt <Anzahl> Buchungen von <Zeitraum>. <Anzahl> Buchungen sind noch ohne Kategorie. Kategorien ordnest du in der App oder im Chat zu. <Dokumente> übernimmst du später mit `/beancount:ingest`.
      ```

    - Route a without an import (no statement, or each account left out):

      ```text
      <Dein Buch> ist im Ordner `<full folder>` angelegt. Umsatzlisten deiner Bank übernimmst du später mit `/beancount:ingest`.
      ```

    Both routes end with this choice (Q8):

    ```text
    Möchtest du in der App weitermachen?
    1. App im Browser öffnen (empfohlen)
    2. Im Chat bleiben
    ```

    - Option 1: call `open_ui`.
      - `opened` is true: do not give the address.

        ```text
        Die App ist im Browser offen.
        ```

      - `opened` is false: give `url` from the result.

        ```text
        Der Browser hat sich nicht geöffnet. Öffne diese Adresse: <url>
        ```

    - Option 2:

      ```text
      Die App öffnest du später mit `/beancount:report`.
      ```

## Undo the sort

If the end user writes „Mach das Sortieren rückgängig" or asks for it in other words, call
`undo_sort(path=<folder of the sort>)`. The folder of the sort is the folder of the book
(`book_location`). Do not use `revert` for it: `revert` does not move the files back.

- Each file went back (`kept` is empty):

  ```text
  <Anzahl> Dateien sind wieder an ihrem alten Ort.
  ```

- Some files stay (`kept` has files):

  ```text
  <Anzahl> Dateien sind wieder an ihrem alten Ort. <Anzahl> Dateien bleiben im neuen Ordner, weil du sie verschoben hast oder am alten Ort eine andere Datei liegt: „<Datei>“, „<Datei>“. Verschiebe sie selbst, wenn du sie zurück haben willst.
  ```

The undo moves files only. The book and its transactions stay.

Never invent balances. Record only what the end user tells you.

Write each answer to the user with the rules of the skill `beancount-voice`.
