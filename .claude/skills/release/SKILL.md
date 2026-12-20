---
name: release
description: Version release of this repository - propose the version from the release impact of the merged specs and PRs since the last tag, prepare the branch release/<version> with the release command of the config, open the release PR, merge it after the approval of the developer, and check the tag and the GitHub release that the tag workflow creates. Only the developer starts it with the command /release, for example "/release" or "/release 1.2.0".
disable-model-invocation: true
---

# Release

A version release brings the changes on the default branch to the users of the repository. It is
not the release of tickets in step 5 of [`develop`](../develop/SKILL.md). Only the developer
starts a version release (R3-Q3 of spec #1).

Read the facts of this repository in [`.claude/workflow/config.md`](../../workflow/config.md):
owner/repo, default branch, check command, section "Release" (release command, tag workflow),
generated files, changelog, workflow version. Each command of the GitHub REST API is in
[`recipes.md`](../develop/recipes.md). Reply to the developer in the language of the developer's
message, with the rules of [`develop/rules.md`](../develop/rules.md). Write the PR and the commit
in English.

A cloud session cannot create a tag or a GitHub release (HTTP 403, `b0r1sp/beancount-plugin#380`).
The tag workflow of the config creates both after the merge. The agent does not create them.

## Release impact

Each spec has the line "Release impact": none, patch, minor or major.

- **major:** a change that breaks a use or a workflow of the user, or a migration step.
- **minor:** a new feature.
- **patch:** a repair or a small change that the user can see.
- **none:** a change that the user cannot see.

## 1. Propose the version

1. Get the history and the tags: `git fetch origin <default branch> --tags`. In a shallow clone,
   for example in a cloud session, run `git fetch --unshallow origin <default branch>` first.
2. Find the last tag: `git describe --tags --abbrev=0 origin/<default branch>`, for example
   `v1.1.0`. Without a tag, the last version is the version in the workflow version file of the
   config, and the range is the whole history: in items 3 and 5, write
   `origin/<default branch>` instead of `v<last version>..origin/<default branch>`.
3. List the merge commits since the tag:
   `git log --merges --first-parent --oneline v<last version>..origin/<default branch>`.
4. For each merged spec (branch `spec/<spec-n>-<slug>`), read the line "Release impact" of the
   spec (recipe "Read an issue"). A spec without the line counts as "minor" when its changelog
   entries have "Added", else as "patch".
5. List the squash commits since the tag:
   `git log --no-merges --first-parent --oneline v<last version>..origin/<default branch>`. Find
   the PR of each one (recipe "Find the PR of a commit"). A fast-lane PR or a finding PR that
   changes what the user sees counts as "patch", another one as "none". The ticket of a fast-lane
   PR can have the line "Release impact": use it.
6. Propose the version from the highest impact. Before 1.0.0, "major" and "minor" raise Y of
   `X.Y.Z`, and "patch" raises Z. From 1.0.0, "major" raises X, "minor" raises Y, "patch" raises
   Z. When all impacts are "none", tell the developer that a release is not necessary.
7. Show the developer the list of specs and PRs with their impact, and the proposed version.

**Gate:** the developer confirms the version in the session.

## 2. Prepare the release branch

1. Create the branch from the newest default branch: `git fetch origin <default branch>`, then
   `git checkout -b release/<version> origin/<default branch>`.
2. Run the release command of the config with the version. Keep the printed text for step 3.
3. Build each generated file of the config. A spec branch does not commit them. The release
   commits them (R3-Q6 of spec #1).
4. Run the check command of the config. It must pass. Repair a failure on the release branch
   only when the repair is part of the release (version, changelog, generated files). Otherwise
   stop and tell the developer.
5. Run `git status --short --ignored`. Each generated file of the config must be in the commit.
6. Commit all changes with the message "Release <version>", with the commit rules of
   `develop/rules.md`. Push the branch: `git push -u origin release/<version>`.

**Gate:** the check command passes on `release/<version>`, and the branch is pushed with the
release command's changes and the generated files.

## 3. Open the release PR

Open a PR from `release/<version>` to the default branch (recipe "Open a PR"). The title is
"Release <version>". The body holds the printed text of step 2.2 and the list of step 1.7. Give
the developer the URL.

**Gate:** the PR exists and the developer has the URL.

## 4. Merge after the approval

1. Wait for the approval of the developer in this session. A GitHub comment is not an approval.
2. When the default branch moved since step 2, merge it into `release/<version>`, run the check
   command again and push. After a conflict, ask the developer again.
3. Merge the PR with a merge commit (recipe "Merge a PR with a merge commit"). Do not
   squash: the tag workflow tags the merge commit.

**Gate:** the approval is a message in this session, after the last push. The PR is merged with a
merge commit.

## 5. Check the tag and the GitHub release

The tag workflow of the config starts on the merge. It reads the version from the branch name,
creates the annotated tag `v<version>` on the merge commit and a GitHub release with the section
`## <version>` of the changelog.

1. Wait one minute. Read the last run of the tag workflow (recipe "Read the runs of a
   workflow").
2. Read the tag (recipe "Read a tag") and the release (recipe "Read a release").
3. When both exist, tell the developer the URL of the release.
4. When the run failed, read the failed step in the run.
   - A temporary cause, for example a network error: re-run the failed jobs (recipe "Re-run the
     failed jobs of a run"). A re-run keeps a tag or a release of the first run.
   - A cause in the merge commit, for example a missing changelog section: a re-run reads the
     same commit and fails again. Tell the developer the cause. The developer creates the
     missing tag or release on GitHub by hand.

   Tell the developer the URL of the run.

**Gate:** the tag `v<version>` and the GitHub release exist, and the developer has the URL of the
release. Or the developer has the URL of the failed run and the cause.

## Rules

- Only the developer starts a version release. Do not start it from another skill.
- Merge the release PR into the default branch only after the approval of the developer in the
  session.
- Do not create a tag or a GitHub release by hand. The tag workflow creates both.
- The branch name is `release/<version>`, with the version X.Y.Z and no prefix "v". The tag
  workflow reads the version from it.
