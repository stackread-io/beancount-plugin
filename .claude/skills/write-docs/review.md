# Review list for documentation

Use this list in step 4 of [`write-docs`](SKILL.md). The standards sub-agent of the skill
[`review`](../review/SKILL.md) also uses it (step 9 of [`develop`](../develop/SKILL.md)).

Go through each item for each changed text and for each text that the change makes wrong. For
each finding, give the file and the line, the item number, what is wrong and the repair. Report
only findings that you can show in the diff or in the files.

Items 1 to 8 are "must" rules. Repair each finding. Items 9 to 14 are "prefer" rules. In step 4
of `write-docs`, repair the finding, or write the reason into the PR, section "Review findings".
In the skill `review`, they give "should" findings
([Act on the findings](../review/SKILL.md#act-on-the-findings)).

## Must

1. **Coverage of the change.** Each document that the ticket names under "End-user docs" and
   "Developer docs" is updated. Each document that the change makes wrong is updated: the
   end-user docs and the developer docs of the config
   ([`.claude/workflow/config.md`](../../workflow/config.md), section "Docs"), the skills,
   `AGENTS.md`, `CLAUDE.md`.
2. **Docs agree with the code.** Each command, tool, variable, path, file name and number in the
   changed docs exists and is spelled as in the code.
3. **One home.** Each fact has exactly one home. Each other mention is a link, with at most one
   line of summary ([`end-user.md`](end-user.md#one-home-for-each-fact)).
4. **Right reader, right place.** End-user text is in the end-user docs of the config or in
   `.github/ISSUE_TEMPLATE/`. Developer text is in the developer docs of the config, the skills,
   `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md` or
   `THIRD_PARTY_LICENSES.md` ([table of readers](SKILL.md#readers)).
5. **Links.** Each relative link and each anchor resolves.
6. **Changelog.** A change that the end user can see has an entry. With changelog fragments in
   the config, the entry is in the fragment of its spec, and the change does not write into the
   changelog. Without fragments, the entry is in the changelog of the config, section
   "Unreleased" ([`SKILL.md`](SKILL.md#3-write), step 3).
7. **Diagrams.** Each changed diagram source has a new PNG. The diagram uses the names of its
   source of truth.
8. **No personal data, no real data of the end user.** The repository can be public.

## Prefer

9. **Developer text rules.** Short sentences, one idea per sentence, active voice, steps as a
   numbered list, one word for one thing, no filler words
   ([developer text rules](developer-text.md), or the language standard of the config).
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
