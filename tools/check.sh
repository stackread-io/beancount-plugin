#!/usr/bin/env bash
# Run all automatic checks of this repository.
#
# The CI (.github/workflows/tests.yml) and the AFK sessions of the workflow develop
# (.claude/skills/develop/afk.md) run this command. A change passes when this command exits 0.
#
# Usage:
#   tools/check.sh                      tests, UI standards checker, builds of the report UI and
#                                       of plugin/ui, build of the docs site
#   tools/check.sh --look URL [--look URL]
#                                       also render each page and look for defects (tools/ui_look.mjs)
#
# Steps:
#   1. Tests: uv run --project plugin --group test pytest tests -q
#      Generated types of the browser client: tools/gen_ui_types.py --check. It fails when
#      plugin/ui/src/api/types.gen.ts is older than the schemas of the tools of HTTP_TOOLS.
#   2. Text rules of the design and language standards: tools/check_ui_standard.py --all
#      (also plugin/ui/src)
#   3. Build of the report UI, if plugin/report-ui-prototype/package.json exists on this branch.
#      Component package plugin/ui: npm ci (if node_modules is missing), type check and build
#      (npm run build), unit tests (npm test, Vitest).
#   4. Docs site: mkdocs build --strict into site/ (git ignores it), tests/test_docs_site.py and
#      tests/test_issue_forms.py (both need the group docs).
#      A broken link or anchor in docs/ fails this step.
#   5. Render and look for each --look URL. The page must already run (npm run dev).
#
# Exit code 0: all steps passed or were skipped with a reason. 1: a step failed. 2: usage error.

set -uo pipefail
cd "$(dirname "$0")/.." || exit 2

looks=()
while [ $# -gt 0 ]; do
  case "$1" in
    --look)
      [ $# -ge 2 ] || { echo "--look needs a URL." >&2; exit 2; }
      looks+=("$2"); shift 2 ;;
    -h|--help)
      sed -n '2,27p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *)
      echo "Unknown argument: $1. See tools/check.sh --help." >&2; exit 2 ;;
  esac
done

failed=()
step() { printf '\n== %s\n' "$1"; }
run() {  # run <name> <command...>
  local name="$1"; shift
  if "$@"; then echo "-- $name: pass"; else echo "-- $name: FAIL"; failed+=("$name"); fi
}

step "1/5 Tests"
run "tests" uv run --project plugin --group test pytest tests -q
run "gen_ui_types" uv run --project plugin python tools/gen_ui_types.py --check

step "2/5 Text rules of the design and language standards"
run "check_ui_standard" uv run --project plugin python tools/check_ui_standard.py --all

step "3/5 Builds of the report UI and of plugin/ui"
ui=plugin/report-ui-prototype
if [ -f "$ui/package.json" ]; then
  build_ui() { (cd "$ui" && { [ -d node_modules ] || npm ci; } && npm run build); }
  run "build" build_ui
else
  echo "-- build: skipped, $ui/package.json is not on this branch"
fi
components=plugin/ui
if [ -f "$components/package.json" ]; then
  # npm run build runs the type check (tsc --noEmit) before vite build.
  build_components() { (cd "$components" && { [ -d node_modules ] || npm ci; } && npm run build); }
  test_components() { (cd "$components" && npm test); }
  run "plugin/ui build" build_components
  run "plugin/ui tests" test_components
else
  echo "-- plugin/ui: skipped, $components/package.json is not on this branch"
fi

step "4/5 Docs site"
docs_site() {
  NO_MKDOCS_2_WARNING=1 uv run --project plugin --group docs mkdocs build --strict --site-dir site &&
    uv run --project plugin --group docs --group test pytest tests/test_docs_site.py tests/test_issue_forms.py -q
}
run "docs site" docs_site

step "5/5 Render and look"
if [ ${#looks[@]} -eq 0 ]; then
  echo "-- look: skipped, no --look URL"
else
  out="${TMPDIR:-/tmp}/check-look"
  mkdir -p "$out"
  i=0
  for url in "${looks[@]}"; do
    i=$((i + 1))
    run "look $url" node tools/ui_look.mjs "$url" "$out/look-$i.png"
    echo "   Screenshot: $out/look-$i.png. Open it and name at least one defect."
  done
fi

printf '\n'
if [ ${#failed[@]} -eq 0 ]; then
  echo "All checks passed."
  exit 0
fi
echo "Failed: ${failed[*]}"
exit 1
