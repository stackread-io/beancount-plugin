---
name: sweep
description: Clean-up report of this repository. It reports sessions, branches and issues that the workflow leaves behind, in seven sections. It reads only. It acts only after a yes of the developer for each section - archive a session, delete a branch, close an issue. Only the developer starts it, for example "/sweep". The skill develop runs its short report at step 1.
disable-model-invocation: true
---

# Sweep

A report of the things that the workflow leaves behind: sessions, branches and issues. The report
reads only. You act only after a yes of the developer for each section. Spec #1 of
`b0r1sp/agent-dev-workflow` (decision Q10) is the origin of this skill.

Read the facts of this repository in [`.claude/workflow/config.md`](../../workflow/config.md):
owner/repo, default branch, labels. Each command is in
[`recipes.md`](../develop/recipes.md#sweep). Reply to the developer in the language of the
developer's message, with the rules of [`develop/rules.md`](../develop/rules.md).

There are two forms:

- **Full report:** the developer starts the skill, for example "/sweep". Steps 1 to 3.
- **Short report:** step 1 of `develop` at the start of each phase A. Steps 1 and 2 only, then
  the [short form](#short-report). Act on nothing.

## Sections

The age of an item is the number of full days from the date in the column "Age from" to today.

| # | Section | An item when | Age from | Proposed action |
| --- | --- | --- | --- | --- |
| S1 | Sessions of closed specs | A session of a closed spec is not archived. | Date when the spec closed | Archive the session. |
| S2 | Merged branches | A branch `ticket/*`, `spec/*`, `finding/*` or `proto/*` is merged and still exists. | Date of the merge. For `proto/*`: date when the spec closed | Delete the branch. |
| S3 | Branches without a PR | A branch has no open PR and is not merged, and its last commit is older than 7 days. | Date of the last commit | Delete the branch. |
| S4 | Released tickets without a session | An open ticket has `ready-for-agent` and no open blocker, and no session of it runs. | Date when the ticket was created | Tell the coordinator of the spec, or start the session with the start prompt of the ticket. |
| S5 | Old blocked tickets | An open ticket has `blocked` for more than 7 days. | Date of the label `blocked` | Answer the question in the session of the ticket, or close the ticket as not planned. |
| S6 | Placeholder specs and specs without tickets | An open spec has the label `idea`, or an open spec has no ticket, and it is older than 14 days. | Date when the spec was created | Close the spec as not planned. |
| S7 | Old findings | An open `finding` issue is older than 30 days. | Date when the finding was created | Close the finding as not planned, or start a finding fix ("fix finding #n"). |

## 1. Collect the facts

Use the recipes of the section [Sweep](../develop/recipes.md#sweep) and the tools of the
environment ([Tools](#tools)).

1. Fetch the branches and list them with their last commit (recipe "List the branches with their
   last commit").
2. List the open PRs and the merged PRs (recipes "List the open PRs", "List the merged PRs").
3. List the closed specs (recipe "List the closed specs"). For each closed spec:
   1. Read its body (recipe "Read an issue"). Note the line "Coordinator session" and each branch
      `proto/*` that it names.
   2. List its tickets (recipe "List the tickets of a spec"). Find the session IDs in the comments
      of each ticket (recipe "Find the session IDs of an issue").
4. List the open issues with the labels `ready-for-agent`, `blocked`, `spec`, `idea` and
   `finding` (recipe "List the open issues with a label"). Read the body of each open spec. Note
   its line "Coordinator session" and each branch that it names, for example its spec branch and
   its `proto/*` branch.
5. For each open ticket with `ready-for-agent`: find its session IDs (recipe "Find the session
   IDs of an issue"). Read the state of each session. Read the section "Blocked by" of its body
   and the state of each blocker (recipes "Read an issue", "Read the state of an issue").
6. For each open ticket with `blocked`: read the date of the label (recipe "Date of the label
   blocked").
7. For each open spec without the label `idea`: list its tickets.

## 2. Sort the facts into the sections

- **S1:** each session ID of step 1.3 whose state is not archived. Leave out this session.
- **S2:** a branch counts as merged in one of two cases:
  - a merged PR has the branch as its head, and the last commit of the branch is the head commit
    of that PR;
  - the branch is `proto/*`, and a closed spec names it.

  A branch with commits after the merge of its PR is not merged. Put it into S3 if it is older
  than 7 days.
- **S3:** each branch without an open PR that is not merged in the sense of S2, with a last
  commit older than 7 days. Leave out each branch that an open spec names (step 1.4): the spec
  branch has no PR before step 12, and the `proto/*` branch stays until step 14.
- **S4:** each ticket of step 1.5 without a session ID, or with only archived or failed sessions.
  Leave out the ID of the coordinator of its spec (step 1.4): it is not a session of the ticket.
  Leave out a ticket with an open "blocked by" issue: it waits for the blocker, and the
  coordinator starts it later.
- **S5:** each ticket of step 1.6 with a label date older than 7 days.
- **S6:** each open spec with `idea`, and each open spec of step 1.7 without a ticket, older than
  14 days.
- **S7:** each open `finding` issue older than 30 days.

Never put the default branch of the config, `HEAD` or a branch with an open PR into S2 or S3.

## 3. Show the report and act

Show the full report. Use this form for each section:

```
## S<k> <section> (<number>)

| Item | Age (days) | Facts | Proposed action |
| --- | --- | --- | --- |
| <session ID, branch or #issue> | <age> | <state, PR, spec, last commit> | <action> |
```

Write "none" under a section without items. Then ask the developer for each section with items:
"Act on S<k>: <action> for <number> items? Yes, no, or a list of items." Ask once for each
section. Do not ask for all sections in one question.

Act only on a yes for that section, and only on the items of the yes:

| Section | Action | Recipe or tool |
| --- | --- | --- |
| S1 | Archive the session. | "Archive a session" ([Tools](#tools)) |
| S2, S3 | Delete the branch on GitHub. | "Delete a branch on GitHub" |
| S5, S6, S7 | Close the issue as not planned. Write a comment with the reason first. | "Write a comment", "Close an issue as not planned" |
| S4 | No action of `sweep`. Give the developer the start prompt of the ticket and the coordinator session of its spec. | — |

Before you delete a branch, read the open PRs again and list the branches again. Skip a branch
with an open PR now, or with a last commit that is not the commit of the report. Never delete the
default branch, `HEAD` or a branch with an open PR. Never archive this session. After the actions, tell the developer what changed,
one line for each item.

## Short report

Run steps 1 and 2. Show one line for each section with items, and nothing else:

```
Sweep: S<k> <section>: <number>, oldest <age> days.
```

When no section has items, show "Sweep: nothing to clean up." Then tell the developer: "Start
/sweep for the full report and the actions." Act on nothing.

## Tools

The sessions need the tools of the environment. The tools to get the ID of this session, to read
the state of a session and to archive a session are in the table [Tools](../develop/coordinate.md#tools)
of `coordinate.md`. Read these values of the state:

| State | Cloud session (`get_session`) | Claude desktop app |
| --- | --- | --- |
| Archived | `session_status` `SESSION_STATUS_ARCHIVED` | No known value: write "state unknown". |
| Failed | `status_bucket` `SESSION_STATUS_BUCKET_FAILED` | `state` `failed` |

When the environment cannot read a session, write "state unknown" for it in S1 and S4. Do not
archive a session with an unknown state.
