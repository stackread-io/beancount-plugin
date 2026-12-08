# Step 5: Grill the developer about the design

Use the method in [`develop/grilling.md`](../develop/grilling.md): rounds, the frontier, the
format of a question, facts and decisions, the end. This file adds the roots and the rules for a
design.

## Fixed roots of the tree

Each design tree starts from these roots. Settle them in this order of dependency:

1. **UI class** (K1, K2, K3), from step 1 of `develop`.
2. **End user and goal.** The four questions of B-1 about the end user: who uses the view, how
   much time the end user has, the primary and the secondary goals, the chart type that shows the
   answer most directly. The developer answers them for the end user.
3. **Pattern** from `dev/design/patterns.md`, and the **base in the code** (reuse, adapt, build
   new) from step 3.
4. **Data source**: MCP tool, query, export, `custom` entries in the book.
5. **Conflicts** with the design standard or the language standard, and gaps where the standards
   have no rule.
6. **Slices.** Where the build can be cut into tickets that each give a visible result (step 4 of
   `develop`).

## What the standards decide, and what the developer decides

- The design standard and the language standard decide when they have a rule. Do not ask the
  developer for a decision that a rule already makes. Apply the rule and name its identifier in
  the plan.
- Ask the developer when a rule is in conflict with the goal of the task, when the standards have
  no rule (a gap), or when a standard gives a choice ("prefer", "you can").
- Each recommendation names the rule identifier and, if there is one, the reference from
  `dev/design/references.md`. Example: "➡️ Ja: horizontale Balken, sortiert nach Wert (C-7,
  C-8, AP-3)."

## End

Write the decisions into `plan.md`, section "Decisions", with the question, the answer and the
rule identifiers.
