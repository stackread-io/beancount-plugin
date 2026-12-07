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

- Follow `dev/ui-standard.md` for every UI element in prototypes and designs.
- For each new function, view, overview, report, import, check or message, start the skill
  `feature-design` (`.claude/skills/feature-design/SKILL.md`) before you write code.
- Load the core of `dev/ui-standard.md` and the modules of its load matrix. List them in the plan.
- Run `python3 tools/check_ui_standard.py <changed files>` on each changed UI file. Repair each finding.
- Present a plan first. Build only after approval.
- Commit only as `b0r1sp <b0r1sp@users.noreply.github.com>`.
- Write no Claude lines (Co-Authored-By, Claude-Session) in commits.
- Write no personal data in commits. The repository is public.
- `docs/` holds only documentation for end users. Put documentation for developers into `dev/`:
  UI standard, design catalogs, ADRs, research, architecture.
- Real book data stays local. Example: `plugin/report-ui-prototype/src/data/local.json` is in `.gitignore`.

## Mistakes that agents often make

- Formatting amounts with `Intl.NumberFormat('de-AT')`. Write "1.234,56 €" with the helper (F-1, F-14).
- Writing "Januar". Write "Jänner" (L-1, F-9).
- Starting a page with a row of metric tiles (AP-1).
- Writing a design without loading the modules of the load matrix.
- Copying a prototype into `main`. Write the code again in step 9 of the skill.
