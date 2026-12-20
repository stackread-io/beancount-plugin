# Step 3: Research existing solutions

Look for a solution in this order. Stop a branch of the search when you find a solution that
answers the question. Find the facts yourself; do not ask the developer for them. For a broad
search, send a sub-agent with a fresh context and a precise question.

The paths are keys of [`.claude/workflow/config.md`](../../workflow/config.md): the UI source,
the research folder, the ADR folder, the pattern catalog and the reference catalog. Skip a source
whose key is "none".

## Order

1. **This repository, all branches.** The existing code is the first base.
   - `git branch -a`, then `git log --oneline origin/<branch>` and
     `git diff --stat main...origin/<branch>` for each branch that is not merged.
   - The code of the product: the commands, the tools, the UI source of the config and its README.
   - Research documents: the research folder of the config.
   - ADRs: the ADR folder of the config, or the section "Decisions" of the closed specs.
2. **The pattern catalog** of the config: which pattern fits, and which code is its base.
3. **The reference catalog** of the config: results of earlier runs. Use an entry if it answers
   the question of this request. The catalog is not a list of the sources to use.
4. **The EUI documentation** (`eui.elastic.co/docs`), for K2 and K3. Read the page of each
   component that the design can use, with its guidelines (CR-15). The component sections of the
   design standard give the page of each component (IM-1).
5. **External sources that you select for this request.** Select the products and documents
   that solve the same task for a similar end user. Use primary sources: the official
   documentation, the source code, the release notes. Look at 2 or more independent products when
   the question is about a design decision. Examples of sources that earlier runs used:
   - Beancount tools: Fava, beanahead, beanhub-import, fava-dashboards.
   - Budgeting apps: Actual Budget (`github.com/actualbudget/docs`), YNAB (`support.ynab.com`).
   - Design systems: EUI (`eui.elastic.co/docs`), the base of the design and language standards.

   Check the licence before you reuse code. If a host is blocked, tell the developer the host
   name. Do not write facts from memory as research results.

## Output

Write `research.md` into the run folder with [`templates/research.md`](templates/research.md). For
each question:

- What exists, with the exact file, branch, tool or URL.
- The decision: **reuse**, **adapt** or **build new**, and the reason.

For K2 and K3, list each EUI page that you read (CR-15). Give for each page:

- the component and the path,
- the props and the "Do" and "Don't" items that the design uses.

Add each new external finding to the reference catalog of the config with its source URL and the
date.
