---
name: grilling
description: Grill the developer in rounds about the open decisions of a request, until the developer confirms a shared understanding. Use in step 2 of the skill develop for a K0 change or a docs-only change, in step 5 of the skill feature-design for a K1, K2 or K3 design, and when the developer says "grill me" or "grille mich".
---

# Grilling

This skill is an adapted copy of the skill `grilling` by Matt Pocock
(`github.com/mattpocock/skills`, `skills/productivity/grilling/SKILL.md`, version 1.3.2, MIT
licence). The original text and its licence are at the end of this file. The adapted text in the
next sections is the version to use. In the original, "the user" is the person that you
interview; in this workflow, that is the developer.

Grilling is the most important input of the developer before the AFK run. Each decision that is
open after the grilling becomes an assumption of an agent that works alone.

Read the facts of the repository in [`.claude/workflow/config.md`](../../workflow/config.md). Reply
to the developer in the language of the developer's message, with the rules of
[`develop/rules.md`](../develop/rules.md).

## Select the roots

Each grilling starts from one set of roots. Select the set with the request:

| Request | Caller | Roots |
| --- | --- | --- |
| Class K0, code or process | Step 2 of [`develop`](../develop/SKILL.md) | [Roots for class K0](#roots-for-class-k0) |
| Class K0, a change of the documentation only | Step 2 of `develop` | [Roots for a docs-only change](#roots-for-a-docs-only-change) |
| Class K1, K2 or K3 | Step 5 of [`feature-design`](../feature-design/SKILL.md) | [Roots for a design](#roots-for-a-design) |

### Roots for class K0

Settle these roots in this order of dependency:

1. **Goal.** What is wrong or missing today, and what is true after the change.
2. **Behaviour before and after.** The inputs, the outputs, the messages that stay the same.
3. **Affected modules** and the base in the code: reuse, adapt or build new.
4. **Proof.** The tests that show the change: new tests, changed tests, acceptance tests.
5. **Risks.** Data of the users, compatibility of existing data, performance, security.
6. **Slices.** Where the change can be cut into tickets that each give a result (step 4 of
   `develop`).

### Roots for a docs-only change

A change of the documentation only is class K0. Settle these roots in this order of dependency.
The terms are in [`write-docs`](../write-docs/SKILL.md#terms).

1. **Reader.** Who reads the text: the end user, the developer or an agent. The reader sets the
   branch file of `write-docs` and the language.
2. **Home.** Where each fact of the change lives. Which other places only link to it.
3. **Question of the reader.** The question that the reader has when the reader opens the page,
   in the words of the reader. Where the question comes from: an issue, the changelog, a release.
4. **Slices.** Where the change can be cut into tickets that each give a result (step 4 of
   `develop`).

### Roots for a design

Settle these roots in this order of dependency:

1. **UI class** (K1, K2, K3), from step 1 of `develop`.
2. **End user and goal.** The four questions of B-1 about the end user: who uses the view, how
   much time the end user has, the primary and the secondary goals, the chart type that shows the
   answer most directly. The developer answers them for the end user.
3. **Pattern** from the pattern catalog of the config, and the **base in the code** (reuse, adapt,
   build new) from step 3 of `feature-design`. If the config names no pattern catalog, ask only
   for the base in the code.
4. **Data source**: the tool, the query, the export or the stored data that the view reads.
5. **Conflicts** with the design standard or the language standard of the config, and gaps where
   the standards have no rule.
6. **Slices.** Where the build can be cut into tickets that each give a visible result (step 4 of
   `develop`).

For a design, the standards of the config decide before the developer:

- The design standard and the language standard decide when they have a rule. Do not ask the
  developer for a decision that a rule already makes. Apply the rule and name its identifier in
  the plan.
- Ask the developer when a rule is in conflict with the goal of the task, when the standards have
  no rule (a gap), or when a standard gives a choice ("prefer", "you can").
- Each recommendation names the rule identifier and, if there is one, the entry of the reference
  catalog of the config. Example: "➡️ Ja: horizontale Balken, sortiert nach Wert (C-7, C-8,
  AP-3)."

## Method

Interview the developer until you reach a shared understanding. Map the open decisions as a
**design tree**: each decision branches into the decisions that depend on it. The roots of the
tree are the roots that you selected.

### Rounds

Work the tree in **rounds**. The **frontier** is each decision whose prerequisites are settled:
the questions that you can ask now without a guess about an answer that you did not hear yet. Ask
the whole frontier in one round. Give each question a number and your recommended answer. Then
wait for the answers of the developer before the next round.

Write the round in the language of the developer's message, in the style of `develop/rules.md`,
in this format:

```
❓ **Q1** – **<title of the question>**: <question, maybe several paragraphs with options>

➡️ <recommendation, with rule identifier and reference>

---

❓ **Q2** – **<title of the question>**: <question>

➡️ <recommendation>
```

Word each question so that "yes" (or "ja") accepts your recommendation. Write the placeholders
in the language of the developer's message. The developer knows the code: ask
technical questions (data model, MCP tool, branch, library) directly, without an explanation of
the basics.

Each answer changes the tree: settled decisions move the frontier and open the questions that
depend on them. Compute the frontier again and ask the next round. A question whose answer
depends on a different question of the same round belongs to a later round.

If the developer answers only some questions of a round, ask the open questions again in the next
round. Do not assume an answer. An answer such as "go" or "los" accepts all open
recommendations; say so in your next message.

### Facts and decisions

Finding facts is your job, never the job of the developer. When a frontier question needs a fact
from the environment (files, branches, tools, the standards, a reference), send a sub-agent with
a fresh context to find it. Do not ask the developer for anything that you can look up. The
decisions belong to the developer: put each one to the developer and wait.

### End

The grilling ends when the frontier is empty: each branch of the tree is visited, and nothing is
silently assumed. Write the decisions with their numbers:

- K0 and docs-only: into the spec, section "Decisions" (step 3 of `develop`), or into the ticket
  in the fast lane.
- Design: into `plan.md` of `feature-design`, section "Decisions", with the question, the answer
  and the rule identifiers.

Do not act on the decisions before the developer confirms that you reached a shared
understanding.

**Gate:** the frontier is empty, the decisions are written, and the developer confirmed the shared
understanding.

## Original text

The original `SKILL.md`, unchanged:

```markdown
---
name: grilling
description: Grill the user relentlessly about a plan, decision, or idea. Use when the user wants to stress-test their thinking, or uses any 'grill' trigger phrases.
---

Interview the user relentlessly until you reach a shared understanding. Map this as a **design tree**: every decision branches into the decisions that hang off it.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask the whole frontier in one round: number each question and give your recommended answer. Then wait for the user's answers before the next round.

Format a round like so:

    ❓ **Q1** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

    ➡️ <your recommended answer>

    ---

    ❓ **Q2** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

    ➡️ <your recommended answer>

Word each question so "yes" accepts your recommended answer.

Each round the user answers reshapes the tree: settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one.

Finding _facts_ is your job, never the user's. When a frontier question needs a fact from the environment (filesystem, tools, etc.), dispatch a sub-agent with a fresh context window to find it; don't ask the user for anything you could look up yourself. The _decisions_ are the user's: put each to them and wait.

The session is done when the frontier is empty: every branch of the design tree visited, nothing left silently assumed. Do not act on it until the user confirms you have reached a shared understanding.
```

Note: in the original, the example round is a fenced code block. It is indented here so that it
fits inside this fence.

## Licence of the original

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
