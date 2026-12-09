# Working rules for this repository

## Replies to the developer

Reply to the developer in the language of the developer's message, in the style of ASD-STE100
(Simplified Technical English). For a language other than English, carry the rules over to that
language:

- Write short sentences: instructions at most 20 words, descriptions at most 25 words.
- Write one idea per sentence.
- Use the active voice. Write instructions in the imperative.
- Always use the same word for one thing. A word has only one meaning.
- Use no filler words, no colloquial language and no figures of speech.
- Write steps as a numbered list. Write results as a bulleted list.
- Give numbers, names, files and commands exactly.
- Write short paragraphs of at most six sentences.

The full rules for all text of this repository, with the language for each audience, are in
`dev/language-standard.md`.

## Check from the user's point of view

- Think from the user's point of view. Check the path the user takes.
- Prototypes: check briefly. Start `npm run dev`, open the changed page, read the console, click the changed feature once.
- Prototypes: no fresh clone, no full test suite, no clicking through every page.
- Code for `main`: check fully. Run `tools/check.sh` (tests, UI standards checker, builds) and the
  path of the end user once. The CI runs the same command.
- Before every commit, run `git status --short --ignored` to check that git ignores no needed file.

## Way of working

- For each change (function, view, report, import, check, message, fix, refactoring, docs),
  start the skill `develop` (`.claude/skills/develop/SKILL.md`) before you write code. It
  calls `feature-design` for the UI classes K1 to K3.
- `develop` replaces "plan first, build after approval": the developer releases the tickets in
  step 5. Build only released tickets (label `ready-for-agent`).
- In an AFK session (phase B of `develop`), do not ask and wait. Write each assumption into the PR.
  Open a draft PR to `main` at the end. Never merge.
- Follow `dev/design-standard.md` for the design and `dev/language-standard.md` for all text.
- For each change of documentation (`README.md`, `docs/`, `dev/`, a skill, `CLAUDE.md`), start
  the skill `write-docs` (`.claude/skills/write-docs/SKILL.md`). Step 8 of `develop` calls it.
- Load both cores and the modules of their load matrices. List them in the plan or the ticket.
- Run `python3 tools/check_ui_standard.py <changed files>` on each changed UI file. Repair each finding.
- Commit only as `b0r1sp <b0r1sp@users.noreply.github.com>`.
- Write no Claude lines (Co-Authored-By, Claude-Session) in commits.
- Write no personal data in commits. The repository is public.
- `docs/` holds only documentation for end users. Put documentation for developers into `dev/`:
  design and language standards, design catalogs, ADRs, research, architecture, workflow.
- Update the docs in the same PR as the code (step 8 of `develop`).
- Real book data stays local. Example: `plugin/report-ui-prototype/src/data/local.json` is in `.gitignore`.

## Mistakes that agents often make

- Formatting amounts with `Intl.NumberFormat('de-AT')`. Write "1.234,56 €" with the helper (F-1, F-14).
- Writing "Januar". Write "Jänner" (L-1, F-9).
- Starting a page with a row of metric tiles (AP-1).
- Writing a design without loading the modules of the two load matrices.
- Copying a prototype into `main`. Write the code again in phase B of `develop`.
- Building before the release of the tickets, or asking and waiting during an AFK session.
