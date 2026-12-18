---
name: write-docs
description: Documentation workflow of this repository - find the reader, find the home of each fact, write with the branch file for end users or developers, review. Use when you write, change, move or review documentation, in German or English, for example the README, a page in docs/ or dev/, the changelog, a command page, a guide, a reference entry, a quick start, an ADR, a skill, AGENTS.md, CLAUDE.md or a diagram, "schreibe die Doku …", "aktualisiere das README …", "dokumentiere …", "update the docs", and in step 8 and the docs axis of step 9 of the skill develop.
---

# Write docs

Documentation in this repository has two kinds of reader: the **end user** of the plugin and the
**developer** of the plugin, with the agents that work for the developer. Each fact has exactly
one **home**. Each other place that needs the fact links to the home.

Run the four steps in order. Each step ends on a gate. Do not start the next step before the gate
is met.

Step 8 of [`develop`](../develop/SKILL.md) calls this skill for each change. The docs axis of the
automated review (step 9, [`afk.md`](../develop/afk.md#automated-review)) uses
[`review.md`](review.md).

## Terms

| Term | Meaning |
| --- | --- |
| Reader | The person or agent that reads a text. The reader sets the branch file and the language. |
| Home | The one place where a fact lives. Each other place links to it, with at most one line of summary. |
| Branch file | [`end-user.md`](end-user.md) or [`developer.md`](developer.md). It has the rules for one kind of reader. |
| Mode | A way to use the plugin. The end-user docs have one mode: the Claude desktop app (Cowork, the new Claude experience, the **Code** tab), also from the phone through Dispatch. |
| Quick start | The shortest path from install to a first result, for the mode. |
| Learn | The concepts of the plugin, in learning order. Each concept has its home in a heading of Learn. |
| Guide | One task of the end user, with steps. |
| Reference | One entry for each command, MCP tool and environment variable. |
| Entry | The heading of one item in Reference. Its anchor is the name of the item. |
| Changelog | `docs/changelog.md`. One entry for each change that the end user can see. A release writes it from the fragments. |
| Fragment | `changelog.d/<spec-n>.md`. The changelog entries of one spec, until the release. |

Use these words in this sense only. Say "entry", not "API doc". Say "home", not "main page".

## Readers

Find the reader of each text in this table. The language and the style for each reader are in the
[table of audiences](../../../dev/language-standard.md#audiences) of the language standard.

| Text | Reader | Branch file |
| --- | --- | --- |
| `README.md`, `plugin/README.md`, `docs/` | End user | [`end-user.md`](end-user.md) |
| `.github/ISSUE_TEMPLATE/` (issue forms) | End user | [`end-user.md`](end-user.md) |
| `description` in the front matter of a file in `plugin/commands/` | End user (UI text, class K1) | [`end-user.md`](end-user.md#command-description), and the [language standard](../../../dev/language-standard.md#audiences) |
| Messages of the MCP tools, chat answers after a command | End user (UI text, class K1) | Not this skill: [`dev/language-standard.md`](../../../dev/language-standard.md) |
| Body of a file in `plugin/commands/`, `plugin/skills/*/SKILL.md`, docstrings of the MCP tools | Agent of the end user | [`developer.md`](developer.md), section "Text for agents" |
| `dev/`, `dev/README.md`, ADRs, diagrams, research | Developer | [`developer.md`](developer.md) |
| `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `THIRD_PARTY_LICENSES.md` | Developer | [`developer.md`](developer.md) |
| `.claude/skills/`, `AGENTS.md`, `CLAUDE.md` | Agent of the developer | [`developer.md`](developer.md), section "Text for agents" |
| Issues, PRs, commit messages | Developer | [`dev/language-standard.md`](../../../dev/language-standard.md#developer-text) |

A text with two readers has two parts. Example: a command file has a `description` for the end
user and a body for the agent. Write each part with the branch file of its reader.

## Steps

### 1. Find the reader

1. List each text that the change makes new or wrong. Search with `grep` for the names, the
   commands, the files and the variables that the change touches.
2. Find the reader of each text in the [table of readers](#readers).
3. Read the branch file of each reader that you found.

**Gate:** each changed text has a reader and a branch file. You read each branch file.

### 2. Find the home of each fact

1. List the facts that the change adds, changes or removes.
2. Find the home of each fact. The branch file tells where a kind of fact lives.
3. If a fact has two places today, keep one home. Replace the other place with a link.
4. If a fact has no home yet, make the home that the branch file names. Do not make a new kind of
   page.

**Gate:** each fact has exactly one home. Each other mention is a link to the home.

### 3. Write

1. Write each text with its branch file and its template in [`templates/`](templates/).
2. Use the terms of the [table of terms](#terms) and of the standards.
3. For a change that the end user can see, add an entry to the fragment `changelog.d/<spec-n>.md`
   of the spec ([`templates/changelog-entry.md`](templates/changelog-entry.md)). Do not write
   into `docs/changelog.md`: the release does that. The format is in
   [`changelog.d/README.md`](../../../changelog.d/README.md).
4. Render the PNG of each changed diagram again.

**Gate:** each text from step 1 is written. Each template section has content, or the branch file
allows you to omit it.

### 4. Review

1. Go through each item of [`review.md`](review.md) for each changed text.
2. Repair each finding for a "must" or "do not" rule.
3. Run `tools/check.sh`. `tests/test_docs.py` checks the coverage of Reference and the links and
   anchors of the docs. `tests/test_design_docs.py` checks the links of the workflow files. See
   [Tests](../../../dev/README.md#tests).
4. List each changed document in the PR, section "Docs". If no document changed, write "none" and
   the reason.

**Gate:** no open finding for a "must" or "do not" rule. `tools/check.sh` passes.

## Rules for all steps

- Write all documentation in English (spec #5, Q13). UI text stays German (Austria).
- Follow the [developer text](../../../dev/language-standard.md#developer-text) rules 1 to 9 for all
  text of this skill.
- `docs/` holds only documentation for end users. `dev/` holds documentation for developers.
  This rule comes from `AGENTS.md`.
- Real book data stays local. Use the demo data and the anonymized fixtures in examples and
  screenshots.
- Do not copy a fact. Link to its home.

## Mistakes that agents often make

- They write a fact a second time instead of a link to its home.
- They put developer text into `docs/` or `README.md`.
- They change the code but not the Reference entry or the changelog.
- They invent questions for "Common questions". Use only questions that the
  [question hunt](end-user.md#question-hunt) finds.
- They update `dev/workflow.html` but do not render `dev/workflow.png` again.

## Sources and licence

`end-user.md`, `developer.md`, `review.md` and the templates adapt text from the repository
`github.com/mattpocock/skills` by Matt Pocock (MIT licence):

- `.agents/writing-docs.md`, version 1.3.2: the page template for a command, the question hunt.
- `skills/productivity/writing-for-agents/SKILL.md` and `SKILL-MECHANICS.md`, version 1.3.2: the
  rules for text that an agent reads.
- `skills/in-progress/perfect-docs/` (`SKILL.md`, `learn.md`, `guides.md`, `reference.md`,
  `links.md`, `style.md`): the structure, the one-home rule and the checks. This skill is not in
  version 1.3.2. The adapted text is from the branch `main`, commit `adadb05` of 2026-11-30.
  This repository takes only its structure, its terms and its checks, because it is in progress.

The adapted text is the version to use in this repository. The licence of the originals:

```
MIT License

Copyright (c) 2026 Matt Pocock

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
