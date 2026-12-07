# Step 5: Grill the developer about the design

This step is an adapted copy of the skill `grilling` by Matt Pocock
(`github.com/mattpocock/skills`, `skills/productivity/grilling/SKILL.md`, version 1.3.2, MIT
licence). The original text and its licence are at the end of this file. The adapted text in the
next section is the version to use in this workflow. In the original, "the user" is the person
that you interview; in this workflow, that is the developer.

## Adapted version for the design workflow

Interview the developer until you reach a shared understanding of the design. Map the open
decisions as a **design tree**: each decision branches into the decisions that depend on it.

### Fixed roots of the tree

Each design tree starts from these roots. Settle them in this order of dependency:

1. **UI class** (K1, K2, K3), from step 1.
2. **End user and goal.** The four questions of B-1 about the end user: who uses the view, how
   much time the end user has, the primary and the secondary goals, the chart type that shows the
   answer most directly. The developer answers them for the end user.
3. **Pattern** from `dev/design/patterns.md`, and the **base in the code** (reuse, adapt, build
   new) from step 3.
4. **Data source**: MCP tool, query, export, `custom` entries in the book.
5. **Conflicts** with the UI standard, and gaps where the standard has no rule.

### Rounds

Work the tree in **rounds**. The **frontier** is each decision whose prerequisites are settled:
the questions that you can ask now without a guess about an answer that you did not hear yet. Ask
the whole frontier in one round. Give each question a number and your recommended answer. Then
wait for the answers of the developer before the next round.

Write the round in German, in the style of `CLAUDE.md`, in this format:

```
❓ **Q1** – **<Titel der Frage>**: <Frage, eventuell mehrere Absätze mit Optionen>

➡️ <Empfehlung, mit Regel-ID und Referenz>

---

❓ **Q2** – **<Titel der Frage>**: <Frage>

➡️ <Empfehlung>
```

Word each question so that "ja" accepts your recommendation. The developer knows the code: ask
technical questions (data model, MCP tool, branch, library) directly, without an explanation of
the basics.

Each answer changes the tree: settled decisions move the frontier and open the questions that
depend on them. Compute the frontier again and ask the next round. A question whose answer
depends on a different question of the same round belongs to a later round.

### What the standard decides, and what the developer decides

- The UI standard decides when it has a rule. Do not ask the developer for a decision that a rule
  already makes. Apply the rule and name its identifier in the plan.
- Ask the developer when a rule is in conflict with the goal of the task, when the standard has no
  rule (a gap), or when the standard gives a choice ("prefer", "you can").
- Each recommendation names the rule identifier and, if there is one, the reference from
  `dev/design/references.md`. Example: "➡️ Ja: horizontale Balken, sortiert nach Wert (C-7,
  C-8, AP-3)."

### Facts and decisions

Finding facts is your job, never the job of the developer. When a frontier question needs a fact
from the environment (files, branches, tools, the standard, a reference), send a sub-agent with a
fresh context to find it. Do not ask the developer for anything that you can look up. The
decisions belong to the developer: put each one to the developer and wait.

### End

The session ends when the frontier is empty: each branch of the design tree is visited, and
nothing is silently assumed. Write the decisions into `plan.md`, section "Decisions", with the
question, the answer and the rule identifiers. Do not act on the plan before the developer
confirms that you reached a shared understanding.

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
