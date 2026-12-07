# Working rules for this repository

## Summaries

Write every summary to the user in German, in the style of ASD-STE100 (Simplified Technical
English) carried over to German:

- Write short sentences: instructions at most 20 words, descriptions at most 25 words.
- Write one idea per sentence.
- Use the active voice. Write instructions in the imperative.
- Always use the same word for one thing. A word has only one meaning.
- Use no filler words, no colloquial language and no figures of speech.
- Write steps as a numbered list. Write results as a bulleted list.
- Give numbers, names, files and commands exactly.
- Write short paragraphs of at most six sentences.

## Check from the user's point of view

- Think from the user's point of view. Check the path the user takes.
- Prototypes: check briefly. Start `npm run dev`, open the changed page, read the console, click the changed feature once.
- Prototypes: no fresh clone, no full test suite, no clicking through every page.
- Code for `main`: check fully. Fresh clone, `npm run dev`, `npm run build`, test suite.
- Before every commit, run `git status --short --ignored` to check that git ignores no needed file.

## Way of working

- Follow `docs/ui-standard.md` for every UI element in prototypes and designs.
- Present a plan first. Build only after approval.
- Commit only as `b0r1sp <b0r1sp@users.noreply.github.com>`.
- Write no Claude lines (Co-Authored-By, Claude-Session) in commits.
- Write no personal data in commits. The repository is public.
- Real book data stays local. Example: `plugin/report-ui-prototype/src/data/local.json` is in `.gitignore`.
