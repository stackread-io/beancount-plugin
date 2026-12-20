# Recipes: the commands of the GitHub REST API

This file holds each `gh api` command of the workflow. The other files of the skills name a recipe
by its name and link here. They do not repeat a command.

- Only `gh api` (REST) works in the cloud sessions. GraphQL and `gh pr` or `gh issue` do not work.
- `OWNER/REPO` is the value "Owner/repo" of [`.claude/workflow/config.md`](../../workflow/config.md).
- Write each body into a file in the scratchpad first. `-F body=@<file>` reads the file.
- In a local session, run each `gh` command with the sandbox off ([`afk.md`](afk.md#local-session)).

## Issues

| Recipe | Command |
| --- | --- |
| Read an issue | `gh api repos/OWNER/REPO/issues/<n> --jq .body` |
| Read the state of an issue | `gh api repos/OWNER/REPO/issues/<n> --jq .state` |
| Read the labels of an issue | `gh api repos/OWNER/REPO/issues/<n> --jq '[.labels[].name] \| join(",")'` |
| Read the comments of an issue | `gh api repos/OWNER/REPO/issues/<n>/comments --jq '.[].body'` |
| Create an issue | `gh api repos/OWNER/REPO/issues -f title='<title>' -F body=@<file> -f 'labels[]=<label>'` |
| Change the body | `gh api -X PATCH repos/OWNER/REPO/issues/<n> -F body=@<file>` |
| Write a comment | `gh api repos/OWNER/REPO/issues/<n>/comments -F body=@<file>` |
| Close an issue | `gh api -X PATCH repos/OWNER/REPO/issues/<n> -f state=closed -f state_reason=completed` |
| Close an issue as not planned | `gh api -X PATCH repos/OWNER/REPO/issues/<n> -f state=closed -f state_reason=not_planned` |
| Get the creation date of an issue | `gh api repos/OWNER/REPO/issues/<n> --jq .created_at` |

## Labels

| Recipe | Command |
| --- | --- |
| Create a label (once) | `gh api repos/OWNER/REPO/labels -f name=<label> -f color=<color>`. The labels and colors are in the config. |
| Add a label | `gh api repos/OWNER/REPO/issues/<n>/labels -f 'labels[]=<label>'` |
| Remove a label | `gh api -X DELETE repos/OWNER/REPO/issues/<n>/labels/<label>` |

## Specs and tickets

| Recipe | Command |
| --- | --- |
| Get the id of an issue | `gh api repos/OWNER/REPO/issues/<n> --jq .id` |
| Add a sub-issue to the spec | `gh api repos/OWNER/REPO/issues/<spec-n>/sub_issues -F sub_issue_id=<id of the ticket>` |
| Move a ticket to a different spec | `gh api repos/OWNER/REPO/issues/<new spec-n>/sub_issues -F sub_issue_id=<id of the ticket> -F replace_parent=true` |
| List the tickets of a spec | `gh api repos/OWNER/REPO/issues/<spec-n>/sub_issues --jq '.[] \| [.number, .state, (.labels \| map(.name) \| join(","))] \| @tsv'` |
| List the open specs | `gh api 'repos/OWNER/REPO/issues?labels=spec&state=open&per_page=100' --jq '.[] \| [.number, .title] \| @tsv'` |

## Search

| Recipe | Command |
| --- | --- |
| Search the issues | `gh api -X GET search/issues -f q='repo:OWNER/REPO is:issue <terms>'` |
| Search the open tickets | `gh api -X GET search/issues -f q='repo:OWNER/REPO is:issue is:open label:ticket <terms>'` |
| Search for duplicates | `gh api -X GET search/issues -f q='repo:OWNER/REPO is:issue is:open label:finding,spec,ticket <terms>'`. A comma in `label:` means "one of". |

## Pull requests

| Recipe | Command |
| --- | --- |
| Open a PR | `gh api repos/OWNER/REPO/pulls -f title='<title>' -f head=<branch> -f base=<base> -F body=@<file>` |
| Read the merge state of a PR | `gh api repos/OWNER/REPO/pulls/<pr> --jq '[.merged, .base.ref, .mergeable, .mergeable_state] \| @tsv'` |
| Read the CI checks of a PR | `gh api repos/OWNER/REPO/commits/<head sha>/check-runs --jq '.check_runs[] \| [.name, .status, .conclusion] \| @tsv'` |
| Read the review comments of a PR | `gh api repos/OWNER/REPO/pulls/<pr>/comments` and `gh api repos/OWNER/REPO/pulls/<pr>/reviews` |
| Read the body of a PR | `gh api repos/OWNER/REPO/pulls/<pr> --jq .body` |
| List the PRs into a branch | `gh api 'repos/OWNER/REPO/pulls?state=all&base=<branch>&per_page=100' --jq '.[] \| [.number, .merged_at, .title] \| @tsv'` |
| List the PRs of a branch | `gh api 'repos/OWNER/REPO/pulls?state=all&head=<owner>:<branch>&per_page=100' --jq '.[] \| [.number, .base.ref, .merged_at, .title] \| @tsv'` |
| Answer a review comment | `gh api repos/OWNER/REPO/pulls/<pr>/comments/<comment id>/replies -F body=@<file>` |
| Squash-merge a PR | `gh api -X PUT repos/OWNER/REPO/pulls/<pr>/merge -f merge_method=squash` |
| Merge a PR with a merge commit | `gh api -X PUT repos/OWNER/REPO/pulls/<pr>/merge -f merge_method=merge` |

## Branches

These recipes use `git`, not the REST API. They are here so that each step file names one place.

| Recipe | Command |
| --- | --- |
| Create a branch from `main` | `git fetch origin main`, then `git push origin origin/main:refs/heads/<branch>` |
| Last push of a branch | `git fetch origin <branch>`, then `git log -1 --format=%cI origin/<branch>` |
| Find the commits on `main` for a ticket | `git fetch origin main`, then `git log --oneline --since=<creation date of the spec> origin/main -- <paths of the ticket>` |
| Delete a branch on GitHub | `git push origin --delete <branch>` |

## Sweep

The recipes of the skill [`sweep`](../sweep/SKILL.md). The labels are in the config, also the
label `idea` of the placeholder specs. A list of more than 100 items needs `&page=2`, `&page=3`
and so on, until a page is empty. Do not use `--paginate`: it can stop after the first page.

| Recipe | Command |
| --- | --- |
| List the branches with their last commit | `git fetch --prune origin`, then `git for-each-ref --exclude=refs/remotes/origin/HEAD --format='%(refname:lstrip=3) %(objectname) %(committerdate:iso-strict)' refs/remotes/origin` |
| List the open PRs | `gh api 'repos/OWNER/REPO/pulls?state=open&per_page=100&page=<page>' --jq '.[] \| [.number, .head.ref, .base.ref] \| @tsv'` |
| List the merged PRs | `gh api 'repos/OWNER/REPO/pulls?state=closed&per_page=100&page=<page>' --jq '.[] \| select(.merged_at) \| [.number, .head.ref, .head.sha, .merged_at] \| @tsv'` |
| List the closed specs | `gh api 'repos/OWNER/REPO/issues?labels=spec&state=closed&per_page=100&page=<page>' --jq '.[] \| [.number, .closed_at, .title] \| @tsv'` |
| List the open issues with a label | `gh api 'repos/OWNER/REPO/issues?labels=<label>&state=open&per_page=100&page=<page>' --jq '.[] \| select(.pull_request \| not) \| [.number, .created_at, (.labels \| map(.name) \| join(",")), .title] \| @tsv'`. Labels: `ready-for-agent`, `blocked`, `spec`, `idea`, `finding`. |
| Find the session IDs of an issue | `gh api 'repos/OWNER/REPO/issues/<n>/comments?per_page=100' --jq '.[].body' \| grep -o 'session_01[A-Za-z0-9]*'` |
| Date of the label blocked | `gh api 'repos/OWNER/REPO/issues/<n>/events?per_page=100' --jq '[.[] \| select(.event == "labeled" and .label.name == "blocked")] \| last \| .created_at'` |

## Releases

The skill [`release`](../release/SKILL.md) uses these recipes. The tag workflow of the config
creates the tag and the GitHub release. A cloud session cannot create them (HTTP 403).

| Recipe | Command |
| --- | --- |
| Find the PR of a commit | `gh api repos/OWNER/REPO/commits/<sha>/pulls --jq '.[] \| [.number, .head.ref, .title] \| @tsv'` |
| Read the runs of a workflow | `gh api 'repos/OWNER/REPO/actions/workflows/<file name>/runs?per_page=3' --jq '.workflow_runs[] \| [.id, .status, .conclusion, .html_url] \| @tsv'` |
| Re-run the failed jobs of a run | `gh api -X POST repos/OWNER/REPO/actions/runs/<run id>/rerun-failed-jobs` |
| Read a tag | `gh api repos/OWNER/REPO/git/ref/tags/v<version> --jq .object.sha` |
| Read a release | `gh api repos/OWNER/REPO/releases/tags/v<version> --jq .html_url` |