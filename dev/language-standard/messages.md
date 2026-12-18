# Language standard: Error messages

This file is a module of the language standard. Read the core rules in
[`dev/language-standard.md`](../language-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

## 8. Error messages

An error occurs when the system cannot do an action. When an error occurs, you must tell the user.
Tell what went wrong and what the user can do.

### Types of errors

| ID | Type | Example | Pattern |
| --- | --- | --- | --- |
| **E-1** | Primary error. It stops the task, and the page cannot show. | No permission (403), page not found (404), resource deleted (410). | Error page (E-15). |
| **E-2** | Secondary error. It stops the task, but the page can show. | A service does not respond (504). | Error banner (E-16). The page reloads and keeps all data. |
| **E-3** | Validation error. The input does not have the expected format. | Empty field, "@" missing in an email address, no option selected. | Validation pattern (E-17). The page keeps all data. |
| **E-4** | Unrelated error (warning). It does not stop the current task. | An integration in a different part of the product does not work. | Error warning (E-18). |

- **E-5** Do not show only an error code. Tell what the code means in plain language.

### Language of error messages

- **E-6** Write a message that is clear, specific, constructive and neutral. Use plain language.
  Write for a reading level of school grade 9 or lower.
- **E-7** Be short. Many users read only the first line. Do not use "oops", "uh-oh", "please" or
  "something went wrong". Correct: "We could not save your dashboard". Incorrect: "Uh-oh, the
  integration failed to install".
- **E-8** Be clear. Tell exactly what went wrong. Do not use "forbidden", "illegal",
  "prohibited", "you forgot", "valid" or "invalid". Correct: "Your password must have at least 8
  characters". Incorrect: "Invalid input", "Syntax error", "Request failed".
- **E-9** Do not blame the user. Do not write "You did not…", "You failed to…", "Because you…".
  Give actions: "You can try again." "You can contact your administrator." "You can read the
  documentation."
- **E-10** Do not apologize. Exception: a product error or an outage that is clearly the fault of
  the product. Correct: "Sorry, the service is down. Our team is working to repair it. Check the
  status page for updates." Incorrect: "Sorry, you did not enter an email address."
- **E-11** Use the active voice. Call the user "you". Call the product team "we". Tell clearly who
  must do what. Exception: in a chat answer, Claude says "ich", never "wir" (CH-1). E-10 stays the
  only case for "Entschuldigung" (CH-1, W-32).

### Structure of an error message

- **E-12** The problem. One short line. Tell what went wrong. Do not give variable names or error
  codes here. Correct: "We could not save your dashboard". Incorrect: "Sorry, data not saved".
- **E-13** The cause. Optional. Give more context only if it helps. Do not repeat the problem. Give
  an error code only if it helps the user. Correct: "Our cloud service is not available at the
  moment." Incorrect: "Gateway timeout 504."
- **E-14** The recommendation. If the user can repair the problem, tell how. If not, tell whom to
  contact. Tell if the problem is probably temporary. Correct: "This is probably a temporary
  problem. Wait for 1 minute and try again. If this occurs again, contact your administrator."
  Incorrect: "Try again later."

### Error patterns

- **E-15** Error page. Use an empty-state layout with the problem as title. Send the user to this
  page when the expected page cannot show. Use it only for E-1. Layout, centered from top to
  bottom: an optional illustration, the title (the problem), the body (cause and recommendation,
  with a contact link if applicable), a primary button to the start page, and under it an empty
  button with a back arrow: "Go back". Error pages stop the task. Use them only when no other
  pattern is possible.
  Variant: when the start page has the same error, or the app cannot render, the error page has
  no button to the start page and no button "Go back". It keeps the frame and the page header. It
  has one button only when the button can help, for example "Seite neu laden".
- **E-16** Error banner. Use a callout in the danger color with a warning icon at the top of the
  page. The title is the problem (E-12). The body gives the cause (E-13) and the recommendation
  (E-14). If there is a clear action, add a button in the danger color under the body, for example
  "Try again". Use it only for E-2.
- **E-17** Validation errors. Use it only for E-3. Do these four steps:
  1. Show a summary in a callout in the danger color with a warning icon. Tell the user that
     there are errors to repair. List all errors. Title example: "You must fix the following".
  2. Make each item in the summary a link to its field.
  3. Mark each incorrect field in the error style: the label in the danger color, a warning icon
     at the right end of the field, and a line in the danger color at the bottom of the field.
  4. Show the error text in the danger color directly under each field. The text must be the same
     as in the summary.
- **E-18** Error warning. Use a toast in the danger color with a warning icon. The title tells what
  went wrong. The body gives more context and, if possible, a link to the location where the user
  can repair it. Example: title "Chat integration error", body "You will not get notifications
  until the integration works again. Check the integration settings." Use it only for E-4.
- **E-19** After an automatic sign-out (401), do not show an error page. Send the user to the
  sign-in page at once. Tell the reason in an error banner (E-16).

### Warnings that are not errors

- **E-20** Warning callout. Use it for a fact that needs attention but is not an error, for
  example a forecast balance below zero. E-4 and E-18 are for errors. E-20 is for a fact of the
  book. Nothing stopped, and the page shows all data. Use a callout
  in the warning color with the warning icon, under the page header. The title is the fact with
  its value and its date: "Kontostand sinkt im März 2027 auf −312 €". The body gives the cause and the
  recommendation (E-13, E-14). Give one link at maximum, with a verb and a noun (CR-2, A-4). Do not
  use the danger color. Do not use a toast.
  - Alternative for a fact that belongs to one row of a table: show it in that row, as a badge in
    the warning color with the warning icon and a text, for example "Über Budget". A tooltip on
    the badge tells the next step (HS-3, H-5). The badge can get the keyboard focus. Then the page
    has no warning callout for this fact. A group row can show the count: "2 über Budget".
- **E-20a** Warning badge at page level. A form of E-20 that takes less space than the callout,
  for example for a low balance in the forecast of the Jahresbericht (spec #135, V6). Put it at
  the place of the callout, under the page header, as one row that wraps (`EuiFlexGroup` with
  `gutterSize="s"`, `alignItems="center"` and `wrap`). The row has, from left to right:
  1. An `EuiBadge` with `color="warning"` and `iconType="warning"`. The badge text is the title of
     E-20: the fact with its value and its date, "Kontostand sinkt im März 2027 auf −312 €".
  2. The cause and the recommendation (E-13, E-14) as small visible text (`EuiText` with
     `size="xs"` and `color="subdued"`). Do not put them only in a tooltip (HS-3).
  3. One link at maximum, with a verb and a noun (CR-2, A-4): "Kommende Zahlungen ansehen".

  Do not use the danger color. Do not show the callout of E-20 for the same fact.

### Examples by error code

Use these texts as models. Translate them into the UI language.

| Code | Meaning | Pattern | Title | Body |
| --- | --- | --- | --- | --- |
| 400 | The input is not complete or has the wrong format. | E-17 | You must fix the following | Your email must contain an @ character. The date you registered must be in the past. |
| 403 | The user has no permission. | E-15 | You can't access this page | You don't have permission. If you think this is a mistake, contact your administrator: (contact link). |
| 404 | The page is missing: incorrect URL or broken link. | E-15 | We can't find the page you're looking for | If you entered the URL, make sure that it is correct. If you selected a link, tell your administrator that the link is broken: (contact link). |
| 408 | The server did not answer in time. | E-15 | The page took too long to load | This is probably temporary. Wait 1 minute and try again. If this occurs again, contact your administrator: (contact link). |
| 410 | The page was deleted. | E-15 | This page was permanently deleted | You can go back, or go to the start page. |
| 429 | Too many actions in a short time. | E-15 | We temporarily limited what you can do | The limit is 30 actions per minute for each user. Wait 1 minute and then try again. If this occurs again, contact your administrator: (contact link). |
| 500 | The application stopped for an unknown reason. An apology is permitted. | E-15 | Sorry, there's a problem with the application | We don't know what went wrong. If this occurs again, contact your administrator: (contact link). Give the error code: (code). |
| 502 | A different system answered, but the action did not complete. | E-16 | We could not save your data to (system) | We don't know what went wrong. You can try again. If this occurs again, contact your administrator: (contact link). |
| 503 | The server is overloaded or in maintenance. An apology is permitted. | E-15 | Sorry, there's a problem with the application | It might be busy. Wait 1 minute and try again. If this occurs again, contact your administrator: (contact link). |
| 504 | A different system did not answer in time. | E-16 | We could not save your data to (system) | (System) took too long to respond. It might be busy. Wait 1 minute and try again. If this occurs again, contact your administrator: (contact link). |
| 507 | The storage is full. | E-16 | We could not save your dashboard | Your storage is full. You can delete some data and try again. Or contact your administrator to get more storage: (contact link). |
