Closes #<spec>

## Summary

<What changed for the end user, in 2 to 4 sentences.>

- Release impact: <none | patch | minor | major> — <reason, copied from the spec>

## Tickets

- #<ticket> <title of the ticket> — PR #<ticket PR>, merged into `spec/<spec-n>-<slug>`

## Checks

- `tools/check.sh` on the spec branch: <pass | fail>, <number of tests>, <findings of the checker>
- Checked path: <what you ran for each ticket, with which data, and what you saw>

## Docs

- <changed document and section | "none": reason>

## Assumptions

- #<ticket>: <question> → <answer> (<reason>)

## Review findings

- #<ticket>: <axis, file:line, rule> — <repaired | reason>

## Findings

- #<ticket | "coordinator">: #<finding issue> <title> | "none"

## Open problems

- <failing check with output, open question, or "none">

## Approval

Review the diff of this PR. Write review comments for changes. Write the approval as a message in
the coordinator session `<session ID>`, for example "approved". After the approval, the
coordinator merges this PR into `main` with a merge commit.
