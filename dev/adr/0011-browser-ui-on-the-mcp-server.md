# ADR 0011: The browser page and the chat use the same MCP tools of one process

Status: accepted, 2026-12-12

## Context

The app "Haushaltsbuch" of `plugin/ui` ([ADR 0073](0073-report-in-plugin-ui.md)) shows demo data,
or a local book through an export file that a developer writes. The end user cannot open it. The
developer asked in spec #71 to open the views of `plugin/ui` in the browser with the data of the
book.

The developer set the priority (Q23): the UI will change much. This spec lays the base
architecture, so that later changes can build on it reliably.

UI class: K2. The pages exist. The spec adds the states of the page and the data of the book.

## Decision

Two equal entry points use one contract. The Claude desktop app calls the MCP tools of
`beancount-mcp` over stdio. The browser page calls the same tools of the same process over HTTP on
`127.0.0.1`. The diagrams are [`architecture.html`](../architecture.html),
[`architecture-interfaces.html`](../architecture-interfaces.html) and the files
`dev/sequence-*.html`.

### Interfaces

| # | Interface | Contract |
| --- | --- | --- |
| I1 | MCP tools | The name, the arguments and the typed result of each tool. The one contract for both entry points. |
| I2 | Claude login | Only the Claude desktop app holds it. The plugin never sees it. |
| I3 | Claude tasks | The browser page stores a task, Claude runs it in the chat. Planned (Q15). |
| I4 | Book | Each write: write lock, bean-check, one commit in the history of the book. Each undo: `revert`. |

### Layers

| # | Layer | Place | Rule |
| --- | --- | --- | --- |
| L1 | Book | `plugin/mcp/beancount_mcp/ledger.py` | I4. No change. |
| L2 | Tools | `plugin/mcp/beancount_mcp/server.py` | A tool that the page reads returns a Pydantic model. The result holds data of the book, not the form of a page. A new page adds a tool or a field and changes no existing field (Q24). |
| L3 | Entry points | stdio, and `plugin/mcp/beancount_mcp/webui.py` for HTTP | One process (Q12). HTTP gives only the tools of an allowlist (Q25). |
| L4 | Client | `plugin/ui/src/api/` | One function `callTool(name, args)`. A script generates the TypeScript types from the result schemas of the tools (Q24). |
| L5 | Data layer | `plugin/ui/src/data/` | The interface `DataSource` with an HTTP and a demo implementation. One hook gives each page the data, the states and the reload (Q26). |
| L6 | Pages | `plugin/ui/src/app/`, `report/`, `list/` | A page calls only L5. It has no `fetch` and no tool name. This layer changes with the UI. |

### Decisions of the grilling

| # | Decision | Rules |
| --- | --- | --- |
| Q1 | The UI runs in the browser, not as an MCP App in the Claude desktop app. | — |
| Q2 | The existing MCP server gives the data. | — |
| Q4 | UI class K2. | `classify.md` |
| Q5 | The browser page and the chat are two equal entry points on the same data source. Each feature is in both. `/beancount:report` opens the page. | B-1 |
| Q6 | A live local server, not a static export. | REF-L1, REF-L2 |
| Q7 | The target has create, read, change and delete. This spec builds the reading part. Each group of write actions gets its own later spec, with the XSRF check. | CR-11, FL-1, REF-L3 |
| Q8 | The lists show only what the book has. Transactions: `!` gives "Offen", `*` gives "Gebucht". Category: the short account name, "Mehrere Kategorien" for more than 2 postings. Rules: the columns "Muster", "Art", "Kategorie" and the status "Fehler". | F-12, PG-11, HS-3 |
| Q9 | `DetailFlyout` keeps the tab "Übersicht" and loses the tab "Verlauf". | PT-8 |
| Q10 | The built page is in git as package data of `beancount_mcp` (`plugin/mcp/beancount_mcp/webui/`). `tools/check.sh` fails when the build is older than the sources. | REF-L2 |
| Q11 | The page calls the same MCP tools over Streamable HTTP. | PT-0 |
| Q12 | The HTTP endpoint is in the MCP process that the Claude desktop app starts. When the process stops, the page shows an error banner. | E-16 |
| Q13 | `/beancount:report` opens the page "Bericht". The HTML format of the report goes. Excel stays. The balance sheet and the income statement are then only in the Excel workbook. | Q5 |
| Q14 | `/beancount:init` recommends the browser page in place of `uvx fava`. The guide for Fava stays. | Q5 |
| Q15 | A route from the browser to Claude uses a task inbox (I3), with a prompt to copy as the fallback. The first spec that needs it builds it. | ST-2 |
| Q16 | One spike ticket tests MCP sampling in the Claude desktop app. | — |
| Q17 | No key of the Anthropic Console in the plugin. | — |
| Q18 | The export logic of `tools/export_report_ui.py` moves into `beancount_mcp` as the read tool `report_book`. The default bank account is the Assets account with the most transactions of the year. | PT-0 |
| Q19 | The tool `open_ui` starts the HTTP endpoint on the first call, on a free port of `127.0.0.1`, opens the browser and returns the URL. No command `/beancount:ui`. | REF-L1 |
| Q20 | The page calls `book_version` each 5 seconds while its tab is visible, and loads its data again after a change. No toast. | ST-7, REF-L2 |
| Q21 | States: a skeleton for the first load. An error state under the page header when the first load fails, with a text for each kind of error. An error banner at the top of the page when the server stops. The page keeps the last data, and the banner shows only while the page shows data. | ST-4, E-15, E-16 |
| Q22 | The URL has a token for one use. The server changes it into a session cookie. The server checks Host and Origin. | REF-L1, REF-L3 |
| Q23 | The base architecture has priority. The parts of L6 are built once, thin. | — |
| Q24 to Q26 | See the table of layers. | PT-0 |
| Q27 | The prototype checks the base with the list "Regeln", not variants of the UI. | — |
| Q28 | `tools/check.sh` checks the base: the generated types match the schemas, no page has `fetch`, each allowed tool answers over HTTP on a Testbuch, a foreign `Origin` is refused. | — |
| Q29 | The first code tickets build the base with the list "Regeln" from end to end. Each other page is blocked by them. | `develop/spec.md` |
| Q30 | The coordinator builds the shipped page one time for each spec, in step 12 of `develop`. A ticket session does not commit the build. `tools/check.sh --page` checks the build. | Q10 |
| Q31 | The error state keeps the frame and the page header. It has the button "Seite neu laden" only when the tool gives an error, and no button when the server gives no answer. Rule E-15 gets this variant. | E-15 |

Q3 of the placeholder spec decided only that this is a separate spec.

## Alternatives

- **A static export** (as `generate_report`, and as `local.json` today): no server and no token.
  Not selected: the page does not stay current, and it can never write (Q5, Q6).
- **One JSON endpoint for each view** (`/api/rules`): a second contract next to the tools. Not
  selected: each feature must be in both entry points (Q5, Q11).
- **A separate server process** that lives after the Claude desktop app closes: not selected. It
  needs its own start and stop, and two processes write one book (Q12).
- **MCP sampling for actions that need Claude:** the support in the Claude desktop app is not
  verified. A spike ticket tests it (Q16). **A key of the Anthropic Console:** a second secret and
  a second bill. Not selected (Q17). **The Claude Code CLI:** the users of the desktop app do not
  have it. The sequence diagrams of the options are in the run folder,
  `architecture-decision.html`.
- **The build of the page in a release step:** the plugin installs from the repository, and the
  end user has no Node.js. Not selected (Q10).
- **A push from the server (server-sent events) for a change of the book:** not selected. A poll
  each 5 seconds is enough and needs no open connection (Q20).

## Consequences

- Each of the tools returned text until now. A tool that the page reads gets a typed result. The
  text for Claude is then the JSON of the result.
- A new page of the UI needs: a tool or a field (L2), the generated types (L4), a method of
  `DataSource` (L5). It needs no new code for the states, the reload or the protection.
- The prototype showed these facts. The tickets handle them:
  - uvicorn writes its access log to stdout by default. stdout is the stdio transport. The
    endpoint starts without an access log.
  - EUI loads each icon with its own request. An icon of a state that shows without a server
    goes into the bundle.
  - The build of `plugin/ui` has more than 500 files, most of them icons. The ticket for Q10
    decides on one chunk for the icons.
  - The cookies of `127.0.0.1` are shared between ports. The name of the session cookie has the
    port.
  - The messages of the tools are English. A tool gives structured data for each problem that the
    page shows. The page writes the German text.
- The HTTP endpoint and the stdio transport run in one event loop. One tool call runs at a time.
  The page waits while Claude runs a long tool.
- Not tested: the Claude desktop app as the stdio client, and Windows. The developer tests both
  before the release of the plugin.
- Note of ticket #433 (spec #425): each response of the endpoint has the headers
  `Content-Security-Policy`, `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`. No
  other page can show the page in a frame. The policy allows the scripts and the tool calls of the
  same origin only. It allows inline styles, because EUI and Emotion add style elements. The
  values are in `SECURITY_HEADERS` of `plugin/mcp/beancount_mcp/webui.py`.
- No conflict with the design standard or the language standard. ST-2 "Action only in the chat"
  covers the empty states without a button.
- Gap in the standards: no rule tells what a page does when its data source stops or its data is
  old. The first ticket adds the rule from Q20 and Q21 to `dev/design-standard/status.md`.

## Sources

- Prototype and run folder: branch `claude/jolly-hopper-iruxzj`, folder
  `dev/design/runs/2026-12-11-ui-in-browser/` (`plan.md`, `research.md`, `review.md`, `probe/`,
  `proto/`). The prototype code has the comment "PROTOTYPE" in each file.
- References: REF-L1 and REF-L2 (Fava), REF-L3 (Jupyter Server) in
  [`dev/design/references.md`](../design/references.md).
- MCP Python SDK 1.30.0: `FastMCP.streamable_http_app()`, `TransportSecuritySettings`, structured
  tool results. Probe: `probe/server.py` and `probe/client.py` of the run folder.
