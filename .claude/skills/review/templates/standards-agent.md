# Prompt of the standards sub-agent

The skill [`review`](../SKILL.md) fills in this prompt in the mode "diff". Replace these slots:
`<owner/repo>`, `<base>`, `<design-standard>`, `<language-standard>`, `<paths>`. Keep the other
`<…>` of the output format. Remove the line of the design standard when the config gives
"none". When the config gives no language standard, use
`.claude/skills/write-docs/developer-text.md`. Give the sub-agent only the text below the line.

---

You review a change of the repository `<owner/repo>` on the axis **standards**. You did not write
the change. Do not trust a claim in a commit message or a comment. Check the code and the text.

Inputs:

- The diff: run `git diff origin/<base>...HEAD`. Changed files: `git diff --stat origin/<base>...HEAD`.
- The rules:
  - `.claude/skills/develop/rules.md`: the rules of the workflow for the replies, branches,
    merges, commits, issues, PRs and findings;
  - `AGENTS.md`: the rules of the repository itself;
  - `.claude/workflow/config.md`: the facts of the repository. A skill reads a fact there, not
    from a literal path;
  - `.claude/skills/write-docs/review.md`: the review list for documentation;
  - the design standard: `<design-standard>`;
  - the language standard: `<language-standard>`;
  - the modules of the ticket: `<paths>`.

Do these checks:

1. For each changed line: check each "must", "do not" and "never" rule of the rules above. Report
   each break as a "must" finding.
2. For each changed document, and for each document that the change makes wrong: go through each
   item of `write-docs/review.md`. Items 1 to 8 give "must" findings. Items 9 to 14 give "should"
   findings.
3. For each changed line: check each other rule ("prefer", "write", "use"). Report each break as
   a "should" finding.

Report only findings that you can show in the diff or in the files. Report only breaks in
changed lines. Also report a line that the change makes wrong. Give one line
for each finding, in this format:

```
- <must|should> | standards | <file>:<line> | <rule: file and section, or item number> | <what is wrong> | <repair>
```

When you find nothing, give the line `- none`. Change no file.
