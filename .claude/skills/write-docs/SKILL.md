---
name: write-docs
description: Documentation workflow - find the reader, find the home of each fact, write with the branch file for end users or developers, review. Use when you write, change, move or review documentation, in German or English, for example the README, a page of the end-user docs or the developer docs, the changelog, a command page, a guide, a reference entry, a quick start, an ADR, a skill, AGENTS.md, CLAUDE.md or a diagram, "schreibe die Doku …", "aktualisiere das README …", "dokumentiere …", "update the docs", and in step 8 of the skill develop.
---

# Write docs

Documentation in a repository has two kinds of reader: the **end user** of the product and the
**developer** of the product, with the agents that work for the developer. Each fact has exactly
one **home**. Each other place that needs the fact links to the home.

The paths of the docs are in [`.claude/workflow/config.md`](../../workflow/config.md), section
"Docs": end-user docs, end-user docs folder, developer docs, entry for developers, changelog,
changelog fragments. The rules for the language are in the language standard of the config,
section "Standards". When the config names no language standard, the
[developer text rules](developer-text.md) of the package apply to all text (ASD-STE100), and the
UI text is English. A key with the value "none": skip the part that needs it.

Run the four steps in order. Each step ends on a gate. Do not start the next step before the gate
is met.

Step 8 of [`develop`](../develop/SKILL.md) calls this skill for each change. The standards
sub-agent of the skill [`review`](../review/SKILL.md) (step 9) uses [`review.md`](review.md).

## Terms

| Term | Meaning |
| --- | --- |
| Reader | The person or agent that reads a text. The reader sets the branch file and the language. |
| Home | The one place where a fact lives. Each other place links to it, with at most one line of summary. |
| Branch file | [`end-user.md`](end-user.md) or [`developer.md`](developer.md). It has the rules for one kind of reader. |
| Mode | A way to use the product. The end-user docs have one quick start for each mode. |
| Quick start | The shortest path from install to a first result, for the mode. |
| Learn | The concepts of the product, in learning order. Each concept has its home in a heading of Learn. |
| Guide | One task of the end user, with steps. |
| Reference | One entry for each command, MCP tool and environment variable. |
| Entry | The heading of one item in Reference. Its anchor is the name of the item. |
| Changelog | The key "Changelog" of the config. One entry for each change that the end user can see. With fragments, a release writes it from the fragments. |
| Fragment | The key "Changelog fragments" of the config, one file for each spec. The changelog entries of one spec, until the release. |

Use these words in this sense only. Say "entry", not "API doc". Say "home", not "main page".

## Readers

Find the reader of each text in this table. The language and the style for each reader are in the
table of audiences of the language standard of the config. Without a language standard, all text
is English and follows the [developer text rules](developer-text.md).

| Text | Reader | Branch file |
| --- | --- | --- |
| The end-user docs and the end-user docs folder of the config | End user | [`end-user.md`](end-user.md) |
| `.github/ISSUE_TEMPLATE/` (issue forms) | End user | [`end-user.md`](end-user.md) |
| `description` in the front matter of a command of the product | End user (UI text, class K1) | [`end-user.md`](end-user.md#command-description), and the language standard of the config |
| Messages of the tools, chat answers after a command | End user (UI text, class K1) | Not this skill: the language standard of the config |
| Body of a command, a skill of the product, docstrings of the tools | Agent of the end user | [`developer.md`](developer.md), section "Text for agents" |
| The developer docs of the config, the entry for developers, ADRs, diagrams, research | Developer | [`developer.md`](developer.md) |
| `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `THIRD_PARTY_LICENSES.md` | Developer | [`developer.md`](developer.md) |
| `.claude/skills/`, `AGENTS.md`, `CLAUDE.md` | Agent of the developer | [`developer.md`](developer.md), section "Text for agents" |
| Issues, PRs, commit messages | Developer | [`developer-text.md`](developer-text.md), or the language standard of the config |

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
3. For a change that the end user can see, add an entry
   ([`templates/changelog-entry.md`](templates/changelog-entry.md)):
   - The config names changelog fragments: write into the fragment of the spec. Do not write into
     the changelog: the release does that. The format is in the key "Format of the changelog
     fragments" of the config.
   - The config names no changelog fragments: write into the changelog of the config, section
     "Unreleased".
4. Render the PNG of each changed diagram again.

**Gate:** each text from step 1 is written. Each template section has content, or the branch file
allows you to omit it.

### 4. Review

1. Go through each item of [`review.md`](review.md) for each changed text.
2. Repair each finding for a "must" or "do not" rule.
3. Run the check command of [`.claude/workflow/config.md`](../../workflow/config.md). It checks
   that the target of each relative link exists. It does not check the anchors.
4. List each changed document in the PR, section "Docs". If no document changed, write "none" and
   the reason.

**Gate:** no open finding for a "must" or "do not" rule. The check command of the config passes.

## Rules for all steps

- Write all documentation in English. UI text is in the language of the language standard of the
  config, or English without a language standard.
- Follow the [developer text rules](developer-text.md) for all text of this skill.
- The end-user docs folder of the config holds only documentation for end users. The developer docs
  of the config hold documentation for developers.
- Real data of the end user stays local. Use the demo data of the config and anonymized fixtures
  in examples and screenshots.
- Do not copy a fact. Link to its home.

## Mistakes that agents often make

- They write a fact a second time instead of a link to its home.
- They put developer text into the end-user docs.
- They change the code but not the Reference entry or the changelog.
- They invent questions for "Common questions". Use only questions that the
  [question hunt](end-user.md#question-hunt) finds.
- They update the source of the diagram of the workflow but do not render its PNG again.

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
