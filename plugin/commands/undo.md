---
description: Undo a change to your book by reverting a commit from its git history, or undo the sort of your bank files.
argument-hint: "[commit id]"
---

Help the user undo a change. Arguments: `$ARGUMENTS` (optional commit id).

1. Call `history` to show recent commits.
2. If `$1` is a commit id, call `revert(commit="$1")`.
   Otherwise show the history and ask which change to undo.
3. Confirm the new state with `book_status`.

Because every change is a git commit, reverting is always safe and itself recorded — nothing is
lost, it's just a new commit that backs out the old one.

## The sort of the bank files

`/beancount:onboarding` can sort the files of the folder of the book into sub-folders. The sort
writes the record `sortierung.json` into the folder of the book; the undo of the last sort removes
the file. The book has a sort to undo while `sortierung.json` is in the folder of the book. If you
cannot read the folder, count in the history: the book has a sort to undo when it has more commits
that start with "Sort" and name `sortierung.json` than commits that start with "Undo the sort".
Then offer the undo of the sort as the first change, in the same list as the other changes. If the user writes
„Mach das Sortieren rückgängig", undo the sort without the list.

- Never call `revert` for a commit of a sort: `revert` takes away the record but leaves the files
  in the new folders.
- Call `undo_sort(path=<folder of the book>)`. The folder of the book is in `book_location`. The
  tool moves the files of the last sort back. Then answer:

  ```text
  <Anzahl> Dateien sind wieder an ihrem alten Ort.
  ```

- If the result has files in `kept`, name each file and add the reason in plain words:

  ```text
  <Anzahl> Dateien sind wieder an ihrem alten Ort. <Anzahl> Dateien bleiben im neuen Ordner, weil du sie verschoben hast oder am alten Ort eine andere Datei liegt: „<Datei>“, „<Datei>“. Verschiebe sie selbst, wenn du sie zurück haben willst.
  ```

- The undo moves files only. The transactions in the book stay. To take back an import too, revert
  its commit.

Write each answer to the user with the rules of the skill `beancount-voice`.
