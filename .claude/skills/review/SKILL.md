---
name: review
description: Automated review of a change by sub-agents with a fresh context. Mode "diff" - one sub-agent checks the spec (each acceptance criterion and decision is built, nothing out of scope is built). A second sub-agent checks the standards (the standards of the config, develop/rules.md, AGENTS.md, the developer text rules, the docs review list). Mode "lost changes" - one sub-agent compares a merge commit with both parents and lists each change that the merge dropped. Output - a list of findings with axis, file:line, rule and "must" or "should". Use it in these cases. Step 9 of the skill develop - review the diff of a ticket, fast-lane or finding branch, also for a repair at step 13. Step 14 of develop - the guard reviews the merge of origin/main into the spec branch. A request - "review this diff", "prüfe den Diff", "review the merge commit", "find lost changes".
---

# Review

The author of a change does not review it. Sub-agents with a fresh context review it. Each
sub-agent gets the documents and the diff. It gets no conclusion of the author: no PR summary,
no explanation, no list of done work.

Read the facts of this repository in [`.claude/workflow/config.md`](../../workflow/config.md).
The decisions are R2-Q4, R3-Q2 and Q4 of spec #1 of `b0r1sp/agent-dev-workflow`.

## Modes

Select the mode from the caller.

- **Diff:** step 9 of [`develop`](../develop/SKILL.md), or a request to review a branch. Two
  sub-agents: spec and standards.
- **Lost changes:** step 14 of `develop` (guard), or a request to check a merge commit. One
  sub-agent.

## Tools

Start each sub-agent with the tool of the harness for a sub-agent with a fresh context. In Claude
Code, this is the tool `Agent` with the type `general-purpose`. Start the two sub-agents of the
mode "diff" in the same turn, so that they run in parallel. Wait for both results in the turn.

## Mode "diff"

1. Find the inputs:
   - the base. For a ticket, it is the spec branch. For a fast-lane change and a finding fix,
     it is `main`. For a repair of the spec PR at step 13 of `develop`, it is `main`;
   - the diff command: `git diff origin/<base>...HEAD`. Run `git fetch origin <base>` first;
   - the ticket and the spec, with number and text. A finding fix has the `finding` issue as its
     ticket. A repair of the spec PR has the spec and all its tickets;
   - the standards of the config (section "Standards"), the modules that the ticket names,
     [`develop/rules.md`](../develop/rules.md), `AGENTS.md`, and
     [`.claude/skills/write-docs/review.md`](../write-docs/review.md).
2. Fill in [`templates/spec-agent.md`](templates/spec-agent.md) and
   [`templates/standards-agent.md`](templates/standards-agent.md). Replace each slot that the
   template lists. Skip a standard that the config gives as "none".
3. Start the two sub-agents with the filled-in prompts ([Tools](#tools)).
4. Merge the two lists into one list with the format of [Findings](#findings). When both
   sub-agents report the same finding, keep one line. When one line has "must" and the other has
   "should", keep the line with "must".
5. Check each finding against the diff. Drop a finding that the diff does not show. Write the
   reason into the PR, section "Review findings".
6. Act on the findings ([Act on the findings](#act-on-the-findings)).

## Mode "lost changes"

1. Find the merge commit `<merge>`. Its first parent `<merge>^1` is the branch that received the
   merge, for example the spec branch. Its second parent `<merge>^2` is the merged branch, for
   example `origin/main`.
2. Fill in [`templates/lost-changes-agent.md`](templates/lost-changes-agent.md). Replace each
   slot that the template lists.
3. Start one sub-agent with the filled-in prompt ([Tools](#tools)).
4. Each lost change is a "must" finding. Act on it ([Act on the findings](#act-on-the-findings)).

A merge without a lost change gives the result "no lost changes", with the commands that the
sub-agent ran.

## Findings

Each sub-agent gives one line for each finding, in this format:

```
- <must|should> | <axis> | <file>:<line> | <rule> | <what is wrong> | <repair>
```

- **Axis:** `spec`, `standards` or `lost-change`.
- **Rule:** the acceptance criterion, the decision of the spec (for example `Q4`), "out of
  scope", the rule identifier of a standard, the section of `develop/rules.md` or of `AGENTS.md`,
  or the item number of `write-docs/review.md`. Write `-` when no rule has an identifier.
- **Must:** one of these conditions is true:
  - the diff misses an acceptance criterion or a decision of the spec;
  - the diff builds something that "Out of scope" excludes;
  - the diff breaks a "must", "do not" or "never" rule;
  - the diff breaks item 1 to 8 of `write-docs/review.md`;
  - a merge drops a change of a parent.
- **Should:** each other finding, for example a "prefer" rule or item 9 to 14 of
  `write-docs/review.md`.

When a sub-agent finds nothing, it gives the line `- none`.

## Act on the findings

1. Repair each "must" finding on the current branch. A "must" finding blocks the merge. Then run
   the loop of the checks again ([`afk.md`](../develop/afk.md#loop-of-the-checks-step-7)).
2. For each "should" finding, repair it in the current work when it is in the changed lines.
   Otherwise sort it with the finding triage of
   [`develop`](../develop/SKILL.md#findings): file a `finding` issue, or comment on a matching
   one.
3. Write each finding into the PR, section "Review findings", in the format of
   [`templates/pr.md`](../develop/templates/pr.md).
4. After a repair of a "must" finding, start the review again in the same mode. Stop after 3
   rounds. Then follow the stop rules of [`afk.md`](../develop/afk.md#open-questions).

Do not post the findings as GitHub review comments.
