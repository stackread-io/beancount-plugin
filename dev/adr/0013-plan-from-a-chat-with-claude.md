# ADR 0013: A plan comes from a chat with Claude in the page and becomes the budget after an approval

Status: accepted, 2026-12-13. Ticket #182 of spec #134 copied this file from the run folder of
the design run (see [Sources](#sources)).

## Context

Spec #134, UI class K3: the section "Plan" of the app gets the pages "Neuer Plan" and "Aktiver
Plan". The end user writes a goal in own words, for example "Ich will in 2 Jahren schuldenfrei
sein.", gets a plan, compares it with the own numbers and approves it. The approved plan is the
budget and the baseline of the forecast (spec #132).

Facts that limit the design:

- The page in the browser has no model. Spec #71 decided: no API key (Q17), not an MCP App (Q1).
- MCP sampling is deprecated since the MCP specification 2026-07-28, and Claude does not support
  it (REF-M1).
- The link `claude://claude.ai/new?q=<text>` opens the Claude desktop app with a prepared
  prompt (REF-M3).
- No tool of the plugin writes a plan. `add_directives` refuses `custom` entries. The report and
  the forecast read the budget from `custom "plan"` entries.
- The book has no interest rate and no minimum payment of a debt.

## Decision

**Pages and layout (variant C of the prototype).** The pattern is
[PT-14](../design/patterns.md#pt-14-chat-with-claude-in-a-page), "Chat with Claude in a page".

- "Neuer Plan" (`#plan/neu`) shows only the page header and the panel "Chat mit Claude": one
  sentence, a combo box "Beispiel (optional)", the text area "Ziel", the limit of the plan
  and the button "Plan erstellen" (B-3, PG-1, P-2, W-3). A selected example goes into the text
  area, and the end user can change it.
- The first message creates a draft with its own page (`#plan/entwurf/<id>`). The end user can
  have more than one draft. Each draft is a link in the side menu, between "Neuer Plan" and
  "Aktiver Plan" (PT-11).
- The chat is a panel at the top of the page. It is not in a flyout. This replaces D3 of spec
  #134. The panel is an `EuiResizableContainer` with `direction="vertical"` and a fixed
  height: the messages (`EuiCommentList`, own scroll) above, a handle, and the input in a subdued
  area with a line at its upper edge below. Each send action is a text button.
- States of a draft, each with a badge and a text: "Wartet auf Claude" (clock), "Claude
  antwortet" (`EuiLoadingSpinner` and "Claude antwortet…"), "Claude fragt", "Vorschlag liegt
  vor". The page shows a whole message when it is stored: no streaming of text.
- The results show below the chat, and only when a proposal exists: a warning callout if the
  goal is not reachable (E-20, directly under the page header), the facts of the proposal, a line chart of the debts (PT-12,
  D-37), and 3 tabs: "Übersicht", "Kategorien und Monate" (PT-13), "Konten und Schulden"
  (PG-3). This replaces D1, R1 and R2 of spec #134: the numbers of today show with a proposal,
  not at the start.
- "Aktiver Plan" (`#plan/aktiv`) shows the goal, the dates, the same chart and tabs, and the
  action "Freigabe rückgängig machen". Without a plan it shows an empty state with the action
  "Plan erstellen" (ST-1 to ST-3).

**Route to Claude.**

- Each message of the end user is a task for Claude: contract I3 of spec #71 (Q15). This spec
  builds the contract.
- Claude runs a task only in the Claude desktop app. The page shows "Claude antwortet in der
  Claude-App" with "Chat öffnen" (the `claude://` link) and "Nachricht kopieren" (the fallback).
- Claude asks questions before it calculates (grilling of the end user): one question for each
  message, at most 3 numbered answers, the recommended answer first (V-16). The questions and
  the answers are in the chat of the page. Each answer is a new task.

**Calculation.**

- The kind of goal decides. This spec builds the goal "pay off debts by a date" with a skill of
  the plugin. For a different goal, Claude makes a proposal without a skill.
- A tested tool of the plugin does the arithmetic: the payment of each month, the interest and
  the month of the goal. A second tool stores a draft and checks it. Claude does not write
  amounts in free text.
- A goal that the numbers do not reach returns the earliest month and the plan for it.
- A usual month is the average of the last 3 complete months. A category that has a booked
  amount in some of these months and not in each one is outside the sum.

**Storage.**

| Kind of state | Home | Format |
| --- | --- | --- |
| Approved plan, its goal, the data of a debt | The book, file `plan.beancount`; the `open` entry of the debt account | `custom "plan"` entries, one `custom` entry for the goal, metadata `zinssatz:` and `mindestrate:` |
| Drafts, chat, tasks for Claude | A folder `.plugin/` in the book folder, outside the history of the book | One JSON file for each plan, with a Pydantic model |
| State of the user across books | `~/.beancount/config.json` | Owned by specs #37 and #136 |

- One plan is active. An approval is one commit of the book and replaces the plan before it.
  The undo is `revert` of this commit (FL-1).
- A plan applies from the first day of the month after the approval.
- The end user approves in the page ("Plan freigeben") or in the chat. The approval in the page
  is the first write over HTTP: this spec brings the XSRF check (spec #71, Q7 and Q25).

## Alternatives

- Variant A, the chat in a push flyout (D3 of spec #134): not selected. The chat is the primary
  goal of the page and belongs at the top (B-3). A push flyout has no focus trap and no Escape.
- Variant B, two resizable panels after the reference `chat-interface.tsx`: not selected. The
  numbers get a narrow column, and the chat column is mostly empty.
- Prompt cards at the start: not selected. Too prominent. A combo box offers the examples.
- A combo box as the only field for the goal: not selected. Its value is one line and cannot
  be edited.
- An icon button for the send action with the name "Claude" next to it: built and removed
  again by the developer.
- Text that streams into the chat: not possible. A tool stores a whole message.
- The grilling in the Claude desktop app, with the page as a live log: recommended by the
  design run, because it needs one hand-over. The developer selected the grilling in the page.
- MCP sampling, an API key, an MCP App: not possible or against spec #71.
- A draft in the book, scenario files (`docs/research/plan-forecast-variance.md`): not
  selected. A draft in the book changes the forecast and fills the history with chat text.

## Consequences

- New in the plugin: the task contract I3 with a chat command, tools for a draft (store, check,
  list, delete), for the approval and its undo, for the data of a debt and for the arithmetic of
  a debt plan, a skill for debt plans, and the XSRF check of the HTTP entry point.
- The task contract I3 has the states stored, running and done: the page shows the spinner only
  for a running task.
- New in `plugin/ui`: the pages of "Plan", a chat component on `EuiCommentList` and
  `EuiResizableContainer`, drafts in the menu, a signal for a change of the working state (the page asks `book_version` today, and
  a draft is outside the book).
- `TimeChart` needs the year on a month axis for a plan of more than 12 months (D-12), and a
  hue with a contrast of 3:1 for each series (PG-12, D-20). `format.ts` needs a percent function
  and a time function (F-13).
- The build keeps the selected tab and the year of the grid in the URL hash (PG-3) and shows a
  toast after "Entwurf löschen" (ST-6). `review.md` lists these criteria (R1, R3, R7, R8, R14).
- The standards get rows and rules in the first ticket (#182): the IM-1 rows for the
  components of the chat; a new pattern "Chat with Claude in a page" (PT-14); rules for content
  that Claude writes (V-18), for answer buttons of a question (V-17), for a workflow state
  (HS-11), for a percent value (F-15) and for a time of day (F-16); changes of F-10, F-13 and
  D-12 (gaps).
- Blocked by spec #71 (base, `report_book`) for each ticket that reads or writes over HTTP.
- Accepted conflicts and costs:
  - Each answer of the end user needs one step in the Claude desktop app. A grilling of 2
    questions needs 3 hand-overs.
  - The proposal starts from the average of 3 months, not from the budget of today.
- Open for the developer to test: the link `claude://` in the Claude desktop app on macOS and
  Windows.

## Sources

- Prototype and run folder: branch `proto/2026-12-13-plan-with-claude`, folder
  `dev/design/runs/2026-12-13-plan-with-claude/` (`brief.md`, `research.md`, `plan.md`,
  `review.md`, `screenshots/`). Prototype files: `plugin/ui/src/plan/`. Do not copy them.
- References ([`dev/design/references.md`](../design/references.md)): REF-Y8 to REF-Y11, REF-A8,
  REF-O1, REF-C1, REF-M1 to REF-M3, REF-U1 to REF-U5, REF-E10.
