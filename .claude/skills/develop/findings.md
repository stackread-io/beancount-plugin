# Findings: sort, file, fix

A **finding** is a problem that an agent sees beside the current work: a flaky test, a wrong line
in the docs, a gap in a procedure. The open issues with the label `finding` are the one list of
findings. The decisions are in spec #378 (Q1 to Q5).

`OWNER/REPO` is `b0r1sp/beancount-plugin`.

## Sort a finding

Each session sorts each finding at once: in phase A, in a ticket session, in the coordinator
session and in a finding fix. The findings of the automated review (step 9) that are not about an
acceptance criterion or a "must" or "do not" rule of the ticket are findings too.

A finding is **critical** when one of these is true:

- It blocks the merge or the release of the current goal.
- `main` is red.
- It can lose book data or harm security.

1. Critical: fix it in the current work, on the current branch. Write it into the PR, section
   "Open problems", with "fixed".
2. Not critical: [file it](#file-a-finding). Then continue the main work. Do not fix it in the
   current work.

## File a finding

1. Search for a match in the open issues with the labels `finding`, `spec` and `ticket`:
   `gh api -X GET search/issues -f q='repo:OWNER/REPO is:issue is:open label:finding,spec,ticket <words>'`.
   Use two or three words of the finding: the file, the test, the command.
2. On a match, write a comment on that issue: where seen, what, found in. Do not file a new issue.
3. Otherwise write the body with [`templates/finding.md`](templates/finding.md). Write no personal
   data and no real book data.
4. Create the issue:
   `gh api repos/OWNER/REPO/issues -f title='<what, in one line>' -F body=@<file> -f 'labels[]=finding'`.
5. Write the number of the issue into the PR, section "Findings". If the session has no PR yet,
   keep the number for its PR.

**Gate:** each non-critical finding has a `finding` issue or a comment on a matching issue. The PR
lists each number in "Findings", or "none".

## Fix a finding

Only the developer starts a finding fix, for example "fix finding #42" or "fix the open findings".
No agent starts one on its own. Each fix runs in its own session. It can run in parallel to a spec.

A finding becomes a spec when it needs more than one session, a design decision, or UI class K2
or K3 ([`classify.md`](classify.md)). Then start at step 1 of [`develop`](SKILL.md). Close the
`finding` issue as "not planned" with a comment that names the spec.

1. Read the issue: `gh api repos/OWNER/REPO/issues/<n> --jq .body`. Check the label `finding` and
   the state `open`.
2. Create the branch from the newest `main`: `git fetch origin main`, then
   `git checkout -B finding/<n>-<slug> origin/main`. The slug follows the rule for branch names in
   `AGENTS.md`.
3. Fix the finding with a test, or with the check that shows it for a docs finding. Follow the
   standards and the load matrices. List the loaded modules in the PR, section "Summary".
4. Run `tools/check.sh` until it passes ([loop of the checks](afk.md#loop-of-the-checks-step-7)).
   Run the path of the end user or of the developer once.
5. If a document changes, start the skill [`write-docs`](../write-docs/SKILL.md).
6. Run the [automated review](afk.md#automated-review) with a sub-agent. Give it the `finding`
   issue instead of the ticket and the spec, and the diff `git diff origin/main...HEAD`.
7. Push the branch: `git push -u origin finding/<n>-<slug>`.
8. Write the body with [`templates/pr.md`](templates/pr.md). The body starts with `Closes #<n>`.
   The base is `main`.
9. Open the PR to `main`:
   `gh api repos/OWNER/REPO/pulls -f title='<title of the finding>' -f head=finding/<n>-<slug> -f base=main -F body=@<file>`.
10. Give the developer the URL. Wait for the approval in the session. A GitHub comment is not an
    approval. Repair each review comment with steps 3 to 6.
11. After the approval, squash-merge:
    `gh api -X PUT repos/OWNER/REPO/pulls/<pr>/merge -f merge_method=squash`.
12. Check that the issue is closed: `gh api repos/OWNER/REPO/issues/<n> --jq .state`. If it is
    open, close it:
    `gh api -X PATCH repos/OWNER/REPO/issues/<n> -f state=closed -f state_reason=completed`.

**Gate:** the finding PR is merged into `main` after the approval, and the `finding` issue is
closed.
