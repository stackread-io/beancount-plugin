Closes #<ticket>

Base: `spec/<spec-n>-<slug>`. Part of spec #<spec>.
<For a finding PR: "Closes #<finding issue>" and "Base: `main`." Leave out "Acceptance criteria".>

## Summary

<What changed for the end user, in 2 to 4 sentences.>

## Acceptance criteria

- [x] <criterion of the ticket> — <test or command that shows it>

## Checks

- `tools/check.sh`: <pass | fail>, <number of tests>, <findings of the checker>
- Checked path: <what you ran, with which data, and what you saw>

## Docs

- <changed document and section | "none": reason>

## Assumptions

- <question> → <answer> (<reason>)

## Review findings

- <axis, file:line, rule> — <repaired | reason>

## Findings

- #<finding issue> <title> | "none"

## Open problems

- <failing check with output, open question, or "none">
