#!/usr/bin/env bash
# Run all automatic checks of this repository.
#
# The CI (.github/workflows/tests.yml) and the AFK sessions of the workflow develop
# (.claude/skills/develop/afk.md) run this command. A change passes when this command exits 0.
#
# Usage:
#   tools/check.sh                run the parts python and ui at the same time. Each part writes
#                                 its own log. The logs come in a fixed order (python, then ui)
#                                 after both parts end.
#   tools/check.sh --part python  run only the part python
#   tools/check.sh --part ui      run only the part ui
#   tools/check.sh --serial       run the parts one after the other, with direct output
#                                 (for debugging)
#   tools/check.sh --page         also check that the shipped page is not older than its sources
#                                 (part ui)
#   tools/check.sh --look URL [--look URL]
#                                 after the parts, also render each page and look for defects
#                                 (tools/ui_look.mjs)
#   The flags combine, for example tools/check.sh --part ui --page.
#
# Part python:
#   1. Tests: pytest with pytest-xdist on more processes (-n auto --dist worksteal). It prints
#      the 10 slowest tests. It leaves out tests/test_docs_site.py and tests/test_issue_forms.py:
#      step 2 runs them. The tests also run tools/check_ui_standard.py --all
#      (tests/test_check_ui_standard.py) and tools/gen_ui_types.py --check
#      (tests/test_gen_ui_types.py).
#   2. Docs site: mkdocs build --strict into site/ (git ignores it), tests/test_docs_site.py and
#      tests/test_issue_forms.py (both need the group docs). A broken link or anchor in docs/
#      fails this step.
# Part ui:
#   3. Build of plugin/ui: npm ci (if node_modules is missing), type check and build
#      (npm run build).
#   4. Tests of plugin/ui: npm test (Vitest). It prints the 10 slowest tests
#      (tools/vitest_slowest.mjs).
#   5. Shipped page, only with --page: node plugin/ui/scripts/page-hash.mjs --check. It fails when
#      plugin/mcp/beancount_mcp/webui/sources.sha256 does not match the sources in plugin/ui/. The
#      repair is `npm run build:page` in plugin/ui/. The CI uses --page for a pull request to main.
#      A ticket session does not use it: the coordinator builds the page (coordinate.md, step 12).
# After the parts:
#   6. Render and look for each --look URL. The page must already run (npm run dev). Playwright
#      and its Chromium must be installed (dev/README.md, section "Tests").
#
# The summary at the end gives the seconds of each step. No time fails a run.
#
# Exit code 0: all steps passed or were skipped with a reason. 1: a step failed. 2: usage error.

set -uo pipefail
cd "$(dirname "$0")/.." || exit 2

usage() {
  awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"
}

looks=()
page=0
part=""
serial=0
while [ $# -gt 0 ]; do
  case "$1" in
    --look)
      [ $# -ge 2 ] || { echo "--look needs a URL." >&2; exit 2; }
      looks+=("$2"); shift 2 ;;
    --page)
      page=1; shift ;;
    --part)
      [ $# -ge 2 ] || { echo "--part needs python or ui." >&2; exit 2; }
      case "$2" in
        python|ui) part="$2" ;;
        *) echo "Unknown part: $2. Use python or ui." >&2; exit 2 ;;
      esac
      shift 2 ;;
    --serial)
      serial=1; shift ;;
    -h|--help)
      usage; exit 0 ;;
    *)
      echo "Unknown argument: $1. See tools/check.sh --help." >&2; exit 2 ;;
  esac
done

tmp="$(mktemp -d "${TMPDIR:-/tmp}/check.XXXXXX")" || exit 2
trap 'rm -rf "$tmp"' EXIT

parallel=0
if [ -z "$part" ] && [ "$serial" -eq 0 ]; then parallel=1; fi

# Processes of pytest. In the parallel mode, pytest and Vitest share the CPUs. On 4 CPU, -n auto
# and -n 2 took the same time in the parallel mode (165 s and 158 s against 160 s and 159 s, PR of
# ticket #332). Vitest holds the time. -n auto also uses more CPUs where a computer has them.
workers=auto

# Each part writes the result of each step to its own file: status, seconds, name. At its end, a
# part writes the file done-<part>. A part without it ended early, and the summary names it.
step() { printf '\n== %s\n' "$1"; }
run() {  # run <name> <command...>
  local name="$1"; shift
  local start=$SECONDS status
  if "$@"; then status=pass; else status=FAIL; fi
  local seconds=$((SECONDS - start))
  echo "-- $name: $status ($seconds s)"
  printf '%s\t%s\t%s\n' "$status" "$seconds" "$name" >> "$tmp/results-$results"
}
skip() {  # skip <name> <reason>
  echo "-- $1: skipped, $2"
  printf '%s\t%s\t%s\n' "skip" "-" "$1" >> "$tmp/results-$results"
}

run_pytest() {
  uv run --project plugin --group test pytest tests -q -n "$workers" --dist worksteal \
    --durations=10 --ignore=tests/test_docs_site.py --ignore=tests/test_issue_forms.py
}
docs_site() {
  NO_MKDOCS_2_WARNING=1 uv run --project plugin --group docs mkdocs build --strict --site-dir site &&
    uv run --project plugin --group docs --group test pytest tests/test_docs_site.py tests/test_issue_forms.py -q
}
part_python() {
  results=python
  step "python 1/2 Tests"
  run "pytest" run_pytest
  step "python 2/2 Docs site"
  run "docs site" docs_site
  : > "$tmp/done-python"
}

components=plugin/ui
# npm run build runs the type check (tsc --noEmit) before vite build.
build_components() { (cd "$components" && { [ -d node_modules ] || npm ci; } && npm run build); }
test_components() {
  (cd "$components" && npm test -- --reporter=default --reporter=json --outputFile="$tmp/vitest.json")
}
part_ui() {
  results=ui
  local missing="$components/package.json is not on this branch"
  step "ui 1/3 Build of plugin/ui"
  if [ -f "$components/package.json" ]; then
    run "plugin/ui build" build_components
  else
    skip "plugin/ui build" "$missing"
  fi
  step "ui 2/3 Tests of plugin/ui"
  if [ -f "$components/package.json" ]; then
    run "plugin/ui tests" test_components
    node tools/vitest_slowest.mjs "$tmp/vitest.json" 10
  else
    skip "plugin/ui tests" "$missing"
  fi
  step "ui 3/3 Shipped page"
  if [ "$page" -eq 1 ]; then
    run "shipped page" node plugin/ui/scripts/page-hash.mjs --check
  else
    skip "shipped page" "no --page"
  fi
  : > "$tmp/done-ui"
}

if [ "$parallel" -eq 1 ]; then
  echo "The parts python and ui run at the same time (pytest -n $workers)."
  echo "Their logs follow when both parts end."
  part_python > "$tmp/python.log" 2>&1 &
  pid_python=$!
  part_ui > "$tmp/ui.log" 2>&1 &
  pid_ui=$!
  # Ctrl-C stops the whole process group: the parts, pytest and its workers, npm and Vitest.
  trap 'trap - INT; trap "" TERM; kill 0 2>/dev/null; exit 130' INT TERM
  wait "$pid_python" || true
  wait "$pid_ui" || true
  trap - INT TERM
  printf '\n######## Log of the part python\n'
  cat "$tmp/python.log"
  printf '\n######## Log of the part ui\n'
  cat "$tmp/ui.log"
else
  if [ "$part" != "ui" ]; then part_python; fi
  if [ "$part" != "python" ]; then part_ui; fi
fi

results=look
step "Render and look"
if [ ${#looks[@]} -eq 0 ]; then
  skip "look" "no --look URL"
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

printf '\n== Summary: seconds of each step\n'
failed=()
for name in python ui look; do
  [ -f "$tmp/results-$name" ] || continue
  while IFS="$(printf '\t')" read -r status seconds step_name; do
    printf '%6s  %-4s  %s\n' "$seconds" "$status" "$step_name"
    if [ "$status" = "FAIL" ]; then failed+=("$step_name"); fi
  done < "$tmp/results-$name"
done
for name in python ui; do
  if [ "$part" = "$name" ] || [ -z "$part" ]; then
    if [ ! -f "$tmp/done-$name" ]; then
      printf '%6s  %-4s  %s\n' "-" "FAIL" "part $name ended early"
      failed+=("part $name")
    fi
  fi
done
echo "Total: $SECONDS s"

printf '\n'
if [ ${#failed[@]} -eq 0 ]; then
  echo "All checks passed."
  exit 0
fi
echo "Failed: ${failed[*]}"
exit 1
