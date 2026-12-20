# Developer docs

This is the entry for developers of the Beancount plugin and for the agents that work for them.
The docs for end users are in [`docs/`](../docs/README.md).

## Development workflow

Each change goes through the workflow `develop`
([`.claude/skills/develop/SKILL.md`](../.claude/skills/develop/SKILL.md)). It follows the AFK
pattern ("away from keyboard"): the developer works with the agent before and after a run, and the
agents build all tickets of a spec alone in between, on one spec branch. The developer reviews the
spec PR; after the approval, the agent merges it into `main`. A small change takes the fast lane:
one ticket, one session, one PR to `main`.

The workflow is the package
[`stackread/agent-dev-workflow`](https://github.com/stackread/agent-dev-workflow). Its README
describes the skills, the phases and the scripts. This repository holds a read-only copy of
version [`.claude/workflow/VERSION`](../.claude/workflow/VERSION) (spec #408, ADR
[0408](adr/0408-switch-to-agent-dev-workflow.md)):

| Path | Content |
| --- | --- |
| `.claude/skills/` | The 8 skills of the package. |
| [`.claude/skills/develop/rules.md`](../.claude/skills/develop/rules.md) | The rules of the workflow: branch names, merges, commits, issues and PRs, findings. |
| [`.claude/workflow/config.md`](../.claude/workflow/config.md) | The facts of this repository for the skills. Only this file of the copy changes in this repository. |
| `.claude/workflow/scripts/` | `update.sh`, `session-facts.sh`, `frontier.mjs`, `check.mjs`. |
| `.claude/workflow/checksums` | The SHA-256 checksum of each copied file. |
| `.claude/settings.json` | The `SessionStart` hook: after a resume or a compaction, `session-facts.sh` prints the facts of the session. |

The rules for a finding are in [`develop`, section "Findings"](../.claude/skills/develop/SKILL.md#findings).
A gap of the workflow itself is a `finding` issue in `stackread/agent-dev-workflow`, not in this
repository.

### Update the workflow

Do not change a copied file by hand. `node .claude/workflow/scripts/check.mjs` (step "Workflow
copy" of `tools/check.sh`) fails on each changed or missing file. An update is a fast-lane change:

1. Clone the package: `git clone https://github.com/stackread/agent-dev-workflow <folder>`.
2. Run `bash .claude/workflow/scripts/update.sh v<version> --from <folder>`.
3. Read the changelog entries that the script prints. Write them into the PR. For a MAJOR version,
   write the migration steps into the PR.
4. Add each new key of the package config to `.claude/workflow/config.md`.
5. Run `tools/check.sh`.

`update.sh` keeps `.github/workflows/release.yml`: this repository adapted its copy.

### Skills and standards

| Item | Use it for |
| --- | --- |
| Skill [`develop`](../.claude/skills/develop/SKILL.md) | Each change, from the request to the merge into `main`. |
| Skill [`grilling`](../.claude/skills/grilling/SKILL.md) | The questions to the developer about the open decisions of a request. |
| Skill [`feature-design`](../.claude/skills/feature-design/SKILL.md) | The design phase of `develop` for a visible change (UI class K1 to K3). |
| Skill [`write-docs`](../.claude/skills/write-docs/SKILL.md) | Each change of documentation, for end users and for developers. |
| Skill [`review`](../.claude/skills/review/SKILL.md) | The automated review of a diff or of a merge commit by sub-agents. |
| Skill [`release`](../.claude/skills/release/SKILL.md) | A version release ([Make a release](#make-a-release)). |
| Skill [`sweep`](../.claude/skills/sweep/SKILL.md) | A report of the sessions, branches and issues that the workflow leaves behind. |
| Skill [`retro`](../.claude/skills/retro/SKILL.md) | The gaps of a finished spec. It files each gap of the workflow in the package repository. |
| [`design-standard.md`](design-standard.md) | Design rules. |
| [`language-standard.md`](language-standard.md) | Rules for all text, with the language for each audience. |
| [`AGENTS.md`](../AGENTS.md) | Working rules for each agent in this repository. [`CLAUDE.md`](../CLAUDE.md) imports it for Claude. |

To call a skill, type its slash command in the chat, for example `/develop`. Write the request
after the command. The steps of each phase are in
[`develop`](../.claude/skills/develop/SKILL.md).

| Situation | Call |
| --- | --- |
| Start a new change (phase A) | `/develop <request>`, for example `/develop Demobuch als Testdaten` |
| Get questions about a plan | `/grilling <plan>` |
| Start the design phase directly when you know the class (K1 to K3) | `/feature-design <request>` |
| Build a released ticket (phase B) | `/develop setze Ticket <n> um`, for example `/develop setze Ticket 12 um` |
| Work in the review comments (phase C) | In the coordinator session: `Arbeite die Review-Kommentare von PR #<n> ein` |
| Approve the spec PR (phase C) | In the coordinator session: `approved` |
| Fix a finding | In a new session: `/develop fix finding #<n>`. Approve its PR in that session: `approved` |
| Write, change or review docs | `/write-docs <request>`, for example `/write-docs prüfe docs/learn.md` |
| Review a diff | `/review <branch or PR>` |
| Make a version release | `/release` or `/release <version>` |
| Clean up sessions, branches and issues | `/sweep` |
| Collect the gaps of a finished spec | `/retro <spec-n>` |

An agent with skill support also starts each skill without the slash command when the request
matches the `description` of the skill. Usually, `feature-design` starts from step 2 of `develop`.
Only the developer starts `release`, `sweep` and `retro`.

## Make a release

A release brings the changes on `main` to the end user. Claude Code keeps an installed plugin on
its cached copy until the version in `plugin/.claude-plugin/plugin.json` changes. Only the
developer starts a release (spec #336, decision Q13). A release of a version is not the release
of tickets in step 5 of `develop`.

[`tools/release.py`](../tools/release.py) writes the changelog and the version in the working
tree. Its docstring tells what it does and when it stops. The workflow
[`release.yml`](../.github/workflows/release.yml) creates the tag and the GitHub release after the
merge (spec #408, decision Q4). A cloud session cannot create a tag (#380).

Each spec has the line "Release impact" (none, patch, minor or major). "major" is a change that
breaks a book or a workflow of the end user. "minor" is a new feature. "patch" is a repair or a
small change.

The skill [`release`](../.claude/skills/release/SKILL.md) is the home of the procedure. It reads
the facts of [`.claude/workflow/config.md`](../.claude/workflow/config.md), section "Release".
These steps give the commands of this repository for each step of the skill.

1. The developer types `/release` or `/release <version>` in a session.
2. The agent proposes the version:
   1. Get the history and the tags: `git fetch origin main --tags`. In a shallow clone, for
      example in a cloud session, run `git fetch --unshallow origin main` first.
   2. Find the last tag: `git describe --tags --abbrev=0 origin/main`, for example `v0.3.0`.
   3. List the merge commits since the tag:
      `git log --merges --first-parent --oneline v<last version>..origin/main`.
   4. For each merged spec (branch `spec/<spec-n>-<slug>` or "Merge spec #<spec-n>"), read the
      line "Release impact":
      `gh api repos/b0r1sp/beancount-plugin/issues/<spec-n> --jq .body | grep "Release impact"`.
      A spec without the line counts as "minor" when its changelog entries have "Added", else as
      "patch". For another merge (`fix/…`, `docs/…`, `chore/…`), read its PR: a change that the
      end user can see counts as "patch", another change as "none".
   5. List the finding PRs since the tag. A finding PR is a squash commit, not a merge commit:
      `git log --no-merges --first-parent --oneline v<last version>..origin/main`. Read the PR
      of each one in the same way as a `fix/…` merge.
   6. Propose the version from the highest impact. Before 1.0, "major" and "minor" raise Y of
      `X.Y.Z`, and "patch" raises Z. From 1.0, "major" raises X.
   7. Show the list of specs and finding PRs with their impact and the proposed version. The
      developer confirms the version.
3. The agent prepares the release PR:
   1. Create the branch from the newest `main`: `git fetch origin main`, then
      `git checkout -b release/<version> origin/main`.
   2. Run `uv run --project plugin python tools/release.py <version>`. The date is today;
      `--date YYYY-MM-DD` sets another date. The script prints the section of the new version
      with absolute links to the docs site.
   3. Build the shipped page: `npm --prefix plugin/ui ci`, then
      `npm --prefix plugin/ui run build:page`.
   4. Run `tools/check.sh --page`. It must pass.
   5. Run `git status --short --ignored`. The shipped page `plugin/mcp/beancount_mcp/webui/` must
      be in the commit. Commit all changes with the message "Release <version>", with the
      commit rules of [`AGENTS.md`](../AGENTS.md). Push the branch.
   6. Open a PR from `release/<version>` to `main` with the title "Release <version>". The body
      holds the printed section of step 3.2, or the output of
      `uv run --project plugin python tools/release.py --notes <version>`.
4. After the approval of the developer in the session, the agent publishes the release:
   1. Merge with a merge commit:
      `gh api -X PUT repos/stackread/beancount-plugin/pulls/<pr>/merge -f merge_method=merge`. The
      answer holds the SHA of the merge commit.
   2. The push to `main` starts the workflow `release.yml`. It creates the tag and the GitHub
      release. Wait for its run on the merge commit until `status` is `completed`:
      `gh api "repos/stackread/beancount-plugin/actions/workflows/release.yml/runs?head_sha=<SHA of the merge commit>" --jq '.workflow_runs[0] | .id, .status, .conclusion'`.
   3. If `conclusion` is not `success`, read the log of the failed job:
      `gh api repos/stackread/beancount-plugin/actions/runs/<id>/jobs --jq '.jobs[] | .name, .conclusion, .html_url'`.
      Tell the developer the cause and the URL of the run. Stop the release here.
   4. Tell the developer the URL of the release:
      `gh api repos/stackread/beancount-plugin/releases/tags/v<version> --jq .html_url`.
5. The end user selects "Check for updates"
   ([Get a new version](../docs/quick-start/claude-desktop.md#get-a-new-version)).

## Architecture

The end user has two equal entry points: Claude in the chat and the browser page of
[`plugin/ui`](../plugin/ui/README.md). Both call the same MCP tools of one `beancount-mcp` process
on the computer of the end user. Beancount checks each write. The decisions are in
[spec #71](https://github.com/b0r1sp/beancount-plugin/issues/71).
[ADR 0011](adr/0011-browser-ui-on-the-mcp-server.md) records the decisions, the interfaces I1 to
I4 and the layers of the code.

![Architecture: Claude in the chat and the browser page call the same MCP tools; Beancount checks and calculates on the computer of the end user](architecture-v4.png)

Each diagram has an HTML source and a PNG. The column "State" tells which spec
builds the part.

| Diagram | Shows | State |
| --- | --- | --- |
| [Architecture](architecture-v4.png) ([source](architecture.html)) | The parts of the plugin and the flow of a request. | Spec #71 |
| [Components and interfaces](architecture-interfaces.png) ([source](architecture-interfaces.html)) | The two entry points, the one process and the interfaces I1 to I4. A table gives the contract, the callers and the credentials of each interface. | Spec #71. I3 (tasks for Claude): built in part (spec #134) |
| [Sequence: open the page and read the book](sequence-open-and-read.png) ([source](sequence-open-and-read.html)) | `/beancount:report` calls `open_ui`, the browser gets a session cookie, the page reads with the MCP tools over HTTP. | Spec #71 |
| [Sequence: a change in the chat](sequence-change-in-chat.png) ([source](sequence-change-in-chat.html)) | Claude writes after a yes, the page polls `book_version` and loads its data again. | Spec #71 |
| [Sequence: write from the browser](sequence-write-from-browser.png) ([source](sequence-write-from-browser.html)) | A click writes one commit, and the toast offers the undo. | Planned: a later spec (spec #71, Q7). The XSRF check is built (spec #134) |
| [Sequence: an action that needs Claude](sequence-claude-task.png) ([source](sequence-claude-task.html)) | The page stores a task, and Claude runs it in the chat with the login of the end user. | Built in part (spec #134): the page stores a task for a draft of a plan. The example of the diagram, a receipt, is planned |

## Install for development

You want to run the plugin from your clone in Claude Code, to test a change before a release. The
install for end users is in the
[quick start for the desktop app](../docs/quick-start/claude-desktop.md).

Before you start:

- [Claude Code](https://docs.claude.com/en/docs/claude-code) in a terminal or an IDE.
- uv. See [Before you start](../docs/quick-start/claude-desktop.md#before-you-start) in the quick
  start. The plugin needs no git program: it keeps the history of a book with the package
  `dulwich`. You need git only to work on this repository.
- A clone of this repository.

Steps:

Type each command separately in Claude Code. Do not paste the commands together. Claude Code reads
a paste of many lines as one slash command, and the install fails.

1. Start Claude Code in the parent directory of the clone.
2. Add the clone as a marketplace:

   ```text
   /plugin marketplace add ./beancount-plugin
   ```

3. Install the plugin:

   ```text
   /plugin install beancount@beancount
   ```

4. Load the plugin into the session:

   ```text
   /reload-plugins
   ```

   The first start takes approximately 30 seconds. Claude Code asks you to approve the MCP
   server. Approve it. If the tools are not available after this, type `/reload-plugins` again.

5. Create a test book:

   ```text
   /beancount:onboarding
   ```

   Select „Eigene Umsatzlisten übernehmen“. Give a
   directory that is not the directory of your real book, for example `/tmp/testbook`.

To install the published version instead of the clone, use the full HTTPS URL in step 2:
`/plugin marketplace add https://github.com/b0r1sp/beancount-plugin.git`. Do not use the short
form `b0r1sp/beancount-plugin`. The short form can use SSH, and SSH needs a key.

If the server does not start:

1. Type `/mcp`. Claude Code shows the error from the server.
2. Make sure that uv is on the `PATH`. If you installed uv after you started Claude Code,
   restart Claude Code.
3. Make sure that the computer has a network connection for the first start.

## Start the server

Use these commands in the `plugin` directory.

To start the stdio server:

```bash
uv run beancount-mcp
```

To start the server with a test book:

```bash
BEANCOUNT_BOOK=/tmp/testbook uv run beancount-mcp
```

### Open the page "Haushaltsbuch" from a clone

The tool `open_ui` serves the built page of `plugin/ui` to the browser, from the same process
([ADR 0011](adr/0011-browser-ui-on-the-mcp-server.md)). The code is in
`plugin/mcp/beancount_mcp/webui.py`.

1. To see the page of `main`, build nothing: git holds the built page in
   `plugin/mcp/beancount_mcp/webui/`. To see a change of `plugin/ui/src/`, run `npm ci` and
   `npm run build:page` in `plugin/ui`. Commit the result only in a release
   ([The shipped page](../plugin/ui/README.md#the-shipped-page)).
2. Start an MCP client on the clone, for example Claude Code with `--plugin-dir`
   ([Install for development](#install-for-development)).
3. Ask the client to call `open_ui`. The browser opens the page.

`open_ui` uses the first directory that has an `index.html`: `plugin/mcp/beancount_mcp/webui/`
(the package data), then `plugin/ui/dist/` (the result of `npm run build`). After a new build,
load the page again. The process does not need a restart.

To get the address without a browser, set
[`BEANCOUNT_UI_NO_BROWSER`](../docs/reference/environment.md#beancount_ui_no_browser). The tests in
`tests/test_webui.py` do this.

A tool that the page calls must be in the list `HTTP_TOOLS` of `server.py`. Each tool in the list
returns a Pydantic model and needs an entry in `HTTP_TOOL_ARGUMENTS` of `tests/test_webui.py`.

`webui.py` protects each request in this order (ADR 0011, Q22 and Q25;
[ADR 0013](adr/0013-plan-from-a-chat-with-claude.md)):

1. The header `Host` is the address of the endpoint. If not, the answer is 421.
2. The request has the session cookie `beancount_ui_<port>`. A URL with a token sets it.
3. A request that is not GET, HEAD or OPTIONS has the XSRF value in the header `X-XSRF-Token`.
   So each tool call needs it: a tool call is a POST. The URL with a token sets the value as the
   cookie `beancount_ui_xsrf_<port>`. This cookie is not `HttpOnly`: `callTool()` of
   `plugin/ui/src/api/client.ts` reads it and sends the header. The endpoint compares the header
   with its own value, not with the cookie.
4. The MCP SDK checks `Host` and `Origin` of each request to `/mcp`.

A request that fails check 2 or 3 gets 403. The page shows this as the error kind `refused`.

Each response of the endpoint has the headers of `SECURITY_HEADERS` in `webui.py`, also a
refusal (ticket #433). The middleware `_Gate` adds them in one place:

- `Content-Security-Policy` with `frame-ancestors 'none'` and `X-Frame-Options: DENY` stop a
  different site from showing the page in a frame.
- The policy allows scripts only from the address of the endpoint, and tool calls only to that
  address. It allows
  inline styles, because EUI and Emotion add style elements. It allows `data:` images for the
  styles of EUI.
- `X-Content-Type-Options: nosniff` stops the browser from guessing the type of a file.

If the page loads a script, style, image, font or connection from a new source, add the source to
`CONTENT_SECURITY_POLICY` in `webui.py`. Then check the page:

1. Open the page in Chromium.
2. Read the console for a refusal of the policy.

Most tools of the list read only. To add a tool that writes:

1. Add the tool to `HTTP_TOOLS` and to `HTTP_WRITE_TOOLS` of `server.py`, and its name to
   `HTTP_WRITE_TOOLS` of `tests/test_webui.py`. The test
   `test_each_http_tool_reads_only_or_is_a_known_write_tool` fails without the two entries.
2. A tool that changes the book follows I4 of
   [ADR 0011](adr/0011-browser-ui-on-the-mcp-server.md): the page shows a preview or asks for a
   confirmation before the call (CR-11), and the result has the commit for the undo (FL-1). A tool
   with the annotation `destructive` (`approve_plan`, `revert`, `delete_plan_draft`) also goes into
   `HTTP_DESTRUCTIVE_TOOLS` of `tests/test_webui.py`. Give it to the page only with a confirmation
   or an undo in the page.
3. A tool that changes the files of the book gets the mark `@_book_write(problem=...)`, as
   `_page_revert` does. A tool that changes no file of the book goes into `ALLOWED_DURING_TASK`.
   The rule is in [Working state of a book](#working-state-of-a-book).
4. Add a test that proves: without the XSRF value, the server refuses the call and nothing
   changes. The model is `test_a_write_without_the_xsrf_value_is_refused_and_stores_no_task`.
5. In the page, add a method to `DataSource` and call it with `useBookWrite()`
   ([Data of the book](../plugin/ui/README.md#data-of-the-book)).

The page can need less than the tool of the chat. Then give the page a narrower function with
the same name. Example: `_page_revert` of `server.py` has the name `revert`. It reverts only the
commit of an approval and the commit of the revert of an approval (ticket #435).

The first tool that writes is `request_claude_task`. It changes the working state (`.plugin/`),
not the entries of the book. One exception: a book without the ignore rule for `.plugin/` gets one commit that adds the rule to `.gitignore`. A new
book has the rule from `init`.

## Tests

Use this command in the root directory of the repository:

```bash
uv run --project plugin --group test pytest tests
```

This call runs pytest on one process, so `-s` and `--pdb` work. The repository has no pytest
config. To run pytest on more processes, as `tools/check.sh` does, add `-n auto` (pytest-xdist
of the group `test`):

```bash
uv run --project plugin --group test pytest tests -n auto
```

To run all checks (tests, UI standards checker, build and tests of `plugin/ui`, build of the
docs site), use:

```bash
tools/check.sh
```

`tools/check.sh` runs two parts at the same time: `python` (pytest, docs site) and `ui` (build
and tests of `plugin/ui`, with `--page` also the check of the shipped page). In the part `ui`,
the build and the tests also run at the same time. The logs come after both parts end. The summary
gives the seconds of each step. Each test suite prints its 10 slowest tests, so that you can see a
new slow test. Flags:

- `--part python` or `--part ui` runs only one part.
- `--serial` runs the parts and the steps one after the other, with direct output. Use it for
  debugging.

The part `ui` runs `npm ci` in `plugin/ui` when `node_modules` is missing or does not match
`package-lock.json`, and prints the reason. After each `npm ci`, it writes the SHA-256 of
`package-lock.json` into `plugin/ui/node_modules/.check-lock-sha256`. It compares this hash, not
the file times. After an `npm ci` by hand, the next `tools/check.sh` runs `npm ci` once more.
When both parts run at the same time, this install runs before the parts start, with direct output.

`tools/check.sh --help` lists the steps and all flags.

GitHub Actions runs `tools/check.sh` for each pull request and each push to `main` or `spec/**`,
in two jobs at the same time: `python` (`--part python`) and `ui` (`--part ui`). Both jobs run on
Ubuntu, and also on macOS for a push to `main` and a pull request to `main`. A new run on the same
branch or pull request cancels the older run, except on `main`
([ADR 0016](adr/0016-ci-macos-only-for-main.md), [ADR 0021](adr/0021-faster-tests.md),
[ADR 0359](adr/0359-vitest-5-and-ui-on-macos.md)).

A test that commits with the git program must turn off the automatic maintenance of git:
`git -c maintenance.auto=false -c gc.auto=0 …`. After a commit, git can start the maintenance in
the background. The maintenance writes lock files in `.git/` for a short time. A test that copies
or deletes the directory at that time fails at random. git 2.56 on macOS wrote
`.git/objects/maintenance.lock` during a copy (`tests/test_git_history.py`, helper `run_git`).

`tools/check.sh --look <url>` also renders a page and looks for defects with `tools/ui_look.mjs`.
The script needs Playwright and its Chromium. Playwright is a dev dependency of `plugin/ui`, with
an exact version. To run the look step:

1. Install Playwright and Chromium in `plugin/ui`. Do this once on each computer, and again after
   a change of the version of Playwright:

   ```bash
   npm ci
   npx playwright install chromium
   ```

2. Start the page with `npm run dev` in `plugin/ui`.
3. Run the check with the URL of the page, for example:

   ```bash
   tools/check.sh --look "http://localhost:5173/"
   ```

4. Open the screenshot. `tools/check.sh` prints its path.

GitHub Actions does not run the look step,
because it needs a running page ([ADR 0003](adr/0003-develop-workflow-afk.md)).

`tests/test_ui_look.py` uses the same Chromium. When the Playwright of `plugin/ui` cannot start
its Chromium, pytest skips these tests and gives the error of the start. A cloud session of Claude
Code sets `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`. When this folder has no Chromium build of
the Playwright of `plugin/ui`, the tests skip. Step 1 installs that build and its headless shell
into `/opt/pw-browsers`.

`tools/check.sh --page` also checks that the shipped page in `plugin/mcp/beancount_mcp/webui/` is
the build of its sources in `plugin/ui/`: the hash of the sources, then a comparison with a fresh
build. Only the release builds and commits the page. So
GitHub Actions uses `--page` only for a pull request from `release/*`. The rules and the
repair are in [`plugin/ui/README.md`](../plugin/ui/README.md#the-shipped-page).
`tests/test_shipped_page.py` checks the directory that git holds: its files are package data, and
`open_ui` serves them.

Two checks keep the layers of the browser page apart
([ADR 0011](adr/0011-browser-ui-on-the-mcp-server.md)):

- `tools/gen_ui_types.py --check` fails when `plugin/ui/src/api/types.gen.ts` is older than the
  schemas of the tools of `HTTP_TOOLS`. `tests/test_gen_ui_types.py` runs it in the pytest step of
  `tools/check.sh`. After a change of such a tool, write the file again:
  `uv run --project plugin python tools/gen_ui_types.py`.
- `plugin/ui/src/layers.test.ts` fails when a file of `plugin/ui/src/` outside `src/api/` calls
  `fetch(`, or a file outside `src/api/` and `src/data/` calls `callTool(`. `npm test` in
  `plugin/ui` runs it. The layers are in
  [`plugin/ui/README.md`](../plugin/ui/README.md#data-of-the-book).

`npm test` in `plugin/ui` must print no warning "not wrapped in act(...)". The warning shows that
a state changed outside `act`, for example after the last step of the test. EUI changes its state
in timers and in `MutationObserver` callbacks, and `BookDataProvider` changes its state after each
answer of the source. Wait for this work in the test:

- End a test with an `await`: a `findBy*` query, `waitFor`, or an `await user.click(…)` of
  user-event, not a `fireEvent` call. These waits let React apply the open state updates without
  the warning.
- Wrap `element.focus()` in `act` when the element is in an `EuiToolTip`. The focus opens the
  tooltip.
- Use `await act(async () => …)` for a change of the hash or a step of fake timers.
- Unmount with `cleanup()` before an `afterEach` dispatches an event, for example
  `setTabVisible(true)`.
- Wait until the page asks for the data before a test of a skeleton. `reportSource('pending')`
  counts the calls of `reportBook`.

Do not mock or filter `console.error` to hide the warning.

`tests/test_docs.py` checks the documentation:

Coverage, both ways:

- Each file in `plugin/commands/` has a page in `docs/reference/commands/`. The page starts with
  `# /beancount:<name>`.
- Each MCP tool in `plugin/mcp/beancount_mcp/server.py` has an entry in
  `docs/reference/mcp-tools.md`.
- Each `BEANCOUNT_*` variable that the code reads or sets has an entry in
  `docs/reference/environment.md`. Write each name as one string literal in the code.
- Each page names a command that exists. Each entry names a tool or a variable of the code.
- Each dependency of `plugin/pyproject.toml` has a row in `THIRD_PARTY_LICENSES.md`, and each row
  names a dependency. The licence of each row agrees with the installed metadata.

Links:

- Each relative link and each anchor in `README.md`, `THIRD_PARTY_LICENSES.md`, `CONTRIBUTING.md`,
  `SECURITY.md`, `CODE_OF_CONDUCT.md`, `docs/**/*.md` and `dev/README.md` resolves.
- No relative link in `docs/` leaves `docs/`. The docs site publishes only `docs/`. The rule is in
  [Rules of this repository for `docs/`](#rules-of-this-repository-for-docs).
- The check ignores links in code blocks and code spans. These links are examples.

Community files:

- `CONTRIBUTING.md`, `SECURITY.md` and `CODE_OF_CONDUCT.md` contain no e-mail address.

`tests/test_issue_forms.py` checks the issue forms in `.github/ISSUE_TEMPLATE/`:

- Each file is valid YAML.
- `bug.yml` sets only the label `bug`. `feature.yml` sets only the label `enhancement`. No form
  sets `spec`, `ticket` or `ready-for-agent`.
- The first element of each form is the notice that the repository is public.
- `config.yml` turns off blank issues and links to the private security report.

`tests/test_workflows.py` checks the CI workflows in `.github/workflows/`:

- In a job without a `git push` step, each `actions/checkout` step sets
  `persist-credentials: false`. So the checkout does not keep the GitHub token in `.git/config`.
- A job with a `git push` step can keep the token. Its checkout step must set
  `persist-credentials: true`. Today this is the job `release` of `release.yml`. It pushes the
  tag of a release.

`tests/test_issue_forms.py` and `tests/test_workflows.py` need PyYAML from the dependency group
`docs`. `tools/check.sh` runs them in the step "Docs site".

`tests/test_design_docs.py` checks the relative links of the workflow files of this repository
(standards, catalogs, ADRs, `AGENTS.md`, `CLAUDE.md`, `.claude/workflow/config.md`), without
anchors. It does not check the copied skills: the package checks them, and the step "Workflow
copy" of `tools/check.sh` checks the copy.

`tools/generate_bank_austria_fixture.py` makes the Bank Austria fixture in
`tests/fixtures/bank_austria/` (`rows.jsonl` and `sample.xls`). It uses only synthetic data and a
fixed seed. Two runs give the same bytes. `--check` writes nothing. It exits 1 when a committed
file differs from the output. `tests/test_bank_austria_fixture.py` runs `--check`. After a change
of the script, write the files again and commit them:

```bash
uv run --project plugin --group test python tools/generate_bank_austria_fixture.py
```

The tests use only made-up and synthetic data. Never put real bank data in the repository.

## Docs site

The end-user docs in `docs/` are a website on GitHub Pages:
<https://b0r1sp.github.io/beancount-plugin/>. MkDocs Material builds the site from `mkdocs.yml`.
The dependency group `docs` in `plugin/pyproject.toml` installs MkDocs Material. Users do not get
this group.

To preview the site, use this command in the root directory of the repository:

```bash
uv run --project plugin --group docs mkdocs serve
```

Then open <http://127.0.0.1:8000/beancount-plugin/>. The preview updates when you save a page.

The strict build fails for a page that is not in `nav` of `mkdocs.yml`
([Rules of this repository for `docs/`](#rules-of-this-repository-for-docs)).

The anchors of the site are the anchors of GitHub. A link with an anchor works on GitHub and on
the site:

- `mkdocs.yml` sets the slug function `pymdownx.slugs.slugify` (lower case).
- `tools/mkdocs_hooks.py` gives a repeated heading the GitHub anchor (`added-1`, not `added_1`).

Checks:

- `tools/check.sh`, step "Docs site", runs `mkdocs build --strict` into `site/` and
  `tests/test_docs_site.py`. A broken link, a broken anchor or a page outside `nav` fails the step.
  Git ignores `site/`.
- The workflow `.github/workflows/pages.yml` builds the site for each pull request and each push.

Deployment: on each push to `main`, `.github/workflows/pages.yml` deploys the site to GitHub
Pages. The Pages source of the repository must be "GitHub Actions" (Settings, Pages).

### Rules of this repository for `docs/`

The skill `write-docs` holds the general rules for end-user docs
([`end-user.md`](../.claude/skills/write-docs/end-user.md)). These are the facts and the rules of
this repository (spec #408, Q5):

- The end-user docs have one mode: the Claude desktop app (Cowork, the new Claude experience, the
  **Code** tab), also from the phone through Dispatch. The mode has one quick start. Do not write
  a quick start for Claude Code in a terminal: its install is for developers and lives in
  [Install for development](#install-for-development).
- The index of `docs/` and the `nav` of `mkdocs.yml` have the same order: Quick start, Learn,
  Guides, Reference (the commands only), "Advanced: how the plugin works", Changelog. Add the
  section "Advanced (needs a terminal)" after Reference only when a guide needs a terminal. The
  Reference pages for the MCP tools and the environment variables go into "Advanced: how the
  plugin works".
- When you add a page to `docs/`, add it to `nav` in `mkdocs.yml`.
- In `docs/`, write relative links only to files of `docs/`. For a file outside `docs/`, write its
  GitHub URL.
- Reference has one entry for each item:

  | Item | Source of truth | Entry |
  | --- | --- | --- |
  | Command `/beancount:<name>` | `plugin/commands/<name>.md` | A page in `docs/reference/commands/` |
  | MCP tool | The tools in `plugin/mcp/beancount_mcp/server.py` | `docs/reference/mcp-tools.md` |
  | Environment variable `BEANCOUNT_*` | The code that reads the variable | `docs/reference/environment.md` |

  The coverage check `tests/test_docs.py` fails when an item has no entry, or when an entry names
  an item that does not exist.

## Testbuch

The Testbuch is a book with the test data of a made-up household in Austria (spec #48,
[ADR 0048](adr/0048-synthetic-private-testbuch.md)). The plugin serves only private households,
so there is one Testbuch. It is package data of the MCP server in
`plugin/mcp/beancount_mcp/demo/`, with the file layout of a new book (`main.beancount`,
`accounts.beancount`, `transactions.beancount`, `prices.beancount`, `rules.beancount`). The
generator `tools/generate_demo_book.py` makes it with the seed 54. The tool `create_demo_book`
copies it to `~/.beancount/testbuch` by default.

To make the Testbuch again after a change of the generator, use this command in the root
directory of the repository:

```bash
uv run --project plugin python tools/generate_demo_book.py
```

Commit the generator and the new files together. Do not edit the generated files.

Rules:

- The tests use the Testbuch. Do not make a second set of test books.
- `tests/test_demo_books.py` checks the Testbuch in `demo/`: `bean-check` passes, the period is
  Jänner 2025 to November 2026, the account names are German, the package data of
  `plugin/pyproject.toml` includes the files, no payee and no narration names a month or a year (see below).
  It also checks that the output of the generator is equal to the committed files.
- A Testbuch has only fictional names. Never put real book data in a Testbuch.
- A payee or a narration of a Testbuch names no month, no quarter and no year. An invoice number
  is a running number without a year. `create_demo_book` shifts the dates by whole months, so the
  text would name another month or year (Q40, Q41).

To read a Testbuch in the page "Haushaltsbuch", set `BEANCOUNT_BOOK` to the absolute path of
`plugin/mcp/beancount_mcp/demo` ([Start the server](#start-the-server)). Then
follow the steps in [Open the page "Haushaltsbuch" from a clone](#open-the-page-haushaltsbuch-from-a-clone):
the client calls `open_ui`.

## Files of a book

A new book has the files `main.beancount`, `accounts.beancount`, `transactions.beancount`,
`prices.beancount` and `rules.beancount` (`Ledger.init`). `main.beancount` includes the other
files. The plugin adds these files later:

| File | Content | Written by | Module |
| --- | --- | --- | --- |
| `plan.beancount` | The approved plan: one `custom "plan-goal"` entry and one `custom "plan"` entry for each account and month | The first approval of a draft (`approve_plan`), with the `include` in `main.beancount`, in one commit | `Ledger.edit_plan` in `plugin/mcp/beancount_mcp/ledger.py`, `plugin/mcp/beancount_mcp/approval.py` |

`tools/export_report_ui.py` reads the budget of the report from the `custom "plan"` entries of
all files of the book. The decision is in
[ADR 0013](adr/0013-plan-from-a-chat-with-claude.md), paragraph "Storage".

## Working state of a book

The working state of a book is the folder `.plugin/` in the book folder. It holds files of the
plugin that are not data of the book. The `.gitignore` of the book names `.plugin/`, so the
history of the book does not save it. The decision is in
[ADR 0013](adr/0013-plan-from-a-chat-with-claude.md), section "Storage".

| Path in the book folder | Content | Module | Contract |
| --- | --- | --- | --- |
| `.plugin/plans/<id>.json` | One draft of a plan: the chat and the proposal | `plugin/mcp/beancount_mcp/plans.py` | The Pydantic model `PlanDraft` |
| `.plugin/tasks/<id>.json` | One task for Claude: a message of the end user on a draft | `plugin/mcp/beancount_mcp/tasks.py` | The Pydantic model `ClaudeTask` |

Rules for a new kind of file:

- Put it into a folder of its own in `.plugin/`.
- Use a Pydantic model as the contract of the file.
- Call `Ledger.ignore_working_state()` before the first write. A book from before the ignore
  rule gets the rule in one commit of its own.
- Replace a file with `os.replace` of a temporary file whose name starts with a dot. The tool
  `working_state_version` then changes its value: it reads the inode, the time and the size of
  each file in `.plugin/`, and it skips each name that starts with a dot.

While a task for Claude runs, the tools that change the files of the book refuse (ticket #436).
`tasks.running_task` finds the running task: the state `rechnet`, a draft that exists, and a
start less than `RUN_LIMIT` (30 minutes) ago. The start is the time of the task file:
`start_task` writes the file one time, when the task goes to `rechnet`. Do not write the file of
a running task again, or the time limit starts again.

A new MCP tool that changes the files of the book gets the mark `@_book_write()` of `server.py`,
under `@mcp.tool`. When the messages of the tool are German, give the German problem line of the
tool: `@_book_write(problem=...)` (E-12). A write tool that changes no file of the book goes into
`ALLOWED_DURING_TASK` of `tests/test_no_writes_during_task.py`, with its reason. The test
`test_each_write_tool_that_changes_the_book_refuses_during_a_task` fails for a write tool that
has neither.

One tool writes the book during a task: `set_debt_data`. The skill `debt-plan` calls it in the
task of the answer "Werte speichern", after the end user confirmed its preview on the page
(`plugin/commands/inbox.md`). So its mark has the parameter `confirmed`
(`_debt_data_confirmed`, `debts.previewed_before`). During a task, the tool writes only when a
preview from before the task has the same account and values.

## Debt plan

The tool `plan_debt_payoff` calculates the goal "pay off debts by a date". The arithmetic is in
pure functions without access to the book (`plugin/mcp/beancount_mcp/debt_plan.py`). The page
[`debt-plan.md`](debt-plan.md) explains the usual month, the payment of a month, the order of
the debts, the rounding and the limits.

## Test data from a real book

No Testbuch comes from this tool any more: the generator makes the Testbuch
([ADR 0048](adr/0048-synthetic-private-testbuch.md)). Do not copy its output into
`plugin/mcp/beancount_mcp/demo/`. Finding #416 decides about the tool.

`tools/anonymize_book.py` makes an anonymized copy of a Beancount book. Run it
on your own computer, on your own book. It writes to `tmp/anonymized/`. It refuses an output
folder in a git repository that git does not ignore.

```bash
uv run --project plugin --group test python tools/anonymize_book.py ~/path/to/book/main.beancount
```

The tool keeps only generic words in payees, narrations, account names and tags. It replaces all
other words. It multiplies all amounts by one factor. It moves all dates into the period Jänner
2025 to November 2026. It removes metadata, comments, links, documents, notes and `custom` directives
(rules). The docstring of the tool has the full list. The output has the files `main.beancount`,
`accounts.beancount`, `transactions.beancount` and `prices.beancount`. The tool checks them with
Beancount.

1. Read `tmp/anonymized/review.txt`. It lists each kept word and each replaced value.
2. If a kept word is a name, add it to `"replace"` in `tmp/names.json`. Run the tool again with
   `--names tmp/names.json --seed <n>`. The first line of `review.txt` gives the seed.
3. Do not commit `review.txt`: it contains real names.

`tests/fixtures/book_private/` is a synthetic input for the tests of the tool only. It has fake
names, IBANs and metadata, which a Testbuch must not have. It is not a Testbuch.

## Acceptance test

`tools/acceptance_bank_austria.py` imports real exports into a separate test book and compares
the result with your expected numbers. It does not change your book. Put the expected numbers in
a local file. `tools/acceptance_bank_austria.example.json` shows the format.

```bash
uv run --project plugin --group test python tools/acceptance_bank_austria.py \
  --expected tmp/acceptance.json --book-dir ~/beancount-acceptance-book ~/path/to/*.xls
```

Use a `--book-dir` that is not in a synchronized folder (Dropbox, iCloud, OneDrive). The test book
contains a copy of each export.

## Structure of the repository

```
.claude-plugin/marketplace.json   marketplace entry
AGENTS.md                         working rules for each agent (Claude, Codex, Cursor)
CLAUDE.md                         imports AGENTS.md for Claude
THIRD_PARTY_LICENSES.md           licences of the runtime packages and adapted texts
CONTRIBUTING.md                   how an outside developer proposes a change
SECURITY.md                       how to report a security weakness privately
CODE_OF_CONDUCT.md                code of conduct (Contributor Covenant 2.1)
plugin/.claude-plugin/plugin.json plugin manifest
plugin/.mcp.json                  starts the server with `uv run`
plugin/pyproject.toml             Python package (beancount-mcp)
plugin/mcp/beancount_mcp/         the MCP server
plugin/mcp/beancount_mcp/webui.py the HTTP entry point of the server for the page in the browser
plugin/mcp/beancount_mcp/webui/   the shipped page: the build of plugin/ui in git (plugin/ui/README.md, "The shipped page")
plugin/mcp/beancount_mcp/reportbook.py the book of the report: the tool report_book and tools/export_report_ui.py
plugin/mcp/beancount_mcp/demo/    the Testbuch (package data)
plugin/mcp/beancount_importers/   bank importers (Bank Austria), also as beangulp importers
plugin/commands/                  slash commands
plugin/skills/                    the skills beancount-accounting, beancount-voice and debt-plan
plugin/ui/                        the app "Haushaltsbuch", reusable EUI components and their catalog page (plugin/ui/README.md)
tests/                            tests and synthetic test data (tests/fixtures/)
tools/                            anonymizer for books, Testbuch generator, acceptance test for real exports,
                                  gen_ui_types.py (the TypeScript types of plugin/ui from the MCP tools),
                                  export_report_ui.py (a command that writes the result of reportbook.py as a
                                  local book for `npm run dev` of plugin/ui, see plugin/ui/README.md,
                                  "Show a local book"),
                                  UI standard checks, check.sh (all checks of the CI; --page checks the shipped
                                  page), check_page_build.mjs (compares the shipped page with a fresh build,
                                  for check.sh --page), vitest_slowest.mjs (the 10 slowest Vitest tests for check.sh),
                                  mkdocs_hooks.py (docs site),
                                  release.py (prepares a release and prints its notes, see "Make a release"),
                                  proto_sampling_server.py (the test server of the spike for MCP sampling,
                                  dev/adr/0012-mcp-sampling-in-the-claude-desktop-app.md)
mkdocs.yml                        configuration of the docs site (docs/ on GitHub Pages)
changelog.d/                      changelog fragments, one for each spec, until the release (changelog.d/README.md)
.github/workflows/                CI: tests.yml (jobs python and ui of tools/check.sh, ui with --page for a pull request from release/*), pages.yml (docs site), release.yml (tag and GitHub release of a release)
.github/ISSUE_TEMPLATE/           issue forms: bug.yml, feature.yml, config.yml
dev/                              documentation for developers
dev/README.md                     entry for developers (this file)
dev/design-standard.md            design standard (core rules), modules in dev/design-standard/
dev/language-standard.md          language standard for all text, modules in dev/language-standard/
dev/design/                       pattern catalog and research references of the design workflow
dev/adr/                          architecture decision records
dev/debt-plan.md                  arithmetic of a debt plan and its limits
dev/architecture.html             source of the architecture diagram (dev/architecture-v4.png)
dev/architecture-interfaces.html  source of the diagram of the components and interfaces (dev/architecture-interfaces.png)
dev/sequence-*.html               sources of the sequence diagrams, one for each use case (dev/sequence-*.png)
.claude/skills/                   the 8 skills of the package agent-dev-workflow (read-only copy, see "Development workflow")
.claude/workflow/                 config.md (the facts of this repository), the scripts, VERSION and checksums of the package
.claude/settings.json             permissions and the SessionStart hook of the workflow
```
