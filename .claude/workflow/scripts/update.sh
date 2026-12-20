#!/usr/bin/env bash
# Copies the package agent-dev-workflow at a tag into a repository that uses it (R2-Q1, R3-Q5 of
# spec #1). The update is a fast-lane change of that repository.
#
# It writes into the target repository:
#   .claude/skills/<skill>/...          the skills of the package
#   .claude/workflow/scripts/<script>   session-facts.sh, update.sh, check.mjs, frontier.mjs
#   .claude/workflow/VERSION            the version of the package (X.Y.Z)
#   .claude/workflow/checksums          the SHA-256 checksum of each copied file, for check.mjs
#   .claude/settings.json               the SessionStart hook for session-facts.sh, if missing
#   .github/workflows/release.yml       the tag workflow of the skill release, if missing. The
#                                       repository adapts it. It is not in checksums, and
#                                       update.sh never overwrites it (finding #32).
#
# It never writes .claude/workflow/config.md. It removes a file of the old copy that the new
# version does not have, unless the file was changed. It prints each copied file that was changed
# in the repository, and the changelog entries between the old and the new version.
#
# When the update.sh of the tag differs from this script, this script runs the update.sh of the
# tag, so that the rules of the new version apply.
#
# Usage: update.sh [--from <git URL or folder>] [--target <dir>] [--force] vX.Y.Z
#   --from    the package repository. Default: https://github.com/stackread/agent-dev-workflow.git
#   --target  the repository that uses the package. Default: the git repository of the working
#             directory.
#   --force   copy also when .claude/skills or .claude/workflow has uncommitted changes.
# It exits 1 on an error and changes no file before the clone of the tag succeeds. It stops
# without a change when the target has uncommitted changes in .claude/skills or
# .claude/workflow (other than config.md), because the copy overwrites them.
# It needs git, node (for the hook) and sha256sum or shasum.

set -u

DEFAULT_FROM=https://github.com/stackread/agent-dev-workflow.git
SCRIPTS="session-facts.sh update.sh check.mjs frontier.mjs"
HOOK_COMMAND='bash "$CLAUDE_PROJECT_DIR"/.claude/workflow/scripts/session-facts.sh'

from="$DEFAULT_FROM"
force=0
target=""
tag=""
tmp=""

die() {
  echo "update.sh: $1" >&2
  exit 1
}

cleanup() {
  if [ -n "$tmp" ] && [ -d "$tmp" ]; then
    rm -rf "$tmp"
  fi
  # A copy of update.sh from a tag that ran this script (see "run the update.sh of the tag").
  if [ -n "${UPDATE_SH_REEXEC:-}" ] && [ -f "$UPDATE_SH_REEXEC" ]; then
    rm -f "$UPDATE_SH_REEXEC"
  fi
}

# Prints the SHA-256 lines "<sha256>  <path>" for the paths, from the working directory.
sha256_lines() {
  if command -v sha256sum > /dev/null 2>&1; then
    sha256sum -- "$@"
  else
    shasum -a 256 -- "$@"
  fi
}

# Prints the SHA-256 checksum of one file.
sha256_of() {
  local line
  line="$(sha256_lines "$1")" || return 1
  echo "${line%% *}"
}

args=("$@")
while [ "$#" -gt 0 ]; do
  case "$1" in
    --from)
      [ "$#" -ge 2 ] || die "--from needs a git URL or a folder"
      from="$2"
      shift 2
      ;;
    --target)
      [ "$#" -ge 2 ] || die "--target needs a folder"
      target="$2"
      shift 2
      ;;
    --force)
      force=1
      shift
      ;;
    v[0-9]*)
      tag="$1"
      shift
      ;;
    *) die "unknown argument \"$1\". Usage: update.sh [--from <git URL or folder>] [--target <dir>] [--force] vX.Y.Z" ;;
  esac
done

if ! printf '%s' "$tag" | grep -Eq '^v[0-9]+\.[0-9]+\.[0-9]+$'; then
  die "give the tag as vX.Y.Z, for example v1.0.0"
fi
version="${tag#v}"

if [ -z "$target" ]; then
  target="$(git rev-parse --show-toplevel 2> /dev/null)" || die "the working directory is not in a git repository. Use --target <dir>."
fi
[ -d "$target" ] || die "the target \"$target\" is not a folder"
target="$(cd "$target" && pwd)"

# Uncommitted changes in the folders of the copy: the copy would overwrite them.
if [ "$force" -eq 0 ] && git -C "$target" rev-parse --git-dir > /dev/null 2>&1; then
  dirty="$(git -C "$target" status --porcelain --untracked-files=all -- .claude/skills .claude/workflow ':(exclude).claude/workflow/config.md' 2> /dev/null)"
  if [ -n "$dirty" ]; then
    echo "$dirty" | sed 's/^/   /' >&2
    die "the target has uncommitted changes in .claude/skills or .claude/workflow. Commit or discard them, or run with --force."
  fi
fi

# A local folder as the source: clone it with file://, so that --depth applies.
source="$from"
if [ -d "$from" ]; then
  source="file://$(cd "$from" && pwd)"
fi

tmp="$(mktemp -d)" || die "no temporary folder"
trap cleanup EXIT
pkg="$tmp/package"

if ! git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$tag" "$source" "$pkg" 2> "$tmp/clone.log"; then
  sed 's/^/   /' "$tmp/clone.log" >&2
  die "cannot clone the tag $tag of $from"
fi

# Run the update.sh of the tag when it differs from this script.
if [ -z "${UPDATE_SH_REEXEC:-}" ] && [ -f "$pkg/scripts/update.sh" ] \
  && ! cmp -s "$pkg/scripts/update.sh" "${BASH_SOURCE[0]}"; then
  copy="$(mktemp)" || die "no temporary file"
  cp "$pkg/scripts/update.sh" "$copy"
  rm -rf "$tmp"
  tmp=""
  echo "update.sh: the update.sh of $tag differs from this script. It runs now."
  UPDATE_SH_REEXEC="$copy" exec bash "$copy" "${args[@]}"
fi

[ -f "$pkg/VERSION" ] || die "the tag $tag has no file VERSION"
tag_version="$(head -n 1 "$pkg/VERSION" | tr -d '[:space:]')"
[ "$tag_version" = "$version" ] || die "VERSION of the tag $tag is \"$tag_version\", not \"$version\""
[ -d "$pkg/.claude/skills" ] || die "the tag $tag has no folder .claude/skills"

workflow="$target/.claude/workflow"
old_version=""
if [ -f "$workflow/VERSION" ]; then
  old_version="$(head -n 1 "$workflow/VERSION" | tr -d '[:space:]')"
fi

# The list of the new copy: "<source path in the package>\t<path in the target>".
(
  cd "$pkg" || exit 1
  find .claude/skills -type f | sed 's|^\./||' | LC_ALL=C sort | while IFS= read -r path; do
    printf '%s\t%s\n' "$path" "$path"
  done
  for script in $SCRIPTS; do
    if [ -f "scripts/$script" ]; then
      printf '%s\t%s\n' "scripts/$script" ".claude/workflow/scripts/$script"
    fi
  done
) > "$tmp/copy.tsv" || die "cannot list the files of the tag"
cut -f 2 "$tmp/copy.tsv" > "$tmp/new-paths"
echo ".claude/workflow/VERSION" >> "$tmp/new-paths"

# Files of the old copy that the repository changed.
changed=()
removed=()
kept=()
: > "$tmp/old-paths"
if [ -f "$workflow/checksums" ]; then
  while read -r hash path; do
    case "$hash" in
      '' | '#'*) continue ;;
    esac
    path="${path#\*}"
    echo "$path" >> "$tmp/old-paths"
    file="$target/$path"
    [ -f "$file" ] || continue
    current="$(sha256_of "$file")"
    if grep -Fxq -- "$path" "$tmp/new-paths"; then
      if [ "$current" != "$hash" ] && [ "$path" != ".claude/workflow/VERSION" ]; then
        changed+=("$path")
      fi
    elif [ "$current" = "$hash" ]; then
      rm -f "$file"
      rmdir -p "$(dirname "$file")" 2> /dev/null
      removed+=("$path")
    else
      kept+=("$path")
    fi
  done < "$workflow/checksums"
fi

# Files of the repository that are not in the old copy and that the new copy overwrites.
foreign=()
while IFS=$'\t' read -r src dst; do
  if [ -f "$target/$dst" ] && ! grep -Fxq -- "$dst" "$tmp/old-paths" \
    && ! cmp -s "$pkg/$src" "$target/$dst"; then
    foreign+=("$dst")
  fi
done < "$tmp/copy.tsv"

# Copy the files.
while IFS=$'\t' read -r src dst; do
  mkdir -p "$(dirname "$target/$dst")" || die "cannot create the folder of $dst"
  cp "$pkg/$src" "$target/$dst" || die "cannot copy $dst"
  case "$dst" in
    *.sh) chmod +x "$target/$dst" ;;
  esac
done < "$tmp/copy.tsv"

mkdir -p "$workflow" || die "cannot create .claude/workflow"
echo "$version" > "$workflow/VERSION"
(
  cd "$target" || exit 1
  echo "# Written by update.sh $tag. check.mjs compares each file with its checksum."
  LC_ALL=C sort "$tmp/new-paths" | while IFS= read -r path; do
    sha256_lines "$path"
  done
) > "$tmp/checksums" || die "cannot compute the checksums"
cp "$tmp/checksums" "$workflow/checksums" || die "cannot write .claude/workflow/checksums"

# The tag workflow: copy it only when the repository has no file at that path.
release_workflow=".github/workflows/release.yml"
if [ -e "$target/$release_workflow" ]; then
  release_result="present"
elif [ -f "$pkg/$release_workflow" ]; then
  mkdir -p "$(dirname "$target/$release_workflow")" || die "cannot create the folder of $release_workflow"
  cp "$pkg/$release_workflow" "$target/$release_workflow" || die "cannot copy $release_workflow"
  release_result="copied"
else
  release_result="missing"
fi

# The SessionStart hook in .claude/settings.json.
hook_result="$(node -e '
const fs = require("fs");
const [file, command] = process.argv.slice(1);
let data = {};
if (fs.existsSync(file)) {
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    console.log("invalid");
    process.exit(0);
  }
}
data.hooks = data.hooks || {};
data.hooks.SessionStart = data.hooks.SessionStart || [];
const present = data.hooks.SessionStart.some((entry) =>
  (entry.hooks || []).some((hook) => typeof hook.command === "string" && hook.command.includes("session-facts.sh")));
if (present) {
  console.log("present");
} else {
  data.hooks.SessionStart.push({
    matcher: "resume|compact",
    hooks: [{ type: "command", command, timeout: 5 }],
  });
  fs.mkdirSync(require("path").dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
  console.log("added");
}
' "$target/.claude/settings.json" "$HOOK_COMMAND" 2>&1)" || hook_result="node failed: $hook_result"

# Report.
echo "update.sh: copied agent-dev-workflow $tag into $target (old version: ${old_version:-none})."
echo "- files: $(grep -c '' "$tmp/copy.tsv") copied, ${#removed[@]} removed"
for path in "${changed[@]+"${changed[@]}"}"; do
  echo "- overwritten, the repository had changed it: $path"
done
for path in "${foreign[@]+"${foreign[@]}"}"; do
  echo "- overwritten, a file of the repository that was not in the old copy: $path"
done
for path in "${removed[@]+"${removed[@]}"}"; do
  echo "- removed, not in $tag: $path"
done
for path in "${kept[@]+"${kept[@]}"}"; do
  echo "- kept, not in $tag but changed in the repository: $path. Remove it or move it out of the copy."
done
case "$hook_result" in
  added) echo "- .claude/settings.json: added the SessionStart hook for session-facts.sh" ;;
  present) echo "- .claude/settings.json: the SessionStart hook for session-facts.sh is present" ;;
  *) echo "- .claude/settings.json: not changed ($hook_result). Add the hook of README.md by hand." ;;
esac
case "$release_result" in
  copied) echo "- $release_workflow: copied. Adapt it to this repository (release body, changelog)." ;;
  present) echo "- $release_workflow: present and kept" ;;
  *) echo "- $release_workflow: not in $tag, not copied" ;;
esac
if [ ! -f "$workflow/config.md" ]; then
  echo "- .claude/workflow/config.md is missing. Write it with the sections of the package config:"
  echo "  $from, tag $tag, file .claude/workflow/config.md."
fi
echo "- Add \"node .claude/workflow/scripts/check.mjs\" to the check command of this repository."

echo
if [ -n "$old_version" ]; then
  echo "Changelog entries after $old_version up to $version:"
else
  echo "Changelog entry of $version:"
fi
if [ -f "$pkg/CHANGELOG.md" ]; then
  awk -v old="$old_version" -v new="$version" '
    function cmp(a, b,   x, y, i) {
      split(a, x, ".")
      split(b, y, ".")
      for (i = 1; i <= 3; i++) {
        if (x[i] + 0 < y[i] + 0) return -1
        if (x[i] + 0 > y[i] + 0) return 1
      }
      return 0
    }
    /^## / {
      v = $2
      gsub(/[\[\]]/, "", v)
      if (v ~ /^[0-9]+\.[0-9]+\.[0-9]+$/) {
        if (old == "") p = (cmp(v, new) == 0)
        else p = (cmp(v, old) > 0 && cmp(v, new) <= 0)
      } else {
        p = 0
      }
    }
    p { print }
  ' "$pkg/CHANGELOG.md"
else
  echo "(the tag has no CHANGELOG.md)"
fi
exit 0
