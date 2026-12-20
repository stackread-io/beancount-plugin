# <verb> <result>

Labels: `ticket`, after the release `ready-for-agent`. Sub-issue of spec #<spec>, or "fast lane".

## What to build

<One vertical slice: the behaviour that the end user or the developer can see or test after this
ticket. Name the layers that it goes through.>

## Acceptance criteria

- [ ] <Given … when … then …, testable by a test or a command>
- [ ] The check command of the config passes.

## Checks

- <check command of the config>
- <additional command or acceptance test>
- Path of the end user: <the command, the tool, the page or the skill to run once, with which data>

## Rules

- Load: <standards of the config and their modules | `AGENTS.md` | `.claude/skills/develop/rules.md`>.
- Rules that apply: <rule identifiers from plan.md, or "none">.

## Docs

- End-user docs: <document and section | "none": reason>
- Developer docs: <document and section | "none": reason>
- Changelog: <changelog of the config | "none": reason>

## Blocked by

- <#m | none>

## Out of scope

- <what this ticket must not change>

## Start prompt

The author of the ticket fills in `<owner/repo>` from the config, the spec branch and
`<ticket-slug>` (rule for branch names in `.claude/skills/develop/rules.md`). The coordinator
fills in `<n>` and `<session-id>` when it starts the session (`coordinate.md`). A fast-lane ticket
has no start prompt.

```
Setze Ticket #<n> von <owner/repo> mit dem Skill develop um, Phase B (afk.md).
Spec-Branch: spec/<spec-n>-<slug>. Koordinator-Session: <session-id>.
Ticket-Branch: ticket/<n>-<ticket-slug>. Arbeite auf diesem Branch, auch wenn die Session einen anderen Branch nennt.
Arbeite ohne Rückfragen. Merge den Ticket-PR in den Spec-Branch und melde dich beim Koordinator.
```
