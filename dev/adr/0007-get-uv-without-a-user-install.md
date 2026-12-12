# ADR 0007: Get uv without a user install

Status: proposed, 2026-12-12. Spec #92, decision Q11. Ticket #94.

## Context

`plugin/.mcp.json` starts the MCP server with `uv run --quiet --project ${CLAUDE_PLUGIN_ROOT}
beancount-mcp`. uv then gets Python and the packages. Today the user must install uv in a
terminal before the plugin works. Spec #92 removes this install: the user installs only the
Claude desktop app and the plugin.

Decision Q11 of spec #92 asks for a test (spike) first, not a build. This ADR records the
research, the candidates, the test launcher and the test protocol. The developer runs the test
protocol on a clean macOS and a clean Windows computer. A cloud agent cannot do this.

UI class: K0. The behaviour of the plugin stays the same.

## Research

The research was done on 2026-12-12. Each answer gives its sources. "Inference" marks a
conclusion that no source states.

### R1. Can `.mcp.json` of a plugin start the Node.js of the Claude desktop app?

No. The desktop app has a built-in Node.js, but only for desktop extensions (MCPB). No
variable gives its path to a plugin. A plugin's `"command": "node"` uses the `PATH` of the
system.

- [Getting started with local MCP servers on Claude Desktop](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop):
  "Claude Desktop includes a built-in Node.js environment". The article is about extensions.
- [anthropics/claude-code#66183](https://github.com/anthropics/claude-code/issues/66183)
  (Windows, Cowork): a plugin with `"command": "node"` fails with `spawn node ENOENT`. The
  setting "Use built-in Node.js for MCP" is on. The issue closed as "not planned".
- [Plugins reference, environment variables](https://code.claude.com/docs/en/plugins-reference):
  a plugin MCP server gets `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA` and `CLAUDE_PROJECT_DIR`.
  No variable gives a path of Node.js.
- [Claude Code setup](https://code.claude.com/docs/en/setup): "The installed `claude` binary does
  not itself invoke Node." Inference: no Node.js of Claude Code is available to reuse.

### R2. Can `.mcp.json` of a plugin have a different command for each operating system?

Not documented. The [MCP page](https://code.claude.com/docs/en/mcp) documents `${VAR}` and
`${VAR:-default}` in `command`, `args`, `env`, `url` and `headers`. It has no field for each
operating system. The MCPB manifest has `platform_overrides` with the keys `win32` and `darwin`
([MANIFEST.md](https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md)).

Places searched: the pages `plugins-reference`, `mcp`, `plugins/components`, `plugins/loading`
and `plugins/manifest-reference` of code.claude.com.

### R3. MCPB server type `uv`

- [MANIFEST.md](https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md), "UV Runtime
  (v0.4+)": the host application installs the dependencies of `pyproject.toml` with uv. The
  bundle must not contain `server/lib/` or `server/venv/`. The page still says "Current version:
  `0.3`".
- [modelcontextprotocol/mcpb#158](https://github.com/modelcontextprotocol/mcpb/pull/158) added
  the type on 2025-12-04 and marks it experimental.
- Support in the Claude desktop app: not documented. No page of Anthropic names the type `uv` or
  the manifest version 0.4. In [anthropics/claude-code#38266](https://github.com/anthropics/claude-code/issues/38266)
  the desktop app runs a `uv` that the user installed. Places searched: support.claude.com,
  claude.com/docs/connectors/building/mcpb, code.claude.com.
- A plugin and an MCPB extension can share one server. The `mcpServers` field of a plugin
  accepts an `.mcpb` bundle ([manifest reference](https://code.claude.com/docs/en/plugins/manifest-reference)).
  [Plugin loading](https://code.claude.com/docs/en/plugins/loading) names the version of Claude
  Code for this. Which server types Claude Code runs from a bundle is not documented.
- [Platform support](https://claude.com/docs/plugins/platform-support): a local MCP server,
  also an `.mcpb` bundle, loads in Cowork only when the Cowork session runs on the computer of
  the user. A plugin with a top-level `bin/` folder is refused by Cowork.

### R4. A private install of uv

- The installer reads `UV_INSTALL_DIR`, `UV_NO_MODIFY_PATH` and `UV_UNMANAGED_INSTALL`
  ([installer reference](https://docs.astral.sh/uv/reference/installer/)). The alias
  `INSTALLER_NO_MODIFY_PATH` is in the [environment reference](https://docs.astral.sh/uv/reference/environment/).
  `UV_UNMANAGED_INSTALL` changes no shell profile and turns off self-update.
- Each release on [GitHub](https://github.com/astral-sh/uv/releases) has one archive for each
  platform, a `<archive>.sha256` file and one `sha256.sum` file. Names: `uv-aarch64-apple-darwin.tar.gz`,
  `uv-x86_64-apple-darwin.tar.gz`, `uv-x86_64-pc-windows-msvc.zip`, `uv-aarch64-pc-windows-msvc.zip`,
  `uv-x86_64-unknown-linux-gnu.tar.gz`.
- `UV_PYTHON_INSTALL_DIR` and `UV_CACHE_DIR` put the Python and the cache of uv into a given
  folder ([environment variables](https://docs.astral.sh/uv/reference/environment/)).

### R5. A folder that survives an update of the plugin

`${CLAUDE_PLUGIN_DATA}` is `~/.claude/plugins/data/<id>/`. It is kept across plugin updates and
removed at uninstall. `${CLAUDE_PLUGIN_ROOT}` changes with each version of the plugin
([plugins reference](https://code.claude.com/docs/en/plugins-reference),
[plugin loading](https://code.claude.com/docs/en/plugins/loading)).

## Candidates

| Candidate | Result of the research |
| --- | --- |
| A. Node launcher: `"command": "node"` and a script that downloads uv | Rejected. Plugin servers do not get the Node.js of the desktop app (R1). It works only when the user installed Node.js. |
| B. MCPB bundle with server type `uv` in `mcpServers` of the plugin | Not usable now. The type is experimental, and no source says that the desktop app or Claude Code runs it (R3). |
| C. Shell launcher (`sh` on macOS, PowerShell or `cmd` on Windows) | Needs a different command for each operating system. `.mcp.json` has no such field (R2). |
| D. A ready-made program for each operating system | Works without a runtime. A program for macOS needs a universal binary and possibly a signature. |
| C + D. Launcher without extension (tested) | `.mcp.json` names `launcher/beancount-start`. On macOS this is a shell script. On Windows the same name finds `beancount-start.exe`, a program in Go. |

Candidate C + D uses one rule of Windows: a command without an extension finds the file with
`.exe`. Inference: Claude Code starts the server with this rule. The Windows test must show it.

## Test launcher

Branch `proto/2026-12-12-uv-launcher`. Do not copy it into `main` (`AGENTS.md`).

| File | Function |
| --- | --- |
| `plugin/.mcp.json` | `"command": "${CLAUDE_PLUGIN_ROOT}/launcher/beancount-start"`, no arguments |
| `plugin/launcher/beancount-start` | Launcher for macOS and Linux (`sh`, `curl`, `tar`, `shasum`) |
| `plugin/launcher/src/main.go` | Launcher for Windows, standard library of Go only |
| `plugin/launcher/beancount-start.exe` | Build of `src/main.go` for Windows x86-64 |

Both launchers do the same steps:

1. If `BEANCOUNT_UV` is set, use that uv.
2. Else, if uv 0.11.32 is in `${CLAUDE_PLUGIN_DATA}/uv/0.11.32/bin/`, use it. Without
   `CLAUDE_PLUGIN_DATA`, the launcher uses the plugin folder.
3. Else, if uv is on `PATH`, use it. `BEANCOUNT_UV_DOWNLOAD=always` skips this step.
4. Else, download the archive of uv 0.11.32 from GitHub. Compare its SHA-256 with the value in
   the launcher. Unpack it into `${CLAUDE_PLUGIN_DATA}/uv/0.11.32/`.
5. Run `uv run --quiet --project ${CLAUDE_PLUGIN_ROOT} beancount-mcp`.

The launcher writes its progress and its errors to stderr. The checksums are in the launcher,
not downloaded, so a changed archive on the server fails the check.

Results in the cloud container (Linux x86-64, uv not on `PATH`):

- First start: download of 26 MB, checksum match, server answers `initialize` and `tools/list`
  (24 tools). With a download of Python by uv: 6.4 s.
- Second start: the launcher uses the downloaded uv, no download.
- Wrong checksum: the launcher stops with exit code 1 and leaves no uv folder.
- Two starts at the same time: both download, one folder stays, no temporary folder stays.
- Claude Code 2.1.346 (CLI) with `--plugin-dir`: the server starts through `.mcp.json`. The tool
  `book_location` answers.

## Test protocol

Run the protocol once on a clean macOS computer and once on a clean Windows computer. Clean
means: no uv, no Python, no git, no Node.js. A new user account on the computer is sufficient if
it has none of these on its `PATH`.

At each step, record the time, each message of the app and each error. Make a screenshot of
each error.

1. Write down the operating system, its version and the processor (Apple silicon, Intel, x86-64,
   ARM). On Apple silicon, the launcher log must name `uv-aarch64-apple-darwin.tar.gz`. Under
   Rosetta, it names the x86-64 archive.
2. Check that the programs are not there. macOS, in Terminal: `which uv python3 git node`.
   Windows, in PowerShell: `Get-Command uv, python, git, node`. Record the output.
3. Install the Claude desktop app from claude.com/download. Sign in. Record the version of the
   app.
4. In the sidebar, select **Customize**, then **Plugins**. Select **Add**, then
   **Add marketplace**.
5. Type `https://github.com/b0r1sp/beancount-plugin.git#proto/2026-12-12-uv-launcher` and
   confirm. Record whether the app accepts a branch after `#`.
6. Select **Discover**. Find the plugin `beancount` and select **Add** (or **Install**). Record
   the time.
7. Start a new Cowork task. Record where the task runs: on this computer or in the cloud. A local
   MCP server loads in Cowork only on this computer (R3). Record the time until the plugin is
   available.
8. Type `/beancount:init Testbuch EUR`. Record each message and the time until the answer.
9. Expected result: the MCP server starts. On a computer without git, the server gives the
   "`git` not found" message of ticket #93. This message shows that the server runs. Record the
   message. Only the prototype branch has this message. After ticket #93, the plugin needs no
   git program, and the expected result is a created book.
10. Find the downloaded uv. macOS: `ls ~/.claude/plugins/data/*/uv/`. Windows:
    `dir $env:USERPROFILE\.claude\plugins\data\*\uv\`. Record the output.
11. Find the log of the launcher. Lines start with `[beancount launcher]`. Look in the MCP log
    of the app: on macOS `~/Library/Logs/Claude/`, on Windows `%APPDATA%\Claude\logs\`. Copy
    the lines.
12. Close the task. Start a new Cowork task. Type `/beancount:init Testbuch2 EUR`. Record the
    time. The log must show "Use downloaded uv".
13. Repeat steps 8 and 12 in a local session of the **Code** tab.
14. If step 7 or step 8 fails with "ENOENT", "EACCES" or "not recognized", record the full error.
    These errors mean that the command without extension does not work (Windows) or that the
    launcher lost its execute permission (macOS).
15. Windows: close the app. In the Task Manager, look for `uv.exe` and `python.exe`. Record each
    process that stays after the app closes.

Give the records to the coordinator session of spec #92. The developer fills in the section
"Result of the test".

## Decision (proposed)

This section replaces "Decision" of the ADR template until the test is done.

Select candidate C + D if the test protocol passes on macOS and on Windows. It needs no runtime
on the computer of the user. It keeps `uv run` and `pyproject.toml` as today. The build ticket
then moves the launcher into `main` and builds `beancount-start.exe` in the CI.

If the command without extension fails on Windows, test candidate D with a program for each
operating system. `.mcp.json` must then select the program. A variable that only one operating
system sets can do this with `${VAR:-default}`. Which variable is not known yet. If the
launcher loses its execute permission on macOS, start it with `/bin/sh` in a separate variant
for macOS.

## Alternatives

- **SessionStart hook that downloads uv into `${CLAUDE_PLUGIN_DATA}`.** The
  [plugin components page](https://code.claude.com/docs/en/plugins/components) shows this
  pattern. Not selected: the hook also needs one command for each operating system. The server
  must also wait for the hook.
- **Ship uv inside the plugin.** Not selected: the plugin then holds a uv archive for each
  platform. The archive for Linux x86-64 has 26 MB. The repository grows with each version of uv.
- **Ask the user to install uv (today).** Spec #92 removes this install.

## Consequences

- The build ticket must build `beancount-start.exe` from source in the CI. It must not commit a
  binary that nobody can check.
- The uv version and the checksums are pinned in the launcher. A new version of uv needs a change
  of the launcher.
- uv keeps its Python and its cache in the default folders of the user. The build ticket decides
  whether `UV_PYTHON_INSTALL_DIR` and `UV_CACHE_DIR` move them into `${CLAUDE_PLUGIN_DATA}`.
- The first start needs internet access to github.com and to the sources of Python and the
  packages. This is the same as today.

## Result of the test

<!-- The developer fills in this section after the test protocol. -->

## Sources

- Prototype: branch `proto/2026-12-12-uv-launcher`.
- The links in the sections R1 to R5, read on 2026-12-12.
