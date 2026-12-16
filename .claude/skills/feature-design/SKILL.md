---
name: feature-design
description: Design phase of the workflow develop for changes of UI class K1, K2 or K3 of this repository. Start it from step 2 of the skill develop, not directly. Loads dev/design-standard.md and dev/language-standard.md with their modules, researches existing solutions, plans, grills the developer, prototypes on a throwaway branch, reviews against the standards with tools/check_ui_standard.py and records an ADR.
---

# Feature design

The design phase of the workflow [`develop`](../develop/SKILL.md). It leads from a classified
request to an approved design. It makes sure that each design follows the
[design standard](../../../dev/design-standard.md) and the
[language standard](../../../dev/language-standard.md) and reuses what the repository already
has. After step 8, return to step 3 of `develop`: spec, tickets, release, AFK run.

The steps are fixed. Each step ends at a **gate**. Do not start the next step before the gate is
met. Write the artifacts of a run into `dev/design/runs/<YYYY-MM-DD>-<slug>/`, with the
templates in [`templates/`](templates/).

Reply to the developer in the language of the developer's message, in the style of the replies in
`AGENTS.md`. Write the artifacts in English, the UI text in German (Austria).

## Terms

| Term | Meaning |
| --- | --- |
| Developer (Entwickler) | The person who writes the request in this repository and answers the questions of the workflow. The developer knows the code: ask technical questions directly. |
| End user (Endnutzer) | The person who uses the plugin: in the chat, in the report, in the workbook. The design is for the end user. The developer answers for the end user. In the standards, "user" means the end user. |
| Request | The prompt of the developer. Each request is new: classify it on its own. The requests in the examples of this workflow are examples, not a fixed list. |

## Steps

### 1. Classify

Step 1 of `develop` sets the UI class with [`classify.md`](../develop/classify.md). Write it into
`brief.md`. If you started this skill directly, run step 1 of `develop` first.

**Gate:** `brief.md` names the class and the reason.

### 2. Load the context

1. Read all of `dev/design-standard.md` and all of `dev/language-standard.md`: core rules,
   anti-patterns, budget and load matrix.
2. Load the modules that the two load matrices name for the class and the task.
3. Read [`dev/design/patterns.md`](../../../dev/design/patterns.md). Select the candidate
   patterns from its overview table.

**Gate:** `brief.md` lists the loaded modules of both standards and the candidate patterns.

### 3. Research

Read [`research.md`](research.md) and follow its order: repository, pattern catalog, reference
catalog, external sources that you select for the request. Write new findings into
[`dev/design/references.md`](../../../dev/design/references.md), so that the next run finds them.

**Gate:** `research.md` of the run names for each question: what exists, where, and the decision
reuse, adapt or build new. For K2 and K3, it names the EUI page of each component that the design
can use (CR-15).

### 4. Rough plan

Fill in [`templates/plan.md`](templates/plan.md). The plan names the pattern, the base in the
code, the rule identifiers that apply, the budget, and each conflict with the standards.

**Gate:** each section of the template has content. The table "Rules that apply" is not empty.
The section "EUI pages" names the page of each EUI component of the design (CR-15).

### 5. Grill

Read [`grilling.md`](grilling.md) and ask the open decisions in rounds.

**Gate:** the developer confirms the shared understanding. The decisions are in `plan.md`, section
"Decisions".

### 6. Prototype (K2, K3, or an open question about logic)

Read [`prototype.md`](prototype.md). Build on a throwaway branch. Run the brief check of
`AGENTS.md` and the step "render and look".

**Gate:** the developer selected a variant, or decided that no prototype is necessary.

### 7. Review

Read [`review.md`](review.md). Run `python3 tools/check_ui_standard.py` on each changed UI file,
then the review by a sub-agent with a fresh context. Fill in
[`templates/review.md`](templates/review.md).

**Gate:** no open finding for a "must" or "do not" rule. Each finding has a rule identifier.

### 8. Record

Write the decision as an ADR into the run folder with [`templates/adr.md`](templates/adr.md): the
question, the selected variant, the reason, and the name of the throwaway branch. The first ticket
of the spec copies the ADR to `dev/adr/` (step 4 of `develop`). The prototype and the run folder
stay on the throwaway branch.

**Gate:** the ADR exists and names the branch of the prototype. Continue with step 3 of
`develop`.

## Rules for all steps

- Do not skip a gate. If a gate cannot be met, tell the developer why and ask.
- Find facts yourself. Ask the developer only for decisions.
- Name the rule identifier for each design decision that a rule controls.
- If the developer gives an instruction against a rule, obey the developer and record the
  conflict in `plan.md` (section 0 of the standards).
- Real book data stays local. Use the demo data in commits and screenshots.
- Do not build for `main` in this skill. The build is phase B of `develop`.

## Mistakes that agents often make

- They read only the core files of the standards and not the modules of the load matrices.
- They load the design standard and forget the language standard.
- They use `Intl.NumberFormat('de-AT')` for amounts. It gives "€ 1.234,56", not "1.234,56 €" (F-14).
- They write "Januar" instead of "Jänner" (L-1, F-9).
- They start an overview with a row of metric tiles (AP-1).
- They put the prototype into `main`.
- They ask the developer for facts that the repository answers.
