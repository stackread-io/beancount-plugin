# ADR 0004: Documentation workflow with the skill write-docs

Status: accepted, 2026-12-08. Changes the rule for the language of the replies to the developer
of [ADR 0003](0003-develop-workflow-afk.md), decision 12.

## Context

The documentation had no workflow of its own. `README.md` (515 lines) mixed sections for end users
and for developers. `docs/` did not exist. Step 8 of `develop` said only "update the docs". The
automated review checked the docs with one question, without a list.

The developer asked for a documentation workflow for both audiences, with one home for each fact
and checks in CI. The decisions come from the grilling in the session "Development-Workflow" on
2026-12-08 and are in spec #5. The change is class K0: no surface of the plugin changes.

## Decision

The decisions Q1 to Q14 of spec #5:

1. **Shape of the skill (Q1).** A new project skill `.claude/skills/write-docs/`, model-invoked.
   Step 8 of `develop` calls it. The two branches are in their own files: `end-user.md` and
   `developer.md`. `review.md` has the review list. `templates/` has the templates for a command
   page, a guide, a reference entry and a changelog entry.
2. **Sources (Q2).** The skill adapts three sources of `github.com/mattpocock/skills` (MIT
   licence): `.agents/writing-docs.md` (page template for each `/beancount:*` command),
   `perfect-docs` (structure, one home for each fact, checks) and `writing-for-agents` (text that an
   agent reads). From `perfect-docs`, it takes only the structure, the terms and the checks,
   because that skill is in progress upstream. The licence notice is in `write-docs/SKILL.md`.
3. **End-user docs (Q3).** The target is `docs/` with a quick start for each mode (Claude desktop
   app, Claude Code in a terminal), Learn (concepts in learning order), Guides (one task each) and
   Reference (one entry for each command, MCP tool and environment variable). Command pages follow
   the template of `writing-docs.md`. `README.md` becomes a short landing page.
4. **Developer docs (Q4).** `dev/README.md` is the entry for developers. The sections
   "Development", "Tests", "Test data from real exports", "Acceptance test" and "Structure of the
   repository" of `README.md` move there. `developer.md` sets the rules for each kind: standards,
   skills and `CLAUDE.md` (writing-for-agents), ADRs (template of `feature-design`), diagrams
   (diagram-design), research.
5. **Texts with two readers (Q5).** The `description` of a command is UI text of class K1 for the
   end user. It stays English until the spec for a multilanguage UI (Q13) decides. The body of a
   command, `plugin/skills/*/SKILL.md` and the docstrings of the MCP tools are text for an agent
   (writing-for-agents). The messages of the MCP tools are UI text of class K1 for the end user.
6. **Changes to `develop` (Q6).** Step 8 calls `write-docs`. The ticket template splits "Docs" into
   "End-user docs" and "Developer docs". The docs axis of the automated review uses
   `write-docs/review.md`. A docs-only change runs as K0, with the grilling roots reader, home and
   question of the reader. The step names stay, so `dev/workflow.html` does not change.
7. **Changelog (Q7).** `docs/changelog.md` is for end users. Each PR with a change that the end
   user can see adds an entry under "Unreleased". A release moves the entries under its version.
   The changelog is a source for "Common questions".
8. **Checks (Q8).** `tests/test_docs.py`, run by `tools/check.sh`, checks the coverage both ways
   (each command in `plugin/commands/`, each MCP tool in `server.py` and each `BEANCOUNT_*`
   variable has a Reference entry, and each entry names an item that exists) and the links (each
   relative link and anchor in `README.md`, `docs/` and `dev/README.md` resolves). There is no
   check of the examples, because the code blocks are shell commands.
9. **Migration (Q9).** The spec moves the current content of `README.md` into the new structure.
   Each fact of the old README gets one home.
10. **Slices (Q10).** 6 tickets in a chain (#6 to #11), because most of them change `README.md` or
    the index of `docs/`.
11. **"Output in Claude Code in German" (Q11).** This means the replies of the agent to the
    developer. It is a personal preference, not a project rule.
12. **Rule in the repository (Q12).** `CLAUDE.md` and `dev/language-standard.md` replace "Write
    every summary to the user in German" with a neutral rule: reply to the developer in the
    language of the developer's message, in the style of ASD-STE100. `develop`, `feature-design`,
    `develop/grilling.md` and `develop/afk.md` use the same rule.
13. **Language of the product (Q13).** Postponed. The UI becomes multilanguage in a later spec.
    That change is larger than a switch to English. All docs are in English.
14. **Multilanguage UI (Q14).** A separate spec issue holds the topic until its phase A starts.

## Alternatives

- **Extend `develop` step 8 with the rules.** Not selected: the rules for two audiences and four
  templates would make the router of `develop` too long, and a docs-only change would not find
  them.
- **A docs website or a docs tool.** Not selected: the docs stay Markdown files in the repository
  (spec #5, out of scope).
- **Translate the docs to German.** Not selected: all docs are in English (Q13).
- **One ticket for all of the migration.** Not selected: most tickets change `README.md`; a chain
  of small tickets keeps each diff readable (Q10).

## Consequences

- Each ticket names "End-user docs" and "Developer docs". The automated review goes through
  `write-docs/review.md`.
- Until ticket #8 creates `docs/changelog.md`, a change that the end user can see writes its
  changelog entry into the PR.
- Until ticket #7 creates `dev/README.md`, the developer sections stay in `README.md`.
- `tests/test_design_docs.py` checks `write-docs`: front matter, trigger words, links, step files
  and the size limit of 15000 bytes for `SKILL.md`.
- The `description` of a command stays English. This is a known exception to CR-1 until the spec
  for a multilanguage UI decides.

## Sources

- Spec #5 "Documentation workflow with the skill write-docs" and ticket #6.
- `github.com/mattpocock/skills`, MIT licence: `.agents/writing-docs.md` and
  `skills/productivity/writing-for-agents/` (version 1.3.2), `skills/in-progress/perfect-docs/`
  (branch `main`, commit `adadb05` of 2026-11-30; not in version 1.3.2).
