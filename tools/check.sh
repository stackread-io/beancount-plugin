#!/usr/bin/env bash
# Run all automatic checks of this repository.
#
# The CI (.github/workflows/tests.yml) and the AFK sessions of the workflow develop
# (.claude/skills/develop/afk.md, key "Check command" of .claude/workflow/config.md) run this
# command. A change passes when this command exits 0.
#
# Usage:
#   tools/check.sh                run the parts python and ui at the same time. Each part writes
#                                 its own log. The logs come in a fixed order (python, then ui)
#                                 after both parts end.
#   tools/check.sh --part python  run only the part python
#   tools/check.sh --part ui      run only the part ui
#   tools/check.sh --serial       run the parts and the steps one after the other, with direct
#                                 output (for debugging)
#   tools/check.sh --page         also check that the shipped page is the build of its sources
#                                 (part ui). The CI uses it only for a pull request from
#                                 release/*.
#   tools/check.sh --look URL [--look URL]
#                                 after the parts, also render each page and look for defects
#                                 (tools/ui_look.mjs)
#   The flags combine, for example tools/check.sh --part ui --page.
#
# Part python:
#   1. Tests: pytest with pytest-xdist on more processes (-n auto --dist worksteal). It prints
#      the 10 slowest tests. It leaves out tests/test_docs_site.py, tests/test_issue_forms.py and
#      tests/test_workflows.py: step 2 runs them. The tests also run
#      tools/check_ui_standard.py --all (tests/test_check_ui_standard.py) and
#      tools/gen_ui_types.py --check (tests/test_gen_ui_types.py).
#   2. Docs site: mkdocs build --strict into site/ (git ignores it), tests/test_docs_site.py,
#      tests/test_issue_forms.py and tests/test_workflows.py (all need the group docs). A broken
#      link or anchor in docs/ fails this step.
#   3. Workflow copy: node .claude/workflow/scripts/check.mjs. It fails when a file of the
#      package agent-dev-workflow in .claude/skills/ or .claude/workflow/scripts/ is missing or
#      differs from .claude/workflow/checksums. The repair is
#      bash .claude/workflow/scripts/update.sh v<version of .claude/workflow/VERSION>.
# Part ui:
#   4. Install of plugin/ui: npm ci, but only when node_modules is missing or does not match
#      package-lock.json. After each npm ci, the step writes the SHA-256 of package-lock.json into
#      plugin/ui/node_modules/.check-lock-sha256. When the hash is missing or different, the step
#      runs npm ci and prints why. When the install fails, steps 5 and 6 are skipped.
#      When both parts run at the same time, this step runs before the parts start. Its output
#      comes before the logs of the parts. The reason: npm ci deletes node_modules, and
#      tests/test_ui_look.py of the part python reads it.
#   5. Build of plugin/ui: type check and build (npm run build).
#   6. Tests of plugin/ui: npm test (Vitest). It prints the 10 slowest tests
#      (tools/vitest_slowest.mjs).
#   Steps 5 and 6 run at the same time, each with its own log. The logs come in a fixed order
#   (build, then tests) after both steps end. With --serial, they run one after the other.
#   7. Shipped page, only with --page:
#      a. node plugin/ui/scripts/page-hash.mjs --check. It fails when
#         plugin/mcp/beancount_mcp/webui/sources.sha256 does not match the sources in plugin/ui/.
#      b. node tools/check_page_build.mjs, only after a pass of a and of step 4. It builds the
#         page from the sources into a temporary folder (vite build --mode page, with the
#         node_modules of step 4) and compares each file with webui/, without sources.sha256.
#         It fails with the list of the files that differ. It writes nothing into webui/.
#      The repair of both is `npm --prefix plugin/ui ci`, then
#      `npm --prefix plugin/ui run build:page`. Only the release builds
#      and commits plugin/mcp/beancount_mcp/webui/ (dev/README.md, section "Make a release"). So
#      the CI uses --page only for a pull request from release/*.
# After the parts:
#   8. Render and look for each --look URL. The page must already run (npm run dev). Playwright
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
    --durations=10 --ignore=tests/test_docs_site.py --ignore=tests/test_issue_forms.py --ignore=tests/test_workflows.py
}
docs_site() {
  NO_MKDOCS_2_WARNING=1 uv run --project plugin --group docs mkdocs build --strict --site-dir site &&
    uv run --project plugin --group docs --group test pytest tests/test_docs_site.py tests/test_issue_forms.py tests/test_workflows.py -q
}
part_python() {
  results=python
  step "python 1/3 Tests"
  run "pytest" run_pytest
  step "python 2/3 Docs site"
  run "docs site" docs_site
  step "python 3/3 Workflow copy"
  run "workflow copy" node .claude/workflow/scripts/check.mjs
  : > "$tmp/done-python"
}

components=plugin/ui
# After each npm ci, install_components writes the SHA-256 of package-lock.json into this file.
# A different or missing hash means that node_modules is older than package-lock.json. File times
# do not tell this: a git checkout changes them.
lock_hash_file="$components/node_modules/.check-lock-sha256"
lock_hash() {
  node -e 'process.stdout.write(require("crypto").createHash("sha256")
    .update(require("fs").readFileSync(process.argv[1])).digest("hex"))' "$components/package-lock.json"
}
install_components() {
  local current reason=""
  current="$(lock_hash)" || return 1
  if [ ! -d "$components/node_modules" ]; then
    reason="node_modules is missing"
  elif [ ! -f "$lock_hash_file" ]; then
    reason="node_modules has no hash of package-lock.json"
  elif [ "$(cat "$lock_hash_file")" != "$current" ]; then
    reason="package-lock.json changed since the last npm ci"
  fi
  if [ -z "$reason" ]; then
    echo "node_modules matches package-lock.json: no npm ci."
    return 0
  fi
  echo "npm ci: $reason."
  (cd "$components" && npm ci) && printf '%s\n' "$current" > "$lock_hash_file"
}
# npm run build runs the type check (tsc --noEmit) before vite build.
build_components() { (cd "$components" && npm run build); }
test_components() {
  (cd "$components" && npm test -- --reporter=default --reporter=json --outputFile="$tmp/vitest.json")
}
ui_build() {
  step "ui 2/4 Build of plugin/ui"
  run "plugin/ui build" build_components
}
ui_tests() {
  step "ui 3/4 Tests of plugin/ui"
  run "plugin/ui tests" test_components
  node tools/vitest_slowest.mjs "$tmp/vitest.json" 10
}
# ui_install sets ui_ready to 1 when the build and the tests of plugin/ui can run.
ui_ready=0
ui_install() {
  results=ui
  local missing="$components/package.json is not on this branch"
  step "ui 1/4 Install of plugin/ui"
  if [ ! -f "$components/package.json" ]; then
    skip "plugin/ui install" "$missing"
    skip "plugin/ui build" "$missing"
    skip "plugin/ui tests" "$missing"
  else
    run "plugin/ui install" install_components
    if [ "$(tail -n 1 "$tmp/results-ui" | cut -f 1)" = "FAIL" ]; then
      skip "plugin/ui build" "the install failed"
      skip "plugin/ui tests" "the install failed"
    else
      ui_ready=1
    fi
  fi
}
# Step 7: the hash of the sources, then the comparison with a fresh build of the page.
shipped_page() {
  node plugin/ui/scripts/page-hash.mjs --check || return 1
  if [ "$ui_ready" -ne 1 ]; then
    echo "The fresh build of the page needs the install of plugin/ui (step 4). It did not pass."
    return 1
  fi
  node tools/check_page_build.mjs
}
part_ui() {
  results=ui
  # In the parallel mode of the parts, the main shell ran the install before the parts started.
  if [ "$parallel" -eq 0 ]; then ui_install; fi
  if [ "$ui_ready" -eq 1 ]; then
    if [ "$serial" -eq 1 ]; then
      ui_build
      ui_tests
    else
      # The build writes plugin/ui/dist/. Vitest does not read it, so both run at the same time.
      # Each writes its own log and results. They follow in a fixed order (build, then tests).
      echo "The build and the tests of plugin/ui run at the same time."
      echo "Their logs follow when both end."
      # Ctrl-C stops the whole process group. In the parallel mode of the parts, the trap of the
      # main shell does this.
      if [ "$parallel" -eq 0 ]; then
        trap 'trap - INT; trap "" TERM; kill 0 2>/dev/null; exit 130' INT TERM
      fi
      { results=ui-build; ui_build; } > "$tmp/ui-build.log" 2>&1 &
      local pid_build=$!
      { results=ui-tests; ui_tests; } > "$tmp/ui-tests.log" 2>&1 &
      local pid_tests=$!
      wait "$pid_build" || true
      wait "$pid_tests" || true
      if [ "$parallel" -eq 0 ]; then trap - INT TERM; fi
      cat "$tmp/ui-build.log" "$tmp/ui-tests.log"
      for name in build tests; do
        if [ -f "$tmp/results-ui-$name" ]; then
          cat "$tmp/results-ui-$name" >> "$tmp/results-ui"
        else
          printf '%s\t%s\t%s\n' "FAIL" "-" "plugin/ui $name ended early" >> "$tmp/results-ui"
        fi
      done
    fi
  fi
  step "ui 4/4 Shipped page"
  if [ "$page" -eq 1 ]; then
    run "shipped page" shipped_page
  else
    skip "shipped page" "no --page"
  fi
  : > "$tmp/done-ui"
}

if [ "$parallel" -eq 1 ]; then
  # npm ci deletes plugin/ui/node_modules first. Tests of the part python read it
  # (tests/test_ui_look.py). So the install ends before the parts start.
  ui_install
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
