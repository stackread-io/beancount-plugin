# <verb> <result>

Labels: `ticket`, after the release `ready-for-agent`. Sub-issue of spec #<spec>.

## What to build

<One vertical slice: the behaviour that the end user or the developer can see or test after this
ticket. Name the layers that it goes through: MCP tool, logic, report, text, tests.>

## Acceptance criteria

- [ ] <Given … when … then …, testable by a test or a command>
- [ ] `tools/check.sh` passes.

## Checks

- `tools/check.sh`
- <additional command, for example `tools/check.sh --look "http://localhost:5173/#konto"`, or an
  acceptance test>
- Path of the end user: <the command, the tool or the page to run once, with which data>

## Rules

- Load: `dev/design-standard.md` <modules>, `dev/language-standard.md` <modules>.
- Rules that apply: <rule identifiers from plan.md, or "none">.
- EUI pages: <paths under `eui.elastic.co/docs/` from plan.md, section "EUI pages", or "none"> (CR-15).

## Docs

- End-user docs: <`README.md`, section … | `docs/…` | `plugin/README.md` | "none": reason>
- Developer docs: <`dev/…` | `.claude/skills/…` | `AGENTS.md` | `CLAUDE.md` | "none": reason>
- Changelog: <`changelog.d/<spec-n>.md` | "none": reason>

## Blocked by

- <#m | none>

## Out of scope

- <what this ticket must not change>

## Start prompt

The author of the ticket fills in `<ticket-slug>` (rule for branch names in `AGENTS.md`). The
coordinator fills in `<n>` and `<session-id>` when it starts the session (`coordinate.md`).

```
Setze Ticket #<n> von b0r1sp/beancount-plugin mit dem Skill develop um, Phase B (afk.md).
Spec-Branch: spec/<spec-n>-<slug>. Koordinator-Session: <session-id>.
Ticket-Branch: ticket/<n>-<ticket-slug>. Arbeite auf diesem Branch, auch wenn die Session einen anderen Branch nennt.
Arbeite ohne Rückfragen. Merge den Ticket-PR in den Spec-Branch und melde dich beim Koordinator.
```
