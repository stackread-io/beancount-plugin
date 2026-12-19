# Working rules for this repository

These rules apply to each agent that works in this repository: Claude, Codex, Cursor and others.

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

## Shell commands

Each of these rules prevents a permission prompt for the developer.

- Run one command in each shell call. Do not chain commands with `;` or `&&`.
- Pipe only into read-only filters: `grep`, `head`, `tail`, `wc`, `sort`.
- Do not use `cd` in a command. Use paths from the working directory.
- Use no shell variables and no command substitution (`$(…)`, backticks). Write the values out.
  Example: `git diff origin/main...<branch>`, not `MB=$(git merge-base …)`.
- Do not run Python from a heredoc or `-c`. Write the script to a temporary file, then run the file.
- If your agent has a sandbox, run each command in it. Leave the sandbox only after a command
  failed because of the sandbox. Never leave it for diagnosis.

## Skills

The skills of this repository are folders in `.claude/skills/`. Each `SKILL.md` has the steps.
To start a skill, call it with the skill tool of your agent. If your agent has no skill tool, read
its `SKILL.md` and follow the steps.

| Skill | Path |
| --- | --- |
| `develop` | `.claude/skills/develop/SKILL.md` |
| `feature-design` | `.claude/skills/feature-design/SKILL.md` |
| `write-docs` | `.claude/skills/write-docs/SKILL.md` |

## Way of working

- For each change (function, view, report, import, check, message, fix, refactoring, docs),
  start the skill `develop` (`.claude/skills/develop/SKILL.md`) before you write code. It
  calls `feature-design` for the UI classes K1 to K3.
- `develop` replaces "plan first, build after approval": the developer releases the tickets in
  step 5. Build only released tickets (label `ready-for-agent`), or a finding fix that the
  developer started.
- In an AFK session (phase B of `develop`), do not ask and wait. Write each assumption into the PR.
  Merge the ticket PR into the spec branch at the end. The coordinator archives the session.
- Branch names never contain "claude". A spec branch is `spec/<spec-n>-<slug>`, a ticket branch
  is `ticket/<n>-<slug>`, a finding branch is `finding/<n>-<slug>` (`<n>` is the number of the
  `finding` issue), a release branch is `release/<version>`. The slug has at most 5 words, in
  lower case, with hyphens.
- Merge into `main` only the spec PR, a finding PR or a release PR, and only after the developer
  approves it in the session. A GitHub comment is not an approval. Never push to `main` directly.
  The release procedure is in `dev/README.md`, section "Make a release".
- Sort each finding: a problem that you see beside the current work. A finding is critical in
  these cases:
  - It blocks the merge or the release of the current goal.
  - `main` is red.
  - It can lose book data or harm security.

  Fix a critical finding in the current work, on the current branch. File each other finding as
  an issue with the label `finding`, then continue the main work. The steps are in
  `.claude/skills/develop/findings.md`.
- Before you file a finding or open a spec, search the open issues with the labels `finding`,
  `spec` and `ticket`. On a match, write a comment on that issue instead.
- Follow `dev/design-standard.md` for the design and `dev/language-standard.md` for all text.
- For each change of documentation (`README.md`, `docs/`, `dev/`, a skill, `AGENTS.md`,
  `CLAUDE.md`), start the skill `write-docs` (`.claude/skills/write-docs/SKILL.md`). Step 8 of
  `develop` calls it.
- Load both cores and the modules of their load matrices. List them in the plan or the ticket.
- Run `python3 tools/check_ui_standard.py <changed files>` on each changed UI file. Repair each finding.
- Commit only as `b0r1sp <b0r1sp@users.noreply.github.com>`.
- Write no agent lines (Co-Authored-By, Claude-Session) in commits.
- Write no "Generated by Claude Code" or "Generated with Claude Code" line in issue bodies and PR
  descriptions. The rule covers only lines that the agent writes. The GitHub connection of the
  cloud sessions adds the line itself. Do not try to remove or bypass it.
- Write no personal data in commits. The repository is public.
- `docs/` holds only documentation for end users. Put documentation for developers into `dev/`:
  design and language standards, design catalogs, ADRs, research, architecture, workflow.
- Update the docs in the same PR as the code (step 8 of `develop`).
- Real book data stays local. Example: `plugin/ui/src/data/local.json` is in `.gitignore`.
- In a ticket session, do not commit `plugin/mcp/beancount_mcp/webui/` (the shipped page). The
  coordinator builds it in step 12 of `develop`.

## Mistakes that agents often make

- Formatting amounts with `Intl.NumberFormat('de-AT')`. Write "1.234,56 €" with the helper (F-1, F-14).
- Writing "Januar". Write "Jänner" (L-1, F-9).
- Starting a page with a row of metric tiles (AP-1).
- Writing a design without loading the modules of the two load matrices.
- Using an EUI component without reading its page on eui.elastic.co (CR-15).
- Writing an inline `style` or a `css` prop where EUI has a prop (IM-2).
- Copying a prototype into `main`. Write the code again in phase B of `develop`.
- Building before the release of the tickets, or asking and waiting during an AFK session. A
  finding fix that the developer started needs no ticket.
- Stopping after the release instead of starting phase B in the same turn.
