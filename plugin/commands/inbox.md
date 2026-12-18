---
description: Run the messages that you wrote for Claude on the pages of the app, for example a goal or an answer on a draft of a plan.
---

Run the open tasks of the book. A task is a message that the user wrote on a page of the app, on
a draft of a plan. The page has no model: you answer here, and your answer shows on the page.

1. Call `list_claude_tasks`. Without an open task, tell the user that no message waits, and stop.
2. Run the tasks in the order of the list. For each task:
   1. Call `start_claude_task(task_id)`. The page then shows "Claude antwortet…".
   2. Call `get_plan_draft(draft_id)` and read the chat of the draft. The last message of the
      user is the task. The earlier messages are your questions and the answers of the user.
   3. Decide: do you have each fact that the plan needs? For a goal about debts, follow the
      skill `debt-plan`. For each other goal, read its section "A goal that is not about debts":
      the plugin has a guided plan only for debts, and your answer tells this.
      - A fact is missing: call `ask_plan_question` with one question and at most 3 answers, the
        answer that you recommend first. Ask only one question for each task.
      - Each fact is there: calculate the plan with a tool, not in your head, and call
        `save_plan_proposal` with the `draft_id` of the task.
      - A tool refuses your call: read its message, repair the cause and call it again.
   4. Call `complete_claude_task(task_id)`.
3. Tell the user in one or two sentences what you stored for each draft: a question or a
   proposal. Write it in the language of the user's message (CH-6). When the language is not
   clear, write German (Austria). Tell the user to go back to the page of the draft and to read it
   there.

Rules:

- Write each question and each answer text in German (Austria), in the "du" form.
- Do not ask the question in the chat. The user answers on the page, and the answer comes as a
  new task.
- Do not change the book in this command. A proposal is a draft. Only an approval of the user
  makes a plan the budget. One exception: the skill `debt-plan` writes the interest rate and the
  minimum payment of a debt with `set_debt_data`, after the user confirmed the preview on the
  page.
- If more than one draft has an open task, run each task with the chat of its own draft.

Write each answer to the user with the rules of the skill `beancount-voice`.
