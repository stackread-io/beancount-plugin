# ADR 0336: Workflow review: parallel specs, releases and a workflow package

Status: accepted, 2026-12-18. Adds rules to
[ADR 0004](0004-write-docs.md) (changelog fragments, Q7),
[ADR 0006](0006-spec-branch-and-coordinator.md),
[ADR 0008](0008-coordinator-limits-idle-waits-old-specs.md),
[ADR 0017](0017-local-ticket-sessions-and-phase-b-in-release-turn.md) and
[ADR 0020](0020-release-whole-spec-and-fresh-tickets.md). It does not change them.
[ADR 0408](0408-switch-to-agent-dev-workflow.md) adds the switch to the package (part 3).

## Context

The developer reviewed the workflow `develop` on 2026-12-18. The decisions are in spec #336.
The change is class K0. The review has three parts:

1. Part 1 is spec #336: unique ADR numbers, changelog fragments, ticket branches, the release
   procedure, this ADR and the release 0.4.0.
2. Part 2 builds the package `agent-dev-workflow`.
3. Part 3 moves this repository to the package.

The facts of spec #336, section "Goal":

- About 22 specs merged into `main` after the release 0.3.0 of 2026-12-06. The version in
  `plugin/.claude-plugin/plugin.json` stayed `0.3.0`.
- Claude Code keeps an installed plugin on its cached copy until the version string changes. So
  "Check for updates" probably gave the end user none of these changes.
- There was no procedure for a release.
- Specs run in parallel. 7 spec PRs merged on 2026-12-18 alone.
- Five ADR numbers were used two or three times (0005, 0007, 0015, 0017, 0018), because each spec
  branch took "the next free number".
- Agents renumbered PT, REF and CR identifiers by hand inside merge commits.
- `docs/changelog.md` had a conflict 4 times, because each spec wrote into the same section.
- Ticket sessions in cloud sessions used branches with the name `claude/…`, not
  `ticket/<n>-<slug>`.

The facts of the research:

- 18 spec PRs merged into `main` from 2026-12-12 to 2026-12-18. The merge commits record
  conflicts in `plugin/mcp/beancount_mcp/webui/sources.sha256` (6 times), `plugin/ui/README.md`
  (5 times) and `docs/changelog.md` (4 times).
- Ticket #216 was reverted and built again (#321), because spec #272 changed the same chart code.
- `main` has no branch protection.
- After a compaction, Claude Code attaches only the first 5,000 tokens of each invoked skill
  again.
- Cloud sessions do not add the marketplaces that a repository declares. They add the plugins of
  the claude.ai account.
- Each failure of a coordinator so far (ADR 0008, ADR 0017, ADR 0020 G1 and G4) was a mechanical
  step, not a judgement.

## Decision

The identifiers are those of the grilling of spec #336. The order in each group is the order of
the spec. "Part 1" marks a decision that spec #336 builds. The other decisions are for parts 2
and 3.

### Protection of `main` and concurrency

1. **Q6. Unique ADR numbers (part 1).** A new ADR takes the number of its spec issue, with 4
   digits: `dev/adr/<spec-n>-<slug>.md`, for example `0336-…`. Gaps in the sequence are
   acceptable. `tests/test_design_docs.py` also checks that ADR numbers, PT numbers and REF
   identifiers are unique. When the check fails after a merge of `main`, the coordinator
   renumbers the identifier of its own spec at step 12.
2. **R3-Q8. Duplicate ADR numbers (part 1).** The file of each number that came to `main` first
   keeps its number. Each later file takes the number of its spec issue. Each link to it changes.
3. **Q7. Changelog fragments (part 1).** Each spec writes `changelog.d/<spec-n>.md` with the
   groups of `.claude/skills/write-docs/templates/changelog-entry.md`, not
   `docs/changelog.md`. The release puts the fragments into `docs/changelog.md` and deletes them. This adds a rule to ADR 0004: an entry
   goes into the fragment, not under "Unreleased".
4. **Q14. Ticket branches (part 1).** A ticket session always uses `ticket/<n>-<slug>`. Branch
   names never contain "claude". The coordinator gives the branch to the cloud session
   (`outcome_branch` of `create_session`) and names it in the start prompt. `AGENTS.md` has the
   rule.
5. **Q3. Branch protection (part 1).** The developer sets the branch protection of `main` by hand.
   The API gives HTTP 403 to the agents. The steps are in spec #336, section "Steps for the
   developer".
6. **Q4. Guard at step 14.** When `main` moved since step 12, the coordinator merges `origin/main`
   into the spec branch again and runs `tools/check.sh --page` again. A sub-agent reviews the
   merge commit against both parents for lost changes of `main`. The approval stays valid on a
   merge without conflict. After a conflict resolved by hand, the coordinator shows the resolution
   and asks again.
7. **Q5. Overlap of specs.** The spec template gets the section "Touches" (areas, not file paths).
   At the release, the agent compares it with the open specs. The developer decides for each
   overlap: serialize, contract owner, or proceed. Default: serialize for the same behaviour,
   proceed for additions to a shared file.
8. **Q8. Broadcast.** After step 14, the coordinator comments "landed" on each open spec with a
   spec branch (changed areas and interfaces) and sends the same text to its coordinator. That
   coordinator merges `main` at its next turn, runs the checks and forwards the facts to its
   ticket sessions.
9. **— (no identifier). Merge of the spec tip.** A ticket session merges the tip of the spec branch
   into its branch before its PR and runs the checks again.

### Orchestration

10. **Q1. Direction.** Hybrid. Keep the phases, the spec branch and the coordinator. The core
    steps are in the first 5,000 tokens of `SKILL.md`. All `gh api` commands are in one recipe
    file. Each branch has one trigger in the description. Checks or hooks replace the "Mistakes"
    lists where a check is possible.
11. **Q2. Fast lane.** A K0 or K1 change that fits into one session and touches no area of an open
    spec: grilling, one ticket issue, branch, PR to `main`, approval. No spec branch, no
    coordinator. The checks and the automated review stay.
12. **R4-Q1, R5-Q1. Orchestration.** `scripts/frontier.mjs` decides, the coordinator executes. The
    script reads GitHub and git. The coordinator reads the states of the sessions with its tools
    and gives them to the script as JSON. `CLAUDE_CODE_REMOTE` selects the rules for cloud or
    desktop. A session of the other environment is marked "archive by hand". Event-driven
    triggers are checked again at version 1.0 of a generic package.
13. **R5-Q2. Stopped local session.** A ticket session pushes a work-in-progress commit at steps 6,
    7, 8 and 9. When the last push is older than 2 hours without a report, the coordinator asks
    the developer whether to continue the ticket in a new session.

### Version of the workflow, resume and clean-up

14. **Q9. Version of the workflow.** The package has a semver version and a `CHANGELOG.md`. Each
    spec records the version at its release. PATCH: no action. MINOR: from the next phase. MAJOR:
    the coordinator merges `main`, starts the skill again and tells the developer. Ticket sessions
    finish on their start version.
15. **Q10. Clean-up.** `sweep` reports only, and acts after a yes of the developer: sessions of
    closed specs, merged branches, branches without a PR, `ready-for-agent` tickets without a
    session, `blocked` tickets older than 7 days, placeholder specs (new label `idea`). It runs as
    a short report at the start of each phase A, and on request. No stale bot.
16. **Q11. Resume.** A `SessionStart` hook with the matcher `resume|compact` runs
    `session-facts.sh` with a timeout of 5 s. It prints facts only: the branch, the commits ahead
    and behind `origin/main` and the spec branch, uncommitted or unpushed work, the state of the
    ticket and the spec, a different workflow version. It prints nothing on other branches. A
    section "Resume" in `develop` maps the facts to actions.
17. **R3-Q7. Prototype branches.** Step 14 deletes the `proto/*` branch of the spec after the ADR
    and the run folder are on `main`. The ADR links to the merge commit.

### Release management

18. **Q13. Release (part 1).** The developer starts it. The procedure has these steps:
    1. It collects the fragments and the section "Unreleased" into `## <version> - <date>`.
    2. It sets the version in `plugin.json` and in `beancount_mcp.__version__`.
    3. It builds the shipped page.
    4. It opens a release PR to `main`.

    After the approval and the merge, the agent tags `v<version>` on the merge commit. It creates
    a GitHub release with the entries of the version. Each spec states "Release impact": none,
    patch, minor or major. Before 1.0, "minor" means a new feature. The procedure proposes the
    version from the highest impact.
19. **R6-Q4. First release (part 1).** 0.4.0, at the end of spec #336, after its merge to `main`.
20. **R3-Q6. Shipped page.** Spec branches do not commit `plugin/mcp/beancount_mcp/webui/`.
    `tools/check.sh --page` builds it only to check it. The release builds and commits it.

### The package `agent-dev-workflow`

21. **Q12. Standards.** They stay in this repository (`dev/`). Their readers: the CI checker and
    tests, code comments, `CONTRIBUTING.md`, the shipped skill `beancount-voice`, `AGENTS.md`.
22. **R2-Q1. Distribution.** Each repository has a copy of the package (`.claude/skills/…` and a
    version file), written by `scripts/update.sh`. Not a plugin: plugins of a repository do not
    load in cloud sessions, and other harnesses do not read plugins.
23. **R2-Q2, R4-Q2. Configuration.** `.claude/workflow/config.md` holds only repository facts:
    owner/repo, check command, paths of the standards, label names, generated files. Part 3 writes
    it once by hand. No `setup` skill for now.
24. **R2-Q3. Content of the package.** These move to the package: the process of `develop`,
    `grilling`, the method of `feature-design`, the method of `write-docs`, `sweep`, the resume
    script, the generic steps of a release, the ASD-STE100 rules for developer text as the
    default. These stay here: the design standard, the content of the language standard,
    `beancount-voice`, `tools/check.sh`, `tools/check_ui_standard.py`.
25. **R3-Q1. Generic or not.** No further abstraction. Version 1.x keeps the assumptions of this
    repository (classes K0 to K3, EUI review, shipped page, sandbox facts). A later major version
    generalizes it with a second project. The package builds itself with its last released
    version.
26. **R2-Q4, R3-Q2. Skills.** 8 skills: `develop`, `grilling`, `feature-design`, `write-docs`,
    `review` (spec and standards in separate sub-agents, and a mode for lost changes in a merge),
    `release`, `sweep`, `retro` (gaps of the workflow become issues of the package). Scripts:
    `update.sh`, `session-facts.sh`, `frontier.mjs`, `check.mjs`.
27. **R3-Q3. Invocation.** Only the developer invokes `release`, `sweep` and `retro`. The model
    invokes `develop`, `grilling`, `feature-design`, `write-docs` and `review`.
28. **R3-Q4. Read-only copy.** A repository changes only `.claude/workflow/config.md`. `check.mjs`
    runs in `tools/check.sh` and fails when a copied file differs from its checksum. A gap goes to
    the package through `retro`.
29. **R3-Q5. Update.** An agent runs `scripts/update.sh vX.Y.Z` on request. The update is a
    fast-lane change. Its PR lists the changelog entries and, for MAJOR, the migration steps. Then
    the broadcast of Q8 follows.
30. **R2-Q6. Scope.** Claude Code (cloud sessions and the desktop app) first. Neutral text, one
    tool table for each harness. GitHub only, with `gh api` REST.
31. **R2-Q8, R6-Q1. Package repository.** `agent-dev-workflow`, public, MIT licence with the
    notice of the adapted Matt Pocock skills, first version 1.0.0.

### Order and switchover

32. **R6-Q3. Record of the decisions (part 1).** This ADR, with the number of spec #336, records
    the decisions of the grilling. Part 3 refers to it.
33. **R2-Q7, R6-Q3. Order.** Part 1: spec #336. Part 2: bootstrap `agent-dev-workflow` 1.0.0 from
    one spec issue there, built with the current `develop`. Part 3: migration of this repository
    (copy, configuration, hook, removal of the old skill folders, shipped page only at a release).
34. **R6-Q2. Switchover.** Specs released after the switch use the new workflow. Specs that run at
    the switch finish on the old rules. The branch protection applies at once. Specs #48, #12 and
    #37 go to the first `sweep` report.

## Alternatives

- **A merge queue.** Not selected (spec #408, Q10, [ADR 0408](0408-switch-to-agent-dev-workflow.md)):
  the ruleset of `main` stays as it is: a pull request, the 4 required checks and "up to date".
  The guard of step 14 of `develop` reviews the merge of `main` into the spec branch and covers
  the risk of a merge without a queue.
- **Standards inside the skill.** Not selected: the standards have readers outside the workflow
  (the CI checker and tests, about 3,500 rule identifiers in code comments, `CONTRIBUTING.md`, the
  shipped skill `beancount-voice`, `AGENTS.md`). A move saves no context.
- **One merged skill instead of several.** Not selected: after a compaction, Claude Code attaches
  only the first 5,000 tokens of a skill again. The guidance for `SKILL.md` is at most 500 lines.
  `write-docs` also runs without `develop`.
- **Distribution as a plugin.** Not selected: repository marketplaces do not load in cloud
  sessions, other agents do not read plugins, and a repository cannot fix its version.
- **Event-driven orchestration.** Not selected: GitHub triggers (research preview, cloud sessions
  only) and `claude-code-action` in runners (no app session to answer in) do not support local
  sessions. Check again at version 1.0 of a generic package.
- **A generic package now.** Not selected: there is no second project. A wrong abstraction costs
  more than a later generalization.
- **A `setup` skill now.** Not selected: only a second project needs it.
- **First version 0.1.0 of the package.** Not selected: in 0.x the meaning of MAJOR, MINOR and
  PATCH is not clear.
- **A release with each spec merge, and a version from the commit.** Not selected: the developer
  keeps control, and the changelog keeps its version headings.

## Consequences

- The tickets of spec #336 change the ADR numbers, the changelog, the branch names and the
  release now.
- Parts 2 and 3 are separate specs. Until part 3, the decisions without "part 1" are records only.
- Running specs finish on the old rules (R6-Q2).
- The developer sets the branch protection of `main` by hand (Q3).
- ADR 0004 still says that an entry goes under "Unreleased". Q7 adds a rule for new specs: an
  entry goes into `changelog.d/<spec-n>.md`. The release still collects old entries from
  "Unreleased".

## Sources

- Spec #336 and its tickets #337 to #341.
- Matt Pocock skills, version 1.3.2: `implement-spec`, `to-tickets`, `to-spec`,
  `writing-for-agents`, `handoff`, `retro`, `software-factory`.
- Claude Code docs on code.claude.com: skills, hooks, plugins (install, loading), cloud
  environments, Claude Code on the web, worktrees, scheduled tasks.
- GitHub docs: protected branches, merge queues.
