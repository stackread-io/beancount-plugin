---
name: retro
description: Retrospective of the workflow after a spec. Collects the assumptions, review findings, open problems, finding issues, stops and questions of a finished spec, or takes a list of gaps from the developer. Sorts each item into a gap of the workflow (a step, a gate, a template or a script of the package agent-dev-workflow) or a gap of the repository. Files each workflow gap, after a yes of the developer, as a finding issue in the package repository. Only the developer starts it, for example "/retro 336" or "retro for spec #12".
disable-model-invocation: true
---

# Retro

The package `agent-dev-workflow` is a read-only copy in each repository that uses it (R3-Q4 of
spec #1). A repository changes only `.claude/workflow/config.md`. A gap of the workflow goes to
the package through this skill. Do not repair it in the copy.

Only the developer starts this skill. Reply to the developer in the language of the developer's
message, with the rules of [`develop/rules.md`](../develop/rules.md). Write each issue in
English.

Read these facts in [`.claude/workflow/config.md`](../../workflow/config.md):

- "Owner/repo": the source repository. The spec, its tickets, PRs and `finding` issues are there.
  The developer can name a different source repository: `<owner>/<repo>#<spec-n>`. Then use that
  value for `OWNER/REPO` in the recipes of steps 1 to 3 that read the source repository.
- "Package repository": the repository of the package. The workflow gaps go there. For a recipe
  in the package repository, use this value for `OWNER/REPO`.

Each command of the REST API is in [`recipes.md`](../develop/recipes.md) of `develop`.

Run the four steps in order. Each step ends on a gate. This skill reads the source repository
only. It does not change a file, an issue or a PR there.

## Terms

| Term | Meaning |
| --- | --- |
| Item | One problem from the sources of step 2, or one gap from the list of the developer. |
| Workflow gap | An item whose cause is in the package: a step, a gate, a template, a recipe, a check or a script of `agent-dev-workflow`. |
| Repository gap | An item whose cause is in the source repository: its code, its config, its standards, its tests, or one ticket. |
| Evidence | The link to the issue, the PR or the comment that shows the item, and a quote of at most 3 lines. A quote has no personal data, no real user data and no session ID. |
| Finished spec | A spec whose spec PR is merged (`merged_at` has a date), or a closed spec. |

## 1. Input

Get one of these inputs from the developer's message:

- The number of a finished spec of the source repository.
- A list of gaps. Each gap is one item. Ask for the spec of each gap, or write "none".

If the message has no input, ask for it.

For a spec, find its state:

1. Read the spec (recipes "Read an issue", "Read the state of an issue"). The section "Tickets"
   names the spec branch.
2. Find the spec PR (recipe "List the PRs of a branch", with the spec branch).
3. If the spec is not finished, tell the developer and ask whether to continue.

**Gate:** you have a spec number or a list of gaps. For a spec, you know whether it is finished.

## 2. Collect

Skip this step for a list of gaps. For a spec, read these sources with the recipes:

1. The spec and its comments (recipes "Read an issue", "Read the comments of an issue").
2. Each ticket of the spec (recipe "List the tickets of a spec"). Read the comments of each
   ticket (recipe "Read the comments of an issue"). A comment of a stopped ticket session holds a
   question and the options (`afk.md`, "Open questions").
3. Each PR into the spec branch (recipe "List the PRs into a branch"). Read the body (recipe
   "Read the body of a PR"). Take the sections "Assumptions", "Review findings", "Findings" and
   "Open problems".
4. The spec PR: its body, its review comments and its comments (recipes "Read the body of a PR",
   "Read the review comments of a PR", and "Read the comments of an issue" with the PR number).
5. The `finding` issues of the spec (recipe "Search the issues", terms
   `label:finding "#<spec-n>"`). The search also finds an issue that names the spec only in its
   text. Keep only an issue whose section "Found in" names the spec or one of its tickets.
6. The release PR of the version with the spec, if the developer names it. Take its body.
7. The stops and the questions of the sessions that the developer tells you. A session
   transcript is not on GitHub.

In the comments of sources 1 and 2, note each ticket that was blocked, restarted or handed over.
Write each item into a list with its evidence. Skip an entry "none". Join items with the same
cause into one item.

**Gate:** each source of the list has a result, or "none". Each item has evidence.

## 3. Sort

For each item, find its cause. Ask: would the same problem come back in a different repository
that uses the package? Use these rules in this order. The first rule that applies sets the sort.

- **No gap:** the item is solved, and its cause cannot come back: the spec fixed it, or a rule of
  the package already covers it. Name the fix or the rule. List it, but do not file it.
- **Repository gap:** the cause is in the code, the tests, the standards or the config of the
  source repository, or in one ticket only. It stays there as a `finding` issue. If it has no
  issue, list it for the developer. Do not create it in this skill.
- **Workflow gap:** the cause is in a step, a gate, a template, a recipe, a check or a script of
  the package. Or the package text was wrong, missing or not clear, and an agent made a
  reasonable mistake with it. Or a rule of the package needed a fact that the config does not
  have.

Then search the open issues of the package repository for each workflow gap (recipe "Search for
duplicates", with the value "Package repository"). Use 2 or 3 specific terms: the name of the
skill, file or step, and a word of the problem. Read the body of each result. A match is an open
`finding`, `ticket` or `spec` issue that covers the same cause. Note each match.

Show the developer a table: number, item, sort, reason in one line, evidence, match in the
package repository.

**Gate:** each item has a sort and a reason. Each workflow gap has the result of the duplicate
search.

## 4. File

Ask the developer for a yes for each workflow gap. A yes for the whole table is a yes for each
workflow gap in it. File nothing without a yes.

For each workflow gap with a yes:

1. On a match in the package repository, write a comment on that issue: the source repository,
   the spec, the evidence (recipe "Write a comment"). This applies also to a match with an open
   ticket or spec.
2. Otherwise write the body with [`templates/gap.md`](templates/gap.md). Create the issue with
   the label `finding` in the package repository (recipe "Create an issue").

Give the developer the URL of each issue and each comment.

**Gate:** each workflow gap with a yes has an issue or a comment in the package repository. The
developer has the URLs. The source repository has no change.
