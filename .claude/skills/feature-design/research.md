# Step 3: Research existing solutions

Look for a solution in this order. Stop a branch of the search when you find a solution that
answers the question. Find the facts yourself; do not ask the developer for them. For a broad
search, send a sub-agent with a fresh context and a precise question.

## Order

1. **This repository, all branches.** The existing code is the first base.
   - `git branch -a`, then `git log --oneline origin/<branch>` and
     `git diff --stat main...origin/<branch>` for each branch that is not merged.
   - MCP tools: `plugin/mcp/beancount_mcp/server.py`. Commands: `plugin/commands/`.
   - The report UI prototype: `plugin/report-ui-prototype/` on `claude/wonderful-feynman-036dsc`,
     with the catalog page `#kitchen-sink`.
   - Research documents: `docs/research/` on all branches.
   - ADRs: `docs/adr/`.
2. **The pattern catalog** [`docs/design/patterns.md`](../../../docs/design/patterns.md): which
   pattern fits, and which code is its base.
3. **The reference catalog** [`docs/design/references.md`](../../../docs/design/references.md):
   what Actual Budget, YNAB, Fava and the Beancount tools do for the same task.
4. **The Beancount ecosystem.** Fava, beanahead, beanhub-import, fava-dashboards and the tools in
   `docs/research/plan-forecast-variance.md`. Check the licence before you reuse code.
5. **Budgeting apps and design systems.** Actual Budget (`actualbudget.org/docs`, source in
   `github.com/actualbudget/docs`), YNAB (`support.ynab.com`), EUI (`eui.elastic.co/docs`).
   If a host is blocked, tell the developer the host name. Do not write facts from memory as
   research results.

## Output

Write `research.md` into the run folder with [`templates/research.md`](templates/research.md). For
each question:

- What exists, with the exact file, branch, tool or URL.
- The decision: **reuse**, **adapt** or **build new**, and the reason.

Add each new external finding to `docs/design/references.md` with its source URL and the date.
