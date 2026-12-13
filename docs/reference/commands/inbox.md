# /beancount:inbox

## What it does

`/beancount:inbox` lets Claude run the messages that you wrote for it on a draft of a plan.
Claude does not answer in the chat: it stores a question or a proposal on the draft.

## When to reach for it

Type `/beancount:inbox` in the Claude desktop app. Use this after you wrote a goal or an answer on
a draft of a plan. The draft then shows the sentence to send, and the sentence has the command in
it. To make a plan in the chat only, ask Claude in your own words: you do not need this command.

## Prerequisites

- A book. Without a book, Claude tells you to type [`/beancount:init`](init.md).
- A message that waits for Claude. Without one, Claude tells you that no message waits.

## The tasks

Each message that you write on a draft is a **task** for Claude. For each open task, Claude does
these steps:

1. Claude starts the task. The draft shows that Claude works on it.
2. Claude reads the chat of the draft.
3. If a fact is missing, Claude stores one question on the draft, with at most 3 answers. If
   Claude recommends an answer, it is first.
4. If Claude has each fact, Claude stores a proposal on the draft.
5. Claude ends the task.

You answer a question on the draft, not in the chat. Your answer is a new task: type the command
again.

The command does not change the book. A proposal is a draft: it changes no report and no budget.

## It's working if

- Claude tells you in the chat what it stored for each draft: a question or a proposal.
- The draft shows the question of Claude with its answers, or the proposal.
- A second `/beancount:inbox` tells you that no message waits.

## Where it fits

A step of a chain: you write on a draft, Claude answers with this command, you read the answer on
the draft. It runs one time for each message.

Details for the curious (MCP tools): [`list_claude_tasks`](../mcp-tools.md#list_claude_tasks),
[`start_claude_task`](../mcp-tools.md#start_claude_task),
[`ask_plan_question`](../mcp-tools.md#ask_plan_question),
[`save_plan_proposal`](../mcp-tools.md#save_plan_proposal),
[`complete_claude_task`](../mcp-tools.md#complete_claude_task).

Concept: [Location of your data](../../learn.md#location-of-your-data).
