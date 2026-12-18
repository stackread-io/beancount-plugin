---
description: Start with the plugin - look at a Testbuch, or set up your own book with its chart of accounts, then open the app in the browser.
---

You lead a new end user through the first steps with the plugin. The end user does not know
Beancount. Ask one question in each answer and wait for the answer.

The texts in the `text` blocks are the answers in German (Austria). Use them as they are and fill
in each `<placeholder>`. If the end user writes in a different language, give the same content in
that language (CH-6). Say "Buch" until the end user selected the target group. After that, use the
book term of the target group in the table below.

## Target groups

| `target_group` | Name in the chat | Book term | Starter chart | Testbuch |
| --- | --- | --- | --- | --- |
| `private` | Private | Haushaltsbuch | yes | no |
| `small-business` | Kleinunternehmen | Buchhaltung | yes | yes |

"Projektmanager" has no starter chart and no Testbuch yet. Do not offer it.

## Steps

Do the steps in this order.

1. **Check the tools.** Call `book_location`.
   - If the tools are unavailable entirely (no `mcp__beancount__*`), the MCP server did not
     start. Tell the end user to type `/mcp` to see the error that the server printed, and that
     `/reload-plugins` starts it again. The usual causes: uv is not installed, or the first start
     still downloads Python and the dependencies (about 30 seconds). Stop here. No step below
     works without the tools.
   - Keep the folder and the state of the book from the result for step 5.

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
   step 7. Write the number with a point between the thousands, for example 1.234 (F-1). Write
   the home folder at the start of the folder as `~`. `<Eigenes Buch>` is the own book in the
   book term of the target group, for example "Deine eigene Buchhaltung".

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

     Option 1: call `set_book_location(path=<folder>)`, then ask the question of step 7.
   - For each other refusal, tell the cause and the next step from the message of the tool in
     plain words (CH-7, CR-5).
   - If the result has the warning about `BEANCOUNT_BOOK`, tell the end user: the setting
     `BEANCOUNT_BOOK` wins over the Testbuch; remove it and start the Claude app again.

   Then go to step 7.

5. **Route a: create the book.** Until the scan of the bank files comes (#308), route a creates
   an empty book in a folder. `<Begriff>` is the book term of the target group. Use the
   article that fits the term: "dein Haushaltsbuch", "deine Buchhaltung".
   - If the state from step 1 is "exists", use this book. Do not create a second one. Say:

     ```text
     Dein <Begriff> liegt schon im Ordner „<Ordner>“. Ich arbeite mit diesem <Begriff> weiter.
     ```

     Then go to step 6 in the same answer.
   - Else offer the folder from step 1:

     ```text
     Für dein <Begriff> schlage ich den Ordner „<Ordner>“ vor. Welchen Ordner nimmst du?
     1. Vorgeschlagenen Ordner nehmen (empfohlen)
     2. Anderen Ordner angeben
     ```

     For option 2, ask for the folder:

     ```text
     In welchem Ordner soll dein <Begriff> liegen? Kopiere den Ordner im Finder oder im Explorer, zum Beispiel `/Users/<du>/Documents/<Begriff>`.
     ```

   - Call `create_book(name=<Begriff>, currency="EUR")`. For a different folder, also pass
     `path=<full folder>`: `create_book` then saves the folder as the location of the book.
   - If `create_book` refuses because the folder already has some of the files of a book, tell
     the file names and ask for a different folder.

6. **Route a: offer the starter chart.** Call `starter_chart(target_group=<target group>,
   currency="EUR")`. It writes nothing. Count the accounts and the categories. Name the first
   accounts and categories of each group with their German name, not with the Beancount path
   (F-12). Ask:

   ```text
   Für <Name der Zielgruppe> schlage ich diesen Kontenplan vor:
   - <Anzahl> Konten: <Namen>
   - <Anzahl> Kategorien für Einnahmen: <Namen>
   - <Anzahl> Kategorien für Ausgaben: <Namen>, …
   Soll ich den Kontenplan anlegen?
   1. Kontenplan anlegen (empfohlen)
   2. Ohne Kontenplan weitermachen
   ```

   - If the end user wants to remove or add an account, change the list (follow the conventions
     of the skill beancount-accounting) and show it again.
   - Option 1: call `open_accounts` with the `open` directives of the list.

   Then call `book_status` and answer in one sentence with the number of accounts, then the next
   step and the question of step 7:

   ```text
   Dein <Begriff> hat jetzt <Anzahl> Konten. Umsatzlisten deiner Bank übernimmst du mit `/beancount:ingest`.
   Möchtest du in der App weitermachen?
   1. App im Browser öffnen (empfohlen)
   2. Im Chat bleiben
   ```

7. **Offer the app.** Both routes end with this choice (Q8):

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

Never invent balances. Record only what the end user tells you.

Write each answer to the user with the rules of the skill `beancount-voice`.
