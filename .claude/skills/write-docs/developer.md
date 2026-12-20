# Documentation for developers and agents

Branch file of [`write-docs`](SKILL.md) for each text that a developer or an agent reads: the
developer docs of the config, ADRs, diagrams, research, the skills, `AGENTS.md`, `CLAUDE.md`, the
community files in the root directory, and the agent text of the product (the body of a command,
a skill of the product, the docstrings of the tools).

The paths are keys of [`.claude/workflow/config.md`](../../workflow/config.md): section "Docs"
(developer docs, entry for developers, ADR folder, diagram of the workflow) and section
"Standards" (standards, catalogs, research folder). Skip a kind whose key is "none".

The sources of this file are in [`SKILL.md`](SKILL.md#sources-and-licence).

## Kinds of developer docs

| Kind | Path | Rules |
| --- | --- | --- |
| Entry for developers | The entry for developers of the config | [Entry for developers](#entry-for-developers) |
| Standards | The design standard and the language standard of the config, with their modules | [Standards](#standards) |
| Skills | `.claude/skills/<name>/` | [Text for agents](#text-for-agents), [Skills](#skills) |
| Agent instructions | `AGENTS.md` (the working rules), `CLAUDE.md` (imports `AGENTS.md`) | [Text for agents](#text-for-agents) |
| Agent text of the product | The body of a command, a skill of the product, docstrings of the tools | [Text for agents](#text-for-agents) |
| ADRs | `<ADR folder>/<spec-n>-<slug>.md`, the spec number with 4 digits | [ADRs](#adrs) |
| Diagrams | `<name>.html` and `<name>.png` in the developer docs | [Diagrams](#diagrams) |
| Research and catalogs | The research folder, the pattern catalog and the reference catalog of the config | [Research](#research) |
| Community files | `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `THIRD_PARTY_LICENSES.md` | [Developer text rules](developer-text.md). Link to the home of each fact in the developer docs and in the skills. |

All developer text is in English and follows the [developer text rules](developer-text.md)
(ASD-STE100), or the rules for developer text of the language standard of the config.

## Entry for developers

The entry for developers of the config is the first file that a developer reads. Typical
sections: development workflow, make a release, architecture, install for development, tests,
docs site, test data, structure of the repository. Each section is short and links to the home of
its details: the skill, the standard, the ADR, the tool.

When a change adds a file or a folder that a developer must know, add one line to the structure of
the repository.

## Text for agents

These rules apply to each text that an agent reads: a skill, `AGENTS.md`, a file that a pointer
names, the body of a command, the docstring of an MCP tool. The aim is the same process in each
run, not the same output.

### Context pointers

A **context pointer** is a short text in the context of the agent that names other material and
tells when to read it. The `description` of a skill is a pointer. A line in `AGENTS.md` that names
a file is a pointer. The words of the pointer decide when and how reliably the agent reads the
material.

- Tell what the material is, then list the cases (branches) that must make the agent read it.
- Put the leading word first.
- Write one trigger for each branch. Two words for the same branch are one branch.
- Do not repeat in the pointer what the material says.
- If the agent does not read the material, make the pointer sharper first. Copy the material into
  the context only if a sharper pointer does not help.

### Two loads

- **Context load** is the cost of text that is always in the context: `AGENTS.md`, each skill
  `description`. Each word costs on each turn. Keep this text short.
- **Cognitive load** is the cost for the developer: which documents exist and when to use each.
  Spend it where a decision of the developer is necessary.

### Information hierarchy

A document has **steps** (actions in order) and **reference** (rules, terms, facts to look up).
Put each part on the level that the agent needs:

1. Step in the file: what the agent does, in order.
2. Reference in the file: rules that the agent reads when necessary.
3. Reference in a different file, behind a pointer: material that only some branches need.

Put what each branch needs into the file. Put what only some branches need behind a pointer. Keep
a definition, its rules and its exceptions under one heading. A file that is too long, also when
each line is correct, makes the agent less careful. Then move reference behind a pointer, or split
the file by branch or by sequence.

### Completion criteria

Each step ends with a completion criterion: the condition that tells the agent that the step is
done. In the skills of this repository, it is the **gate**.

- Make it clear: the agent can tell done from not done. "Each modified file has a test" is clear.
  "Understanding reached" is not clear.
- Make it demanding: "each acceptance criterion has code and a test" causes more work than "write
  a list of changes".
- If the agent ends a step too early, make the gate sharper first. Split the steps into a
  different file or a sub-agent only if the gate cannot be sharper.

### Leading words

A **leading word** is a short word that the model knows already and that the agent thinks with:
_gate_, _home_, _vertical slice_, _tight loop_. Repeat the word, not a sentence. Use an existing
word before you invent one. An invented word needs a definition.

Look for a group of words that says one idea in many places. Replace it with one leading word.

Write the target behaviour, not the prohibition. "Write one-line comments" is better than "do not
write long comments". Use "do not" only for a hard limit that you cannot write as a positive rule.
Then give the positive target in the same place.

### Pruning

- Keep each meaning in one place. A copy costs maintenance and tokens.
- Do not copy what the environment tells: `pyproject.toml`, `package.json`, the folder structure,
  `--help`. Write only what the agent cannot look up: the convention, the reason, the trap.
- Check each line: does it still apply? Delete lines that are stale. Delete an instruction that
  the agent obeys without it. Delete the full sentence, not some words.

## Skills

A skill is a folder `.claude/skills/<name>/` with `SKILL.md` and its step files.

- **Model-invoked** skills have a `description` with the trigger branches. The agent starts the
  skill when a task fits. Each skill of this repository is model-invoked, because `AGENTS.md` and
  the other skills must reach it.
- **User-invoked** skills have `disable-model-invocation: true`. Only the developer starts them.
  Use this only for a skill that no other skill calls.
- `SKILL.md` is a router: terms, steps with gates, pointers to step files. Keep it under 15000
  bytes. The docs check of the config tests the front matter of each skill.
- Put the details of a step into a step file in the same folder. `SKILL.md` names each step file.
- Put templates into `templates/`.
- A skill that adapts text from a different source names the source, the version and the licence,
  as in [`grilling`](../grilling/SKILL.md).
- Add the skill to the structure of the repository and to the docs check of the config, where the
  check has a list of the skills.

## Standards

The design standard and the language standard each have a core file and modules.

- The core file has the core rules, the anti-patterns, the budget and the load matrix. Its limit is
  16000 bytes.
- A module has the full text of a group of rules, or a reference such as the glossary. Its limit
  is 20000 bytes. Each module starts with the note that the core rules come first and that the
  module is mandatory.
- Each rule has a unique identifier, for example `W-22`. Do not reuse an identifier.
- A new module must be in the load matrix.

The docs check of the config tests these rules, if it has a check for them.

## ADRs

Record each decision of a spec or a design in an ADR: `<ADR folder>/<spec-n>-<slug>.md`, with the
ADR folder of the config. If the config names no ADR folder, the section "Decisions" of the spec
issue is the record.

- The number of the ADR is the number of its spec issue, with 4 digits: spec #336 gives
  `<ADR folder>/0336-<slug>.md`. A change without a spec takes the number of its issue or its PR.
  GitHub gives issues and PRs numbers from one sequence, so two parallel branches cannot take the
  same number. Gaps in the sequence are acceptable. Do not take "the next free number".
- A spec has one ADR. Write a second decision of the same spec into that ADR.
- A new PT entry of the pattern catalog or REF entry of the reference catalog of the config
  takes the next free number of its prefix.
- If the docs check of the config has a check for it, it fails in these cases:
  - Two files in the ADR folder have the same number.
  - The pattern catalog has a PT number two times.
  - The reference catalog has a REF identifier two times.
- After a merge of `main`, renumber the identifier that your spec added
  ([`coordinate.md`](../develop/coordinate.md#open-the-spec-pr-step-12), step 12).

- Use the template [`feature-design/templates/adr.md`](../feature-design/templates/adr.md):
  context, decision, alternatives, consequences, sources.
- Give each decision of the grilling with its number (Q1, Q2, …).
- Do not change an accepted ADR. Write a new ADR that changes it, and name the old ADR in its
  status line.

## Diagrams

The diagrams of the developer docs follow the method of `diagram-design` (the reference catalog
of the config, REF-D1 to REF-D4).

- The source is an HTML file: `<name>.html`. The rendered image is `<name>.png` next to it.
  Commit both.
- After each change of the source, render the PNG again and look at it.
- The architecture diagrams are `architecture.html`, `architecture-interfaces.html` and one
  `sequence-<use case>.html` for each use case. The section "Architecture" of the entry for
  developers lists each one with its state. A diagram of a part that is not built says "Planned"
  and names the spec.
- Each text in the diagram uses the names of the source of truth. The diagram of the workflow of
  the config shows each step of `develop/SKILL.md` with its number and name.

## Research

Research for a design lives in the research folder of the config. Sources live in the reference
catalog, patterns in the pattern catalog. Give each source its URL or repository, its version and
the date when you read it. The method is in [`feature-design/research.md`](../feature-design/research.md).

## Done when

- Each changed text follows the rules of its kind in this file.
- Each new file is in the structure of the repository.
- Each relative link resolves (the check command of `.claude/workflow/config.md`).
- No text has personal data or real data of the end user.
