#!/usr/bin/env bash
# Prints the facts of a session for the section "Resume" of the skill develop (Q11 of spec #1).
#
# A SessionStart hook with the matcher "resume|compact" runs this script (timeout 5 s). Claude
# Code adds the output to the context of the session. The script prints facts only, no actions:
#
#   - the branch,
#   - the commits ahead of and behind origin/main and the spec branch,
#   - uncommitted files and unpushed commits,
#   - the state of the issue and of the PR of the branch, and of the spec and the spec PR,
#   - the workflow version on origin/main against the version that the spec records.
#
# It prints nothing on a branch that is not spec/*, ticket/*, finding/* or release/*. It never
# fails: each error becomes a line "fact not available: <reason>", and it always exits 0.
# It reads "Owner/repo" from .claude/workflow/config.md. It runs "git fetch" and "gh api" with
# time limits, so that the whole script ends in less than 5 s.
#
# Usage: session-facts.sh [--root <dir>]
# Without --root, it uses the git repository of the working directory.

set -u

FETCH_LIMIT=1.5
GH_LIMIT=1.2
CONFIG_FILE=.claude/workflow/config.md

root=""
tmp=""
lines=()

fact() {
  lines+=("- $1")
}

na() {
  lines+=("- fact not available: $1")
}

cleanup() {
  if [ -n "$tmp" ] && [ -d "$tmp" ]; then
    rm -rf "$tmp"
  fi
}

# Runs a command with a time limit and writes its stdout to a file. Portable: macOS has no
# "timeout". Returns the exit status of the command, or 124 after the time limit.
run_limited() {
  local limit="$1" out="$2" pid killer status
  shift 2
  "$@" > "$out" 2> /dev/null < /dev/null &
  pid=$!
  (
    sleep "$limit"
    kill "$pid" 2> /dev/null
  ) > /dev/null 2>&1 < /dev/null &
  killer=$!
  wait "$pid"
  status=$?
  kill "$killer" 2> /dev/null
  wait "$killer" 2> /dev/null
  # A command that the killer stopped ends with 128 + 15.
  if [ "$status" -eq 143 ]; then
    return 124
  fi
  return "$status"
}

g() {
  git -C "$root" "$@" 2> /dev/null
}

# Prints "<ahead> ahead, <behind> behind" of HEAD against a ref.
counts() {
  local left_right
  left_right="$(g rev-list --left-right --count "$1...HEAD")" || return 1
  # The output is "<behind>\t<ahead>".
  set -- $left_right
  echo "$2 ahead, $1 behind"
}

# Prints the version in the workflow version file on a ref: .claude/workflow/VERSION in a
# repository that uses the package, VERSION in the package itself.
version_on() {
  local value
  for path in .claude/workflow/VERSION VERSION; do
    if value="$(g show "$1:$path")"; then
      echo "$value" | head -n 1 | tr -d '[:space:]'
      return 0
    fi
  done
  return 1
}

# Prints "Owner/repo" of the config, or nothing.
owner_repo() {
  local file="$root/$CONFIG_FILE"
  [ -f "$file" ] || return 1
  sed -n 's/^- Owner\/repo: `\([^`/]*\/[^`/]*\)`.*/\1/p' "$file" | head -n 1
}

# Finds the spec branch of a ticket branch without GitHub: the one remote spec branch that
# shares a commit with HEAD that is not on origin/main.
local_spec_branch() {
  local ref base found=""
  for ref in $(g for-each-ref --format='%(refname:short)' 'refs/remotes/origin/spec/*'); do
    base="$(g merge-base HEAD "$ref")" || continue
    if g merge-base --is-ancestor "$base" origin/main; then
      continue
    fi
    if [ -n "$found" ]; then
      return 1
    fi
    found="$ref"
  done
  [ -n "$found" ] || return 1
  echo "$found"
}

main() {
  if [ "${1:-}" = "--root" ] && [ -n "${2:-}" ]; then
    root="$2"
  else
    root="$(git rev-parse --show-toplevel 2> /dev/null)" || return 0
  fi

  local branch kind number
  branch="$(g symbolic-ref --quiet --short HEAD)" || return 0
  case "$branch" in
    spec/* | ticket/* | finding/*)
      kind="${branch%%/*}"
      number="${branch#*/}"
      number="${number%%-*}"
      case "$number" in
        '' | *[!0-9]*) number="" ;;
      esac
      ;;
    release/*)
      kind=release
      number=""
      ;;
    *) return 0 ;;
  esac

  tmp="$(mktemp -d 2> /dev/null)" || tmp=""
  if [ -z "$tmp" ]; then
    echo "Facts of this session (session-facts.sh):"
    echo "- branch: $branch"
    echo "- fact not available: no temporary folder"
    return 0
  fi
  trap cleanup EXIT

  fact "branch: $branch"

  # 1. Fetch, with a time limit. The counts use the refs of the last fetch on a failure.
  run_limited "$FETCH_LIMIT" "$tmp/fetch" git -C "$root" fetch --quiet --no-tags origin
  case $? in
    0) ;;
    124) na "git fetch origin took longer than $FETCH_LIMIT s; the counts use the last fetch" ;;
    *) na "git fetch origin failed; the counts use the last fetch" ;;
  esac

  # 2. GitHub facts, round 1: the issue of the branch and the PR of the branch.
  local repo owner gh_ok=1
  repo="$(owner_repo)"
  if [ -z "$repo" ]; then
    na "GitHub facts: no line \"- Owner/repo:\" in $CONFIG_FILE"
    gh_ok=0
  elif ! command -v gh > /dev/null 2>&1; then
    na "GitHub facts: gh is not installed"
    gh_ok=0
  fi
  owner="${repo%%/*}"

  local issue_status=0 pr_status=0
  if [ "$gh_ok" -eq 1 ]; then
    if [ -n "$number" ]; then
      run_limited "$GH_LIMIT" "$tmp/issue" gh api "repos/$repo/issues/$number" \
        --jq '[.state, ([.labels[].name] | join(",")), ((.parent_issue_url // "") | split("/") | last)] | @tsv' &
      local issue_pid=$!
    fi
    run_limited "$GH_LIMIT" "$tmp/pr" gh api "repos/$repo/pulls?head=$owner:$branch&state=all&per_page=1" \
      --jq '.[0] // empty | [.number, .state, (.merged_at // ""), .base.ref] | @tsv' &
    local pr_pid=$!
    if [ -n "$number" ]; then
      wait "$issue_pid"
      issue_status=$?
    fi
    wait "$pr_pid"
    pr_status=$?
  fi

  # 3. The spec of a ticket: from the parent issue on GitHub, else from the local refs.
  local spec_number="" spec_branch=""
  case "$kind" in
    spec)
      spec_number="$number"
      spec_branch=""
      ;;
    ticket)
      if [ "$gh_ok" -eq 1 ] && [ "$issue_status" -eq 0 ]; then
        spec_number="$(cut -f 3 "$tmp/issue")"
      fi
      if [ -n "$spec_number" ]; then
        spec_branch="$(g for-each-ref --format='%(refname:short)' "refs/remotes/origin/spec/$spec_number-*" | head -n 1)"
      fi
      if [ -z "$spec_branch" ]; then
        spec_branch="$(local_spec_branch)"
      fi
      if [ -z "$spec_number" ] && [ -n "$spec_branch" ]; then
        spec_number="${spec_branch#origin/spec/}"
        spec_number="${spec_number%%-*}"
      fi
      ;;
  esac

  # 4. Local facts: counts, uncommitted files, unpushed commits.
  local value
  if value="$(counts origin/main)"; then
    fact "commits against origin/main: $value"
  else
    na "commits against origin/main: no ref origin/main"
  fi
  if [ "$kind" = ticket ]; then
    if [ -z "$spec_branch" ]; then
      na "commits against the spec branch: no spec branch found"
    elif value="$(counts "$spec_branch")"; then
      fact "commits against $spec_branch: $value"
    else
      na "commits against $spec_branch: git rev-list failed"
    fi
  fi
  if value="$(g status --porcelain)"; then
    fact "uncommitted files: $(printf '%s' "$value" | grep -c '')"
  else
    na "uncommitted files: git status failed"
  fi
  if g rev-parse --verify --quiet "refs/remotes/origin/$branch" > /dev/null; then
    fact "unpushed commits: $(g rev-list --count "origin/$branch..HEAD")"
  else
    fact "unpushed commits: the branch is not on origin"
  fi

  # 5. GitHub facts: the issue and the PR of the branch.
  if [ "$gh_ok" -eq 1 ]; then
    if [ -n "$number" ]; then
      if [ "$issue_status" -eq 0 ]; then
        fact "$kind #$number: $(cut -f 1 "$tmp/issue"), labels: $(cut -f 2 "$tmp/issue")"
      else
        na "$kind #$number: gh api failed or took longer than $GH_LIMIT s"
      fi
    fi
    if [ "$pr_status" -eq 0 ]; then
      fact "PR of $branch: $(pr_text "$tmp/pr")"
    else
      na "PR of $branch: gh api failed or took longer than $GH_LIMIT s"
    fi
  fi

  # 6. GitHub facts, round 2: the spec and the spec PR of a ticket, and the workflow version.
  local spec_body_status=1 spec_pr_status=1
  if [ "$gh_ok" -eq 1 ] && [ -n "$spec_number" ]; then
    run_limited "$GH_LIMIT" "$tmp/spec" gh api "repos/$repo/issues/$spec_number" \
      --jq '[.state, (first(.body // "" | capture("Workflow version: *`?(?<v>[0-9]+[.][0-9]+[.][0-9]+)") | .v) // "")] | @tsv' &
    local spec_pid=$!
    if [ "$kind" = ticket ] && [ -n "$spec_branch" ]; then
      run_limited "$GH_LIMIT" "$tmp/spec-pr" gh api "repos/$repo/pulls?head=$owner:${spec_branch#origin/}&state=all&per_page=1" \
        --jq '.[0] // empty | [.number, .state, (.merged_at // ""), .base.ref] | @tsv' &
      local spec_pr_pid=$!
      wait "$spec_pr_pid"
      spec_pr_status=$?
    fi
    wait "$spec_pid"
    spec_body_status=$?
    if [ "$kind" = ticket ]; then
      if [ "$spec_body_status" -eq 0 ]; then
        fact "spec #$spec_number: $(cut -f 1 "$tmp/spec")"
      else
        na "spec #$spec_number: gh api failed or took longer than $GH_LIMIT s"
      fi
      if [ -n "$spec_branch" ]; then
        if [ "$spec_pr_status" -eq 0 ]; then
          fact "PR of ${spec_branch#origin/}: $(pr_text "$tmp/spec-pr")"
        else
          na "PR of ${spec_branch#origin/}: gh api failed or took longer than $GH_LIMIT s"
        fi
      fi
    fi
  elif [ "$kind" = ticket ] && [ -z "$spec_number" ]; then
    na "spec: no parent issue on GitHub and no spec branch found"
  fi

  # 7. The workflow version.
  local main_version spec_version=""
  if [ "$spec_body_status" -eq 0 ]; then
    spec_version="$(cut -f 2 "$tmp/spec")"
  fi
  if ! main_version="$(version_on origin/main)" || [ -z "$main_version" ]; then
    na "workflow version: no .claude/workflow/VERSION or VERSION on origin/main"
  elif [ -n "$spec_number" ] && [ -z "$spec_version" ]; then
    if [ "$spec_body_status" -eq 0 ]; then
      na "workflow version: $main_version on origin/main; spec #$spec_number has no line \"Workflow version\""
    else
      na "workflow version: $main_version on origin/main; the version of spec #$spec_number is not available"
    fi
  elif [ -n "$spec_version" ] && [ "$spec_version" != "$main_version" ]; then
    fact "workflow version: $main_version on origin/main, spec #$spec_number records $spec_version (different)"
  elif [ -n "$spec_version" ]; then
    fact "workflow version: $main_version on origin/main, the same as spec #$spec_number"
  else
    fact "workflow version: $main_version on origin/main"
  fi

  echo "Facts of this session (session-facts.sh). The section \"Resume\" of the skill develop maps them to actions:"
  printf '%s\n' "${lines[@]}"
  return 0
}

# Prints "#<n> <state>" for the TSV line of a PR, or "none".
pr_text() {
  local pr_number state merged base
  if [ ! -s "$1" ]; then
    echo "none"
    return 0
  fi
  IFS=$'\t' read -r pr_number state merged base < "$1"
  if [ -n "$merged" ]; then
    state=merged
  fi
  echo "#$pr_number $state, base $base"
}

main "$@"
exit 0
