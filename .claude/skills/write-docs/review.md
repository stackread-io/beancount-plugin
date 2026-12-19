# Review list for documentation

Use this list in step 4 of [`write-docs`](SKILL.md) and on the docs axis of the automated review
(step 9 of [`develop`](../develop/SKILL.md), [`afk.md`](../develop/afk.md#automated-review)).

Go through each item for each changed text and for each text that the change makes wrong. For
each finding, give the file and the line, the item number, what is wrong and the repair. Report
only findings that you can show in the diff or in the files.

Items 1 to 8 are "must" rules. Repair each finding. Items 9 to 14 are "prefer" rules. Repair the
finding, or write the reason into the PR, section "Review findings".

## Must

1. **Coverage of the change.** Each document that the ticket names under "End-user docs" and
   "Developer docs" is updated. Each document that the change makes wrong is updated: `README.md`,
   `plugin/README.md`, `docs/`, `dev/`, the skills, `AGENTS.md`, `CLAUDE.md`.
2. **Docs agree with the code.** Each command, tool, variable, path, file name and number in the
   changed docs exists and is spelled as in the code.
3. **One home.** Each fact has exactly one home. Each other mention is a link, with at most one
   line of summary ([`end-user.md`](end-user.md#one-home-for-each-fact)).
4. **Right reader, right place.** End-user text is in `README.md`, `plugin/README.md`, `docs/` or
   `.github/ISSUE_TEMPLATE/`. Developer text is in `dev/`, the skills, `AGENTS.md`,
   `CLAUDE.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md` or `THIRD_PARTY_LICENSES.md`
   ([table of readers](SKILL.md#readers)).
5. **Links.** Each relative link and each anchor resolves.
6. **Changelog.** A change that the end user can see has an entry in the fragment
   `changelog.d/<spec-n>.md` of its spec ([format](../../../changelog.d/README.md)). The change
   does not write into `docs/changelog.md`.
7. **Diagrams.** Each changed diagram source has a new PNG. The diagram uses the names of its
   source of truth.
8. **No personal data, no real book data.** The repository is public.

## Prefer

9. **Developer text rules.** Short sentences, one idea per sentence, active voice, steps as a
   numbered list, one word for one thing, no filler words
   ([developer text](../../../dev/language-standard.md#developer-text)).
10. **Templates.** A command page, a guide, a reference entry and a changelog entry follow their
    template in [`templates/`](templates/), in the order of the template.
11. **Real questions.** "Common questions" holds only questions from the
    [question hunt](end-user.md#question-hunt).
12. **Learn order.** A section of Learn starts with the problem. No concept is used before its home
    (forward mention).
13. **Text for agents.** A pointer names its branches with one trigger each. Each step has a clear
    gate. The text states the target behaviour, not only a prohibition. No line repeats a
    different file or the environment ([`developer.md`](developer.md#text-for-agents)).
14. **Size.** A skill router stays under its size limit. A long file moves reference behind a
    pointer.
