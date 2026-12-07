---
name: feature-design
description: Design workflow for every new or changed function, view, page, overview, report, import, check, rule or message of this repository, before any code. Use when a developer of this repository asks to create, build, add, change or design something, in German or English, with any wording, for example "erstelle eine Funktion …", "erstelle eine Übersicht …", "baue eine Seite …", "füge … hinzu", "neue Ansicht", "neuer Bericht", "Dashboard", "Import", "Prüfung", "Abgleich", "Regel", "Meldung", "create a function", "add a view", "build an overview". Classifies the UI impact, loads dev/ui-standard.md and its modules, researches existing solutions, plans, grills the developer, prototypes on a throwaway branch and reviews against the UI standard with tools/check_ui_standard.py.
---

# Feature design

A reproducible workflow from a request to an approved design. It makes sure that each design
follows [`dev/ui-standard.md`](../../../dev/ui-standard.md) and reuses what the repository
already has.

The steps are fixed. Each step ends at a **gate**. Do not start the next step before the gate is
met. Write the artifacts of a run into `dev/design/runs/<YYYY-MM-DD>-<slug>/`, with the
templates in [`templates/`](templates/).

Talk to the developer in German, in the style of the summaries in `CLAUDE.md`. Write the artifacts
in English, the UI text in German (Austria).

## Terms

| Term | Meaning |
| --- | --- |
| Developer (Entwickler) | The person who writes the request in this repository and answers the questions of the workflow. The developer knows the code: ask technical questions directly. |
| End user (Endnutzer) | The person who uses the plugin: in the chat, in the report, in the workbook. The design is for the end user. The developer answers for the end user. In the UI standard, "user" means the end user. |
| Request | The prompt of the developer. Each request is new: classify it on its own. The requests in the examples of this workflow are examples, not a fixed list. |

## Steps

### 1. Classify

Read [`classify.md`](classify.md). Set the UI class K0, K1, K2 or K3.

- K0 (nothing visible changes): stop this workflow. Follow `CLAUDE.md`: plan, approval, build.
- K1, K2, K3: continue.

**Gate:** `brief.md` names the class and the reason.

### 2. Load the context

1. Read all of `dev/ui-standard.md`: core rules, anti-patterns, budget and load matrix.
2. Load the modules that the load matrix names for the class and the task.
3. Read [`dev/design/patterns.md`](../../../dev/design/patterns.md). Select the candidate
   patterns PT-0 to PT-6.

**Gate:** `brief.md` lists the loaded modules and the candidate patterns.

### 3. Research

Read [`research.md`](research.md) and follow its order: repository, pattern catalog, reference
catalog, external sources that you select for the request. Write new findings into
[`dev/design/references.md`](../../../dev/design/references.md), so that the next run finds them.

**Gate:** `research.md` of the run names for each question: what exists, where, and the decision
reuse, adapt or build new.

### 4. Rough plan

Fill in [`templates/plan.md`](templates/plan.md). The plan names the pattern, the base in the
code, the rule identifiers that apply, the budget, and each conflict with the standard.

**Gate:** each section of the template has content. The table "Rules that apply" is not empty.

### 5. Grill

Read [`grilling.md`](grilling.md) and ask the open decisions in rounds.

**Gate:** the developer confirms the shared understanding. The decisions are in `plan.md`, section
"Decisions".

### 6. Prototype (K2, K3, or an open question about logic)

Read [`prototype.md`](prototype.md). Build on a throwaway branch. Run the brief check of
`CLAUDE.md` and the step "render and look".

**Gate:** the developer selected a variant, or decided that no prototype is necessary.

### 7. Review

Read [`review.md`](review.md). Run `python3 tools/check_ui_standard.py` on each changed UI file,
then the review by a sub-agent with a fresh context. Fill in
[`templates/review.md`](templates/review.md).

**Gate:** no open finding for a "must" or "do not" rule. Each finding has a rule identifier.

### 8. Record

Write the decision as an ADR into `dev/adr/` with [`templates/adr.md`](templates/adr.md): the
question, the selected variant, the reason, and the name of the throwaway branch. Only the ADR goes
to `main`. The prototype and the run folder stay on the throwaway branch.

**Gate:** the ADR exists and names the branch of the prototype.

### 9. Build

Plan the build for `main` and wait for the approval (`CLAUDE.md`). Write the code again under
production rules: do not copy the prototype. Check fully: fresh clone, `npm run dev`,
`npm run build`, test suite, `tools/check_ui_standard.py`.

## Rules for all steps

- Do not skip a gate. If a gate cannot be met, tell the developer why and ask.
- Find facts yourself. Ask the developer only for decisions.
- Name the rule identifier for each design decision that a rule controls.
- If the developer gives an instruction against a rule, obey the developer and record the
  conflict in `plan.md` (section 0 of the standard).
- Real book data stays local. Use the demo data in commits and screenshots.

## Mistakes that agents often make

- They read only `dev/ui-standard.md` and not the modules of the load matrix.
- They use `Intl.NumberFormat('de-AT')` for amounts. It gives "€ 1.234,56", not "1.234,56 €" (F-14).
- They write "Januar" instead of "Jänner" (L-1, F-9).
- They start an overview with a row of metric tiles (AP-1).
- They put the prototype into `main`.
- They ask the developer for facts that the repository answers.
