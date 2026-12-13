# ADR 0011: MCP sampling in the Claude desktop app

Status: proposed, 2026-12-13. Spec #71, decision Q16. Ticket #150.

## Context

[ADR 0010](0010-browser-ui-on-the-mcp-server.md) plans interface I3: an action of the browser page
that needs Claude, for example "read a receipt". The plugin has no Claude login (I2). Decision Q15
selects a task inbox as the executor behind I3: the page stores a task, and the end user starts
it with one command in the chat.

Option C is a different executor: MCP sampling. The MCP server sends the request
`sampling/createMessage` to the Claude desktop app. The app calls the model with the login of
the end user and returns the answer. The end user then needs no command in the chat.

Decision Q16 of spec #71 asks for a test (spike) first, not a build. This ADR records the
research, the test server, the test protocol and the decision rule. The developer runs the test
protocol in the Claude desktop app on macOS and on Windows. A cloud agent cannot do this.

UI class: K0. The behaviour of the plugin stays the same. No file of `plugin/` changes.

## Research

The research was done on 2026-12-13. Each answer gives its sources. "Inference" marks a
conclusion that no source states. The sources are also in
[`dev/design/references.md`](../design/references.md#mcp-sampling) (REF-S1 to REF-S7).

### R1. How does a client declare sampling?

- Revisions 2025-06-18 and 2025-11-25 of the MCP specification: "Clients that support sampling
  MUST declare the `sampling` capability during initialization"
  ([sampling, 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/client/sampling)).
- Revision 2025-11-25 adds the sub-capabilities `sampling.tools` and `sampling.context` (the
  same page, "Capabilities").
- "Both parties MUST ... Only use capabilities that were successfully negotiated"
  ([lifecycle, 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)).
  Inference: a server must not send a sampling request to a client that did not declare the
  capability.
- Revision 2026-07-28 has no `initialize`. A client declares `sampling` "in
  `_meta.io.modelcontextprotocol/clientCapabilities` on each request"
  ([sampling, 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/client/sampling)).

### R2. Is a human in the loop?

The specification recommends it and does not require it. "There SHOULD always be a human in the
loop with the ability to deny sampling requests." The client should let the user see and edit
the prompt and review the answer. The text is the same in the revisions 2025-06-18, 2025-11-25
and 2026-07-28 (sampling pages of R1). When the user rejects the request, the client returns the
error code `-1`, "User rejected sampling request" (revision 2025-11-25).

Which error a client returns for a method that it does not support: no source found. Places
searched: the sampling pages of the three revisions, the pages `basic/lifecycle` and `basic` of
revision 2025-11-25.

### R3. Who selects the model?

The client. The server can send `modelPreferences` with hints and priorities. "Hints are
advisory—clients make final model selection" (sampling pages of R1). Inference: the plugin
cannot make sure that a model with image input answers.

### R4. Can a sampling message hold an image?

Yes, in the three revisions: a content block of the type `image` with the base64 `data` and the
`mimeType` (sampling pages of R1). Inference: whether a client accepts the image is a property
of the client.

### R5. Does the specification keep sampling?

No. Revision 2026-07-28, the latest revision on 2026-12-13, deprecates it.

- "The Sampling feature is deprecated as of protocol version `2026-07-28` (SEP-2577) ... New
  implementations SHOULD NOT adopt it; existing implementations SHOULD migrate to integrating
  directly with LLM provider APIs"
  ([sampling, 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/client/sampling)).
- The earliest removal is the "first revision released on or after 2027-07-28". The migration
  path is "Integrate directly with LLM provider APIs"
  ([deprecated features](https://modelcontextprotocol.io/specification/2026-07-28/deprecated)).
- The features "remain fully functional during the deprecation window"
  ([changelog, 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog)).
- The same changelog: the pattern "Multi Round-Trip Requests" replaces "the previous approach of
  sending server-initiated requests, such as `roots/list`, `sampling/createMessage`, or
  `elicitation/create`". The server returns an `InputRequiredResult` as the result of a request
  of the client.
- Inference: from revision 2026-07-28 on, a server can ask for a model answer only while it
  answers a request of the client. A click in the browser page is not a request of the Claude
  desktop app. Option C needs a sampling request that starts from a click in the browser page.
  Revision 2026-07-28 has no such request.
- Inference: the migration path of the specification needs a key of the model provider.
  Decision Q17 of spec #71 excludes it.

### R6. Do the Claude desktop app, Cowork and Claude Code support sampling?

No source says yes.

- The feature matrix of the MCP clients moved. `modelcontextprotocol.io/clients` redirects to the
  introduction. The new [client matrix](https://modelcontextprotocol.io/extensions/client-matrix)
  has rows for "Claude (web)", "Claude Desktop" and "Claude Code". It has no column for sampling.
  It shows no date.
- The [MCP page of Claude Code](https://code.claude.com/docs/en/mcp) does not have the words
  "sampling" or "createMessage". It names two requests of a server that Claude Code serves:
  `elicitation/create` and `roots/list`. Inference: Claude Code does not serve
  `sampling/createMessage`.
- The pages [Claude Code desktop](https://code.claude.com/docs/en/desktop) and
  [configuration of Claude Desktop](https://claude.com/docs/third-party/claude-desktop/configuration)
  do not have the word "sampling".
- [anthropics/claude-code#1785](https://github.com/anthropics/claude-code/issues/1785), "Support
  for MCP Sampling", is open since 2025-06-08. A collaborator answered on 2025-06-09: "We're
  looking into this!" A user quotes the error "session does not support sampling" (2025-07-14).
  A user writes on 2026-07-12 that the deprecation makes more adoption unlikely.
- [anthropics/claude-code#31893](https://github.com/anthropics/claude-code/issues/31893), a list
  of gaps to the MCP specification with sampling, closed as "not planned" on 2026-04-04.
- Not searched in full: support.claude.com, docs.claude.com, the discussions of
  `modelcontextprotocol`.

### R7. How does a developer add a local server to the Claude desktop app?

- Menu: **Settings**, tab **Developer**, **Edit Config**. The file is
  `~/Library/Application Support/Claude/claude_desktop_config.json` on macOS and
  `%APPDATA%\Claude\claude_desktop_config.json` on Windows. Restart the app after a change. The
  logs are in `~/Library/Logs/Claude` and `%APPDATA%\Claude\logs`: `mcp.log` and
  `mcp-server-<name>.log`
  ([connect local servers](https://modelcontextprotocol.io/docs/develop/connect-local-servers)).
- A Cowork session that runs on the computer of the user can use a server of
  `claude_desktop_config.json`. A Cowork session in the cloud cannot
  ([custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)).
  A second article lists local MCP servers as available to a cloud session while the desktop app
  is open and connected
  ([Cowork in the cloud](https://support.claude.com/en/articles/15811196-what-to-expect-with-claude-cowork-in-the-cloud)).
  The test protocol records where the session runs.

### R8. How does a server send the request with the Python SDK?

Package `mcp` 1.30.0, the version that `plugin/` installs today
([python-sdk v1.30.0](https://github.com/modelcontextprotocol/python-sdk/tree/v1.30.0),
`docs/server.md`, `src/mcp/server/session.py`, `src/mcp/shared/exceptions.py`).

- A tool calls `await ctx.session.create_message(messages=[...], max_tokens=...)`.
- `ctx.session.client_params.capabilities.sampling` is `None` when the client did not declare
  the capability.
- An error answer of the client raises `McpError` with `error.code` and `error.message`.
- The client of the SDK without a sampling callback answers "Sampling not supported".
- The SDK 1.30.0 sends the request as a request of the server (the revisions before 2026-07-28).

## Test server

`tools/proto_sampling_server.py` is a separate MCP server with the name `sampling-probe`. It is
not a part of `beancount_mcp`. It reads no book and writes no file. Start:

```bash
uv run --project plugin python tools/proto_sampling_server.py
```

| Tool | Function |
| --- | --- |
| `sampling_probe` | Reports the client and its declared capabilities. Sends one sampling request with the text "Reply with the one word: pong". Reports the answer or the error. |
| `sampling_probe_image` | The same, with a generated PNG that shows "SUMME 12,34 EUR". The question asks for the amount. The expected answer is "12,34". |

Both tools have two optional arguments. `send_without_capability` (default: false) sends the
request also to a client that did not declare `sampling`. `timeout_seconds` (default: 120) ends
the wait for the answer.

The result of a tool is a JSON object:

| Field | Content |
| --- | --- |
| `client` | The name and the version of the client. |
| `protocol_version` | The revision of the protocol that the client asked for. |
| `capabilities` | The capabilities that the client declared. |
| `sampling_declared` | `true` when `capabilities` has `sampling`. |
| `request.prompt`, `request.content_type` | The question of the request, and `text` or `image`. |
| `request.status` | `answer`, `error`, `timeout` or `not_sent`. |
| `request.reason` | For the status `not_sent`. |
| `request.model`, `request.answer`, `request.stop_reason` | For the status `answer`. |
| `request.error_code` | For the status `error`, when the client answered with an error. |
| `request.error_message` | For the status `error` and the status `timeout`. |
| `request.seconds` | The time from the request to the answer or the error. |
| `request.expected_answer` | Only `sampling_probe_image`: "12,34". |

`tests/test_proto_sampling_server.py` runs the server against a fake client: with a sampling
callback (answer, rejection by the user, no answer) and without one (`not_sent`, and the error
with `send_without_capability`). One test starts the server over stdio with the command above.
The hand check of this command in the cloud container gave the status `not_sent`.

Limits of the test server:

- Each tool sends its sampling request while it answers a tool call of the client. It does not
  test a request that starts from a click in the browser page (R5).
- It sends no `modelPreferences` and no tools.
- `send_without_capability` sends a request that the specification does not allow (R1). Use it
  only for step 13 of the test protocol.
- `sampling_probe_image` sends the image and the question as two messages of the user. A list of
  content blocks in one message needs revision 2025-11-25.
- A result from a cloud session says nothing about the Claude desktop app. In the cloud
  container, only the fake client ran.

## Test protocol

Run the protocol once on macOS and once on Windows. The computer needs the Claude desktop app,
git and uv. Each run has 2 cases: a chat and a Cowork session. Each case has 2 probes. Write each
result into the table in "Result of the test".

1. Get the repository with the spec branch:
   `git clone https://github.com/b0r1sp/beancount-plugin.git`, then
   `git -C beancount-plugin checkout spec/71-open-ui-in-browser`. After the merge of the spec PR,
   use `main`.
2. Find the full path of the folder `beancount-plugin` and the full path of uv. macOS, in
   Terminal: `pwd` in the folder, and `which uv`. Windows, in PowerShell: `Get-Location` in the
   folder, and `(Get-Command uv).Source`.
3. Check the server outside the app: run
   `uv run --project plugin python tools/proto_sampling_server.py` in the folder. The first run
   installs the packages. Then the command prints nothing and waits. Stop it with Ctrl+C.
4. Open the Claude desktop app. Record its version.
5. Select **Settings**, then the tab **Developer**, then **Edit Config**. The file
   `claude_desktop_config.json` opens (R7).
6. Add the server to the key `mcpServers`. Replace `<uv>` and `<repo>` with the paths of step 2.
   On Windows, write each `\` of a path as `\\`.

   ```json
   {
     "mcpServers": {
       "sampling-probe": {
         "command": "<uv>",
         "args": ["run", "--project", "<repo>/plugin", "python", "<repo>/tools/proto_sampling_server.py"]
       }
     }
   }
   ```

7. Save the file. Quit the Claude desktop app fully and start it again.
8. Select **Settings**, then **Developer**. Record the state of the server `sampling-probe`. If
   it shows an error, copy the content of `mcp-server-sampling-probe.log` (R7) and stop.
9. Case "chat": start a new chat. Type: `Call the tool sampling_probe and show me the full
   result.`
10. Allow the tool call. Record each prompt that the app shows after it: the text, and whether
    it shows the request "Reply with the one word: pong" before the model answers.
11. Copy the JSON result into your notes. Fill in the row of the table: `sampling_declared`,
    the prompt of step 10, `request.status`, `request.answer` or `request.error_message` or
    `request.reason`,
    `request.model`, `request.seconds`.
12. Type: `Call the tool sampling_probe_image and show me the full result.` Do steps 10 and 11
    for this probe. The answer is correct when it has "12,34".
13. Only if `sampling_declared` is `false`: type `Call the tool sampling_probe with
    send_without_capability true and show me the full result.` Record `request.status` and
    `request.error_message` in the column "Notes".
14. Case "Cowork": start a new Cowork task. Record where the task runs: on this computer or in
    the cloud (R7). Record whether the task has the tool `sampling_probe`. If it does not, write
    "no tool" into both rows of the case and go to step 16.
15. Do steps 9 to 13 in the Cowork task.
16. Remove the entry `sampling-probe` from `claude_desktop_config.json`. Start the app again.
17. Give the filled table and your notes to the coordinator session of spec #71.

## Decision (proposed)

This section replaces "Decision" of the ADR template until the test is done.

The task inbox stays the executor behind interface I3 (Q15). The test result can change this
only with all three conditions of the rule.

Decision rule. Option C replaces the task inbox as the executor behind I3 only when each of
these conditions is true:

1. Each of the 8 rows of the results table has the status `answer`, and each row of
   `sampling_probe_image` has the answer "12,34".
2. In each row, the app shows a prompt that lets the end user deny the request (R2). Without it,
   a click in the browser page uses the Claude login of the end user without a yes in the app.
3. A source of Anthropic says that the Claude desktop app keeps sampling after the removal from
   the specification, and that it serves a sampling request that starts outside a tool call (R5).

Option C does not replace the task inbox in each other case:

- One row has the status `not_sent`, `error`, `timeout` or "no tool": the route does not work
  for each end user. Both entry points must work on macOS and on Windows.
- Conditions 1 and 2 are true and condition 3 is not: the route works today, and the
  specification can remove it from 2027-07-28 on (R5). A later spec can add sampling as a
  shortcut for a task that Claude starts in the chat. It must keep the task inbox as the
  executor.

The research gives the expected result before the test: no source says that the Claude desktop
app declares `sampling` (R6). This is an inference until the developer runs the protocol.

## Alternatives

- **No test, decide from the research.** The research finds no support and a deprecation. Not
  selected: decision Q16 asks for a test, and only a test shows what the app does.
- **A sampling call in `beancount_mcp` behind a flag.** Not selected: the ticket excludes a
  change of `plugin/`. A separate server keeps the test away from the book of a user.
- **A key of the Anthropic Console**, the migration path of the specification (R5). Decision Q17
  excludes it.

## Consequences

- `tools/proto_sampling_server.py` and its test stay in the repository until the developer
  filled in the result. The ADR that accepts or rejects option C removes them or keeps them.
- The package `mcp` 2.x and revision 2026-07-28 change how a server sends the request (R5, R8).
  The test server works with `mcp` 1.30.0. A change of the `mcp` version of `plugin/` can break
  it. The test `test_proto_sampling_server.py` then fails.
- The first spec that builds I3 reads the result of this ADR before it selects the executor.

## Result of the test

<!-- The developer fills in this section after the test protocol. -->

Version of the Claude desktop app, macOS:

Version of the Claude desktop app, Windows:

| # | System | Case | Probe | `sampling_declared` | Prompt of the app | `request.status` | Answer or error | Model | Seconds | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | macOS | Chat | `sampling_probe` | | | | | | | |
| 2 | macOS | Chat | `sampling_probe_image` | | | | | | | |
| 3 | macOS | Cowork | `sampling_probe` | | | | | | | |
| 4 | macOS | Cowork | `sampling_probe_image` | | | | | | | |
| 5 | Windows | Chat | `sampling_probe` | | | | | | | |
| 6 | Windows | Chat | `sampling_probe_image` | | | | | | | |
| 7 | Windows | Cowork | `sampling_probe` | | | | | | | |
| 8 | Windows | Cowork | `sampling_probe_image` | | | | | | | |

## Sources

- Test server: `tools/proto_sampling_server.py`, test `tests/test_proto_sampling_server.py`.
- The option C of the design run: branch `claude/jolly-hopper-iruxzj`, file
  `dev/design/runs/2026-12-11-ui-in-browser/architecture-decision.html`, section 5.
- References: REF-S1 to REF-S7 of [`dev/design/references.md`](../design/references.md#mcp-sampling).
- The links in the sections R1 to R8, read on 2026-12-13.
