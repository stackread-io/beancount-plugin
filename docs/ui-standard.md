# UI standard for prototypes and designs

This standard is mandatory. It applies to every element of every prototype and every design in
this repository: text, controls, messages, help, tables, charts and page layout.

The reader is an agent (Claude, Codex or a similar tool) or a person. The text uses ASD-STE100
(Simplified Technical English).

## 0. How to use this standard

- Read this standard before you write or change a UI element.
- Apply each rule that is applicable to the element.
- Each rule has an identifier, for example `T-3`. Give the identifier when you refer to a rule in
  a plan, a review or a commit message.
- "Must" and "do not" are mandatory. "Prefer" is the default: do not use the alternative without
  a reason.
- If a rule is in conflict with an explicit instruction from the user, obey the user. Record the
  conflict in the plan.

### Terms

| Term | Meaning in this standard |
| --- | --- |
| UI text | All text that the user can see or hear in the product. This includes labels, titles, messages, help, alt text and accessible names. |
| Label | The short text on or next to a control: a button, a tab, a field, a menu item. |
| Title | The heading of a page, a section, a panel, a dialog, a message or a chart. |
| Description | One or more full sentences under a title or a label. |
| Control | An element that the user can operate: a button, a link, a field, a tab, a switch. |
| Series | One set of values in a chart, with one name in the legend. |
| Panel | A box on a page that holds one chart, one table or one group of content. |
| Callout | A box in the page content that shows a message. |
| Toast | A short message that shows at the edge of the screen for some time. |
| Empty state | The content that shows when an area has no data. It has a title, a description and, if possible, an action. |
| Tooltip | Text that shows when the pointer is on an element or the element has focus. It has no controls. |
| Popover | A small box that opens when the user clicks a control. It closes when the user clicks outside it. |
| Flyout | A panel that opens at the side of the page. It can hold long content. |
| Primary button | The filled button for the main action of a view. |
| Secondary button | A button with a light tint and no fill. |
| Empty button | A button with text only: no fill, no tint and no border. |
| Pattern | A fixed combination of components that solves one frequent design problem. A pattern sets the components, the layout, the flow and the text. |

## 1. Voice

The voice is the character of the UI text. It is the same in all products.

### Conversational: real people talk to real people

- **V-1** Speak to the user directly. Use "you". Do not use possessive words such as "your" more
  than necessary.
- **V-2** Use "I" and "my" only when the user makes a statement as owner of an action. Example:
  a check box "I agree to the terms of use".
- **V-3** Use "we" only for an action that the product team or the product does for the user.
- **V-4** Write as a professional person speaks. Use the active voice.
- **V-5** Write for all users. Many users do not speak the UI language as their first language.
  Do not use complex constructions such as phrasal verbs.
- **V-6** Write what is important to the user. Use the words that the user uses.

### Practical: help the user do the task

- **V-7** Give help when the user needs it. Do not give all information at the same time. Let the
  user find information at the same speed as the user moves through the task.
- **V-8** Each text must have a function. Do not add text as decoration. Help text and
  descriptions are not necessary for each element.
- **V-9** Use action verbs to start an action and to support what the user wants to do.
- **V-10** Do not use a verb or a determiner alone in a button or an action menu. Add the
  noun. Correct: "Save dashboard". Incorrect: "Save". Correct: "this setting". Incorrect: "this".
- **V-11** Use the same term for the same thing. Keep spelling, capitalization, punctuation,
  labels and abbreviations the same everywhere.
- **V-12** Make the text short and easy to scan. Keep it clear. Remove words that have no
  function, for example most adverbs.

### Authentic: make the user trust the product

- **V-13** Help the user continue. When an error occurs, do not blame the user. Tell the user
  what to do.
- **V-14** Recommend the best procedure, but let the user decide. Give sufficient information for
  a decision, and no more.
- **V-15** Do not use jargon or vague statements. Give values or real ranges. Correct: "This
  operation can take up to 5 minutes." Incorrect: "Wait a few minutes."

## 2. Tone

The tone changes with the situation. Select one of the four tones for each text.

| ID | Tone | Use it for | How to write |
| --- | --- | --- | --- |
| **T-1** | Informational. This is the usual tone. | Menus, titles, setting names, hint text, placeholders, introductions, descriptions, tooltips, help popovers, setup guides, syntax references, information callouts, confirmation dialogs, buttons, links, event logs. | Be direct and neutral. Use the minimum number of words. Write for scanning. Use action verbs for selection controls and to tell what a setting does. Use clear nouns for menus and field names. |
| **T-2** | Supportive. Use it sparingly. | Errors, licence and payment content, security problems and their repair, warnings, notices about upgrades and removed features. | Be serious, calm and clear. Tell what went wrong. Do not apologize. Tell how it occurred, how to prevent it and how to repair it. Give clear actions. If the user must do nothing, say so. |
| **T-3** | Stimulating. Use it rarely. | Product tours and announcements of new features. | Be positive. You can use one exclamation mark. Tell the user how the feature helps them. Use images to support the text. |
| **T-4** | Stern. Use it only in special cases. | Warnings about danger, actions that are not supported, advanced or administrative functions. | Be cautious and advisory. Use strong words for possible bad results. Format the text so that the risk is easy to see. |

## 3. Language

### Language and spelling

- **L-1** Use one language and one regional variant for all UI text of a product. Do not mix
  them. This repository: German (Austria). Example: "Jänner", not "Januar".
- **L-2** For English UI text, use American English: "organize", "analyze", "color", "behavior",
  "license", "catalog", "dialog".

### Capitalization

- **L-3** Use sentence case for all UI text: navigation, titles, headings, buttons, tabs, actions,
  views, settings, section headings and dialog titles. Capitalize only the first word and the
  words that the grammar of the language makes capital. In German, all nouns are capital. Do not
  make other words capital.
- **L-4** Do not use title case to make a label look important.
- **L-5** Use the capitalization of a proper name exactly as its owner writes it. A proper name is
  the name of a product, an app or a named feature. Test: if an announcement uses the words as a
  name, it is a proper name. If the words only tell what a section contains, they are a
  description. Use sentence case for a description.
- **L-6** Keep the proper name unchanged inside a label. Use sentence case for the other words.
  Example: "Open in Cases", "Cases settings", but "Add to case".
- **L-7** Write acronyms in capital letters: URL, API.

### Punctuation

- **L-8** Use an ellipsis (…) only for text that is cut, or for a state in which the user must
  wait. Correct: "Loading page…". Do not use it at the end of a list or a placeholder.
- **L-9** Do not use exclamation marks. Exception: tone T-3, one exclamation mark for good news.
- **L-10** In English, put a comma before the last item of a list (serial comma): "A, B, and C".
- **L-11** Use a period at the end of: descriptions, messages, notifications, and list items that
  are full sentences.
- **L-12** Do not use a period at the end of: headings, titles, labels, placeholders, and list
  items that are not full sentences.
- **L-13** In English, use contractions when they make the text easier to read: "didn't",
  "can't". In German, use the forms that people usually speak, if they are correct in writing.

### Simple language

- **L-14** Write short sentences.
- **L-15** Use the active voice and the present tense. Give examples.
- **L-16** Tell what a thing is, not what it is not. Correct: "Sign up to read the content."
  Incorrect: "You cannot read the content without a sign-up."
- **L-17** Use words that have few meanings. Use each word in its primary meaning. Do not remove
  small words if they make the sentence clearer.
- **L-18** Use the verb, not a noun made from the verb. Correct: "register". Incorrect:
  "complete your registration".
- **L-19** Do not use idioms, regional expressions, sports expressions or references to popular
  culture.
- **L-20** Do not use Latin abbreviations. Use these words:

  | Do not use | Use (English) | Use (German) |
  | --- | --- | --- |
  | e.g. / z. B. as a stand-alone abbreviation in UI text | for example, such as | zum Beispiel |
  | i.e. / d. h. | that is | das heißt |
  | etc. / usw. | and more, and so on | und mehr |
  | via | with, by using, through | über, mit |

- **L-21** Do not use abbreviations in labels and headings if the full word fits. If a column is
  too narrow, make the column wider or use a shorter full word.

## 4. Word choice

### Words to use

| ID | English | German | Use it for |
| --- | --- | --- | --- |
| **W-1** | add | hinzufügen | Make a relation to an object. Example: create a dashboard, then add a chart to it. Always put an object after it on a button. The opposite is "remove". |
| **W-2** | remove | entfernen | Stop a relation, but keep the data. Example: remove a chart from a dashboard. |
| **W-3** | create | anlegen, erstellen | Make a new object. Always put an object after it on a button. Do not write "create new". The opposite is "delete". |
| **W-4** | delete | löschen | Delete data that the user cannot get back. |
| **W-5** | cancel | abbrechen | Stop an action and do not save the changes. |
| **W-6** | edit | bearbeiten | Change an object. Do not use "change" or "modify". |
| **W-7** | enter | eingeben | Put text into a field. Do not use "type". |
| **W-8** | select | auswählen | Select an item. Do not use "choose". |
| **W-9** | open | öffnen | Open an app or a program. Do not use "launch". |
| **W-10** | press | drücken | Press a key. Do not use "hit". |
| **W-11** | view | anzeigen, ansehen | Look at content. Do not use "see". |
| **W-12** | use | verwenden | Do not use "utilize" or "make use of". |
| **W-13** | can't | kann nicht | The user or the system does not have the ability. |
| **W-14** | later | und höher | Product versions. Example: "version 8.13 and later". |

### Words to use with caution

- **W-15** "can": use it for an ability. If possible, write an instruction instead. Correct:
  "Add…". Incorrect: "You can add…".
- **W-16** "may" is for permission. "can" is for ability. "might" is for possibility.
- **W-17** "click": use it only for the mouse. For all devices, use "select".
- **W-18** "start" and "begin": use the usual combination. "Start a program", "start a timer".
  "Begin an analysis", "begin an installation". The opposite of "begin" is "end".
- **W-19** "copy" puts an object on the clipboard. "Duplicate" makes a copy in the same location
  at once. "Clone" makes a copy that keeps a link to the original.
- **W-20** "app": use it only if the name alone is not clear.
- **W-21** "unable" means "not able to do an action". Do not mix it up with "cannot".

### Words not to use

| ID | Do not use | Use |
| --- | --- | --- |
| **W-22** | abort, kill, terminate | stop, cancel, end, exit |
| **W-23** | boot, execute | start, run |
| **W-24** | hack (noun) / hack (verb) | tip, workaround / configure, modify |
| **W-25** | hit (verb) / hit (noun) | press, select / visit |
| **W-26** | invalid | not valid, incorrect. In error messages, tell what is incorrect (see E-6). |
| **W-27** | enable / disable | turn on, allow / turn off, block, hide |
| **W-28** | disable for something that is broken | inactive, not available |
| **W-29** | blacklist / whitelist | blocked list / allow list |
| **W-30** | easy, easily, simple, simply, just | Remove the word. If the task is difficult for the user, these words cause frustration. |
| **W-31** | please | Remove the word. Use it only when the user must wait or do something inconvenient. |
| **W-32** | sorry | Remove the word. Use it only for a serious problem that the product caused (see E-8). |
| **W-33** | success, successful | Remove the word. It is usually not necessary. |
| **W-34** | OK on a button | A label that tells the action. Example: "Delete rule". |
| **W-35** | in order to, as well as | to, and |
| **W-36** | impact (verb) | affect |
| **W-37** | normal, normally | usual, typical; usually, typically, generally |
| **W-38** | hear, hear about | learn |
| **W-39** | above, below (to find an element) | A link, "previous", "preceding" or "following" |
| **W-40** | top left, bottom right | upper left, lower right ("upper-left corner" as an adjective) |
| **W-41** | Buzzwords, hero words, violent words, empty superlatives: "synergies", "ninja", "crush", "world class" | A neutral, exact word |
| **W-42** | Words with a gender bias: "guys", "mankind", "policeman" | Neutral words: "everyone", "humanity", "police officer" |

## 5. Accessible and inclusive text

- **A-1** Make the content easy to scan. Use a clear structure and words with a clear meaning. The
  user must know in a few seconds if the content is applicable.
- **A-2** Give alt text to each image, icon and media file that has a meaning. The alt text tells
  the function or the content, not the type of file. Correct: "User sets up a new threshold
  rule." Incorrect: "Image of rule form."
- **A-3** Use plain language. Correct: "Discard rule changes? Select Discard to remove the
  changes." Incorrect: "Cancel update rule? You will lose changes to the rule."
- **A-4** Link text must tell what the link opens. Do not use "click here" or "read more".
  Correct: "Learn how to create a query". Incorrect: "Create a query. Learn more."
- **A-5** Use words that are correct for all devices. Correct: "Enter your user name". Incorrect:
  "Type your user name".
- **A-6** Do not use directional words (above, below, left, right) to find an element. The layout
  can change, and some users do not see it.
- **A-7** Do not write a value that has more than one meaning. Incorrect: "04/05/06" as a date.
  Write the date in a format that has only one meaning, or tell the format next to it.
- **A-8** Names, currencies, date and time formats and units are different in each country. If
  there is no standard for an example, use different examples.
- **A-9** Talk to the user directly. If this is not possible, use "they" and "their" for one
  person. Do not use a gender-specific pronoun for an unknown person.
- **A-10** Do not use color as the only signal of a meaning. Add a second signal: text, an icon, a
  sign (+ or −), a shape or a pattern.

## 6. Help content

Help content is text in the product that helps the user understand a concept or do a task.

### General rules

- **H-1** Give the information that the user needs for the next step. Do not give all information
  at the start. Too much information causes confusion.
- **H-2** Show only the critical information directly. Let the user open other useful information
  with a simple control that the user knows.
- **H-3** Prevent errors and questions before they occur.

### Short definition: tooltip

- **H-4** Put a question-mark icon in the primary color directly after the term. Show the
  definition in a tooltip when the pointer is on the icon. You can use it in navigation, in
  titles and in text.
- **H-5** The tooltip text has fewer than 40 words (approximately two short sentences). If you
  need more words, use a popover (H-7).
- **H-6** Start the tooltip with the full term. Use sentence case and full punctuation. Write for
  beginners. Do not put links or other controls in a tooltip. A tooltip has no title, no footer
  and no action. Do not format the tooltip text: no bold text, no lists, no code.
- **H-6a** Do not put a definition into a title or a panel header. Incorrect: a title "Hosted
  deployments – search, monitoring, security" with a paragraph of definition under it. Correct: the
  title "Hosted deployments" and a question-mark icon with the definition in a tooltip.

### Concept for one setting or group: popover

- **H-7** Put an information icon in the primary color directly after the setting. Open a popover
  when the user clicks the icon. Close it when the user clicks outside it.
- **H-8** The popover has a title. The title tells what the user will read. It uses sentence case
  and no period.
- **H-9** The popover body has two or three short paragraphs at maximum. If the content is longer,
  use a flyout (H-10). You can format keywords, code, input examples and links. You can add images.
  Use sentence case and full punctuation. Write for beginners.
- **H-10** The popover footer is optional. Use it for an action.
- **H-10a** Keep the different types of help apart. A definition, a recommendation for use, a
  consequence and a warning are different types. Do not put them together in one block of text.
- **H-10b** Keep the most critical information visible. Example: a check box "Extended
  maintenance" has the hint text "All nodes go into maintenance mode and the **service becomes
  unavailable** while the changes are in progress." Show the critical part of the consequence in
  bold text. Put the recommendation for use ("When should I use this?") in a popover behind an
  information icon after the label.
- **H-10c** Do not add a description to a label with a dash. Incorrect: "Extended maintenance —
  All nodes go into maintenance mode." Correct: the label "Extended maintenance" and the
  description as hint text under it.
- **H-10d** A popover title can be the question that the user asks. Example: "When should I use
  this?".

### Concept for a full page or app: flyout

- **H-11** Use a flyout. If possible, push the page content to the side. Do not cover the page.
- **H-12** Put the control that opens the flyout where the user can see it and where it belongs to
  the content. For a full app, use the help button in the header. For a large section, use a link
  or a button near the top of the section.
- **H-13** The flyout title starts with an action verb. It uses sentence case and no period.
- **H-14** The flyout body is short and easy to scan. It is not the full documentation. You can
  format keywords, code and examples. You can add images. Use sentence case and full punctuation.
  Write for all levels of users.
- **H-15** The flyout footer has a "Close" button. If necessary, add a second button that opens
  the full documentation.
- **H-15a** Give help in the product. Do not only send the user to external documentation. A
  flyout next to the work area keeps the help and the task on the same screen. The flyout body can
  have subheadings, short paragraphs and code examples.

### Fields and settings

All mechanisms in this section are optional.

- **H-16** Hint text shows under a field. Use it for: the syntax, the format, the range or the
  number of values, how to enter more than one value, and important results of a change.
- **H-17** Hint text has two lines at maximum. If you need more, there is a problem in the design,
  or you must use a syntax reference (H-21).
- **H-18** Do not put important help in a placeholder. The placeholder disappears when the user
  starts to enter text. Use a placeholder for an input example. Exception: in search fields and
  filter fields, the placeholder tells what the user can search for.
- **H-19** A default value is not a placeholder. Put the default value into the field. It must
  not look like a placeholder.
- **H-20** For more context about a field, put a tooltip (H-4) or a popover (H-7) next to the
  label. Example: "When do I use this?".
- **H-20a** Do not give each field a placeholder and a hint text by default. Use them only where
  they help.
- **H-20b** A placeholder shows an example of a value, not an instruction. Correct:
  "/var/log/application.*". Incorrect: "Enter text and then press Enter".
- **H-20c** Hint text must add information. Do not repeat the label. Incorrect: label "Tag
  (optional)", hint text "An optional tag for your processor".

### Syntax reference

- **H-21** Put a documentation icon in the primary color directly next to or under the field. If
  possible, add link text. When the user clicks it, open a flyout (pushed) or a popover.
- **H-22** The title tells the scope of the reference. Structure the body for scanning, with
  sections or pages. Format code and input examples so that the user can find and copy them.
  Use sentence case and full punctuation.
- **H-23** For many functions, add navigation and a search field or a filter. Layout for a large
  reference: a search field and a list of sections on the left side, the content on the right
  side. Open it from an icon button directly at the field.
- **H-24** A popover closes when the user clicks outside it. A flyout has a "Close" button in the
  footer.

### Legend of definitions for a chart or a table

- **H-25** If a chart or a table uses acronyms or special terms, add a text link with a list icon
  in the primary color. Put the link near the upper-right corner of the chart or the section.
  Open a popover when the user clicks the link.
- **H-26** The popover title uses the same words as the link text. The body is a definition list
  or a table with one term per row. Write each acronym as it shows in the chart, then its full
  form. Example: link "Definitions", popover title "Definitions", item "Largest contentful paint
  (LCP)" in bold text and the definition under it.
- **H-27** Put all related definitions of a chart or a table in one location. Do not distribute
  them over many tooltips.

## 7. Error prevention

- **P-1** Do not let a session expire while the page stays the same. After a period without
  activity, move the user to a new page actively. Do not lose the data that the user entered.
- **P-2** Keep the interface simple. Show only the choices of the current task. Make each control
  clear. Users make more errors when they have too many choices or do not understand the
  interface.
- **P-3** Do not use abstract symbols. Do not mark required fields with an asterisk (*). All fields
  are required, except the fields with "(optional)" after the label. Correct: "Occupation
  (optional)". Incorrect: "First name *".
- **P-4** Before you add an optional field, make sure that it is necessary. Optional fields add
  noise.
- **P-5** Tell the user how a control works when this is not clear:
  - Radio buttons: "Select one".
  - Check boxes: "Select all that apply".
  - Sortable lists: "Drag the items to change the sequence".
- **P-6** Accept input in different formats: capital and small letters, spaces, special
  characters. Speech input can add spaces and capital letters. Clean the input before you
  validate it. Cleaning also removes code that an attacker inserts.
- **P-7** Validate in this sequence. Example for a percentage that the user can enter as "100",
  "100%", "100 %" or "100 percent":
  1. Make sure that the field is not empty. If it is empty, show an error: the field cannot be
     empty.
  2. Remove all characters that are not digits.
  3. Make sure that the number is more than 0. If not, show an error: the number must be more
     than 0.
  4. Make sure that the number is less than 100. If not, show an error: the number must be less
     than 100.

  Do not do all checks and then show one general message "Input not valid".
- **P-8** If a field needs a specific format, give hint text (H-16) so that the user enters the
  value correctly the first time. Example: label "Temporary key", hint text "It is in your welcome
  email. For example: ES12345".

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
  must do what.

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

## 9. Charts: general rules

### System

- **D-1** All charts must look and behave as parts of one system. Use the same positions, styles
  and interactions for the same elements in all charts. Charts must also agree with the other
  components of the page.
- **D-2** Use the chart theme of the component library for the light and the dark mode. Do not
  make a new theme. Change only the values that a rule in this standard requires.
- **D-3** Each detail of a chart must have a meaning. Remove decoration that has no meaning.

### Order of information

- **D-1a** All charts on a page use the same palette, the same panel style (white panel, small
  corner radius, light shadow), the same font sizes and the same grid style.
- **D-4** Show the most important information first and with the strongest weight. Position and
  font weight must give the same message. Example: if a label comes before its value, the label
  is more important. Then do not show the value with more weight than the label.
- **D-4a** Labels in treemaps and pie charts: put the category name on the first line in bold
  text. Put the value on a second line under it in regular text. Incorrect: the name in regular
  text and the value in bold text on the same line.

### Titles and labels

- **D-5** Each chart has a title that tells what the user sees. The title must not be too weak to
  see and must not be too strong for the balance of the page.
- **D-6** Charts that have their own title (for example a metric) and charts that get a title from
  the panel (for example a line chart) must look the same when they are next to each other.
- **D-6a** Panel header layout: the title in the upper-left corner in bold text. An optional
  subtitle directly under the title in regular text, for example "Based on the selected time
  range". An optional value or an icon in the upper-right corner. The chart starts under the
  header.
- **D-7** Write a title that tells all that is necessary: the measure, the unit, the period and
  the split. Then you can remove axis titles. If the number of series changes, change the title.
  Example: "Number of calls by type".
- **D-8** Remove titles that repeat information that the chart already shows.
- **D-9** Remove words that repeat in many titles or labels. Example: if all charts show usage,
  do not write "usage" in each title.
- **D-9a** Do not put prefixes or data-source names in brackets into a title. Incorrect:
  "[Flights] Delays" with the axis titles "Flights" and "Hours". Correct: "Delayed flights per
  hour" without axis titles.

### Axes

- **D-10** Put a label for a time (date, hour, minute) directly at its grid line. The label tells
  that the period starts at this line.
- **D-11** Put a label for a category (a country, a series) in the center of its element.
- **D-10a** Align a time label to the left, so that it starts at its grid line. Center a category
  label under its bar.
- **D-12** For time axes, use two levels. The first level shows the small time steps. The second
  level shows the context: the year, the month or a larger unit.
- **D-12a** Draw the second level as a darker grid line that continues under the axis. Put its
  label (for example "July 2023") under the first-level labels, at the right side of the line.
  Draw the first level as light grid lines. If there is only one context, put it as a second line
  under the first tick label. Example: "10:00:00" and under it "May 15, 2023".
- **D-13** Show times in a usual format: hours and minutes, not milliseconds.
- **D-14** If all ticks have a common part (for example the same day), show only the different
  part in the ticks. Show the common part in the axis title.
- **D-15** Put sufficient space between ticks. Format large numbers short: 12k instead of 12000.
- **D-16** Use the minimum number of decimal places. Use a table when the user needs exact values.

### Legends and tooltips

- **D-17** Show a legend only for more than one series.
- **D-18** If a different element on the page already tells which color is which series, remove
  the legend. Example: two metrics with the background colors of the two series ("Inbound" light
  blue, "Outbound" dark blue) next to a bar chart with these two series.

### Color

- **D-19** Use color to tell categories apart, to show a quantity or a density, and to mark
  important data. Do not use many colors in one chart. Many colors cause noise.
- **D-20** For series that are different categories, use the palette for color-blind users. Its
  colors are in contrast and do not suggest an order of size.
- **D-21** For a quantity, use one color from light (small value) to dark (large value). Divide the
  values into steps. Do not use a continuous gradient.
- **D-22** For a trend (better or worse), use two colors that go in opposite directions. The
  darkest colors are at the two ends. The center is neutral.
- **D-23** To mark important data, show all other series in a neutral color and the important
  series in one accent color. Examples: the average as a dark line, the single hosts as light
  lines of the same hue. One metric with an accent background and white text, the other metrics
  on white.
- **D-24** If series belong to groups, give all series of a group the same color. Use different
  shapes or line styles in the group.
- **D-25** If a brand needs different colors, use very few colors. Use the same colors in all
  charts. Do the accessibility checks again.
- **D-26** Do not use more than 5 series in one chart if they are not in groups.

### Size

- **D-27** Do not make a chart too narrow or too low. Time series need a horizontal format. A
  scatter plot can be square. Incorrect: a time series in a narrow, high panel that compresses the
  lines. Correct: the same time series in a wide panel.
- **D-28** At full width, show all necessary details: axes, tick labels, axis titles and legend.
- **D-29** When the container is smaller, make the chart simpler. Do these steps in sequence.
  The widths are approximate start values, as a percentage of the full width:
  1. Below 55 %: move the legend from the right side to the bottom.
  2. Below 50 %: when the tick labels touch, remove them. Show the range in the axis title, for
     example "12.3. 10:00–14:00".
  3. Below 40 % and more than 20 points: show fewer points, for example half the number of
     intervals. Remove the dots from line charts.
  4. Below 33 %: remove the value axis labels. Show only the key values as annotations.
- **D-30** In a small container, the chart can change to a simpler chart type that is easier to
  read. Cut long titles at the end with an ellipsis. Example: a group of bullet charts becomes a
  group of metrics when the container becomes too small.

### Accessibility of charts

- **D-31** Give each chart an accessible name. Use a hidden label, or link the chart to its
  visible title.
- **D-32** If a chart is the main content of the page, or if some charts are more important than
  others, give the accessible name a heading level.
- **D-33** Give each chart an accessible description that tells the main message. The automatic
  summary tells only the chart type. Turn it off when you give your own description. If you give
  a hidden description and a linked description, the linked description is used.
- **D-34** If the chart type can show its data as a hidden table, give the table a caption. The
  caption adds the information that the table alone does not give.
- **D-35** For area charts, bar charts and histograms, you can add a texture to the fill. Use it
  when color alone separates the series (A-10).
- **D-36** For gauges and goals, give each color band a label with its meaning.

## 10. Charts: types

### Selection

- **C-1** Each chart type has properties that help or hide data. Select the type that shows the
  data most clearly. Example: an area chart hides small values because the lines go diagonally.
  A stacked bar chart shows them better.
- **C-2** The same message can come from different chart types. Example: a heat map and a bar
  chart can both show the status of a system. Select the type that is easiest to read in the
  context.
- **C-2a** Do not show two series as overlapping areas when the difference between them is small.
  The small difference becomes invisible. Show them as stacked bars: the small part is a dark
  segment on top of the light main part.

### Time series

- **C-3** Use a time series to show data over a period: trends and comparisons between
  categories.
- **C-4** For small changes, use a line chart, not a bar chart.
- **C-5** Do not stack line charts. Stacking shows accumulation, but it hides small differences.
  If you must show accumulation, use stacked bars.

### Categories

- **C-6** To compare different categories, use a bar chart. Do not use a line chart. A line
  suggests time.
- **C-7** Sort the bars by value, from large to small, if the categories have no natural order.
- **C-8** If the category labels need more space, turn the chart 90 degrees: horizontal bars.
- **C-9** Show value labels on the bars only if the exact values are very important. Value labels
  add detail and make the chart more difficult to read.

### Part of a whole: pie and donut

- **C-10** Use a pie or a donut chart only when:
  - there are 6 slices or fewer, and
  - the values are near 25 %, 50 % or 75 %, or one category is much larger than the others.
- **C-11** Do not use a pie or a donut chart when:
  - the user must compare the size of slices,
  - there are more than 6 slices,
  - you must compare more than one data set (use bars with percentages),
  - there are negative values.
- **C-12** Put the labels in the slices or directly next to them. You can add the values. For many
  small slices or long labels, use a legend in table format with the values aligned to the right.
- **C-13** You can put small slices together into one slice "Other". Make sure that "Other" does
  not become the largest slice and hide the message.
- **C-14** Start at the 12 o'clock position with the largest slice, in the clockwise direction.
  Put the other slices after it in decreasing size. If the categories have a natural order (low
  to high, good to bad), use that order.
- **C-15** Do not pull out a slice and do not make one slice larger. This causes errors in
  reading.
- **C-16** You can use the empty center of a donut chart for related information.
- **C-16a** The better alternative to most pie, donut and sunburst charts is a bar chart. A stacked
  bar for each category shows the parts and the real values.
- **C-16b** Show percentages only in stacked bars. Percentages on bars that are not stacked have
  no meaning.
- **C-16c** Show stacked bars as percentages (each bar 100 %) only if each category has the same
  total, or if the data are already percentages. If the totals are different, the percentage view
  hides the real sizes and is misleading.

### Hierarchy: sunburst and treemap

- **C-17** Use a sunburst or a treemap to show a hierarchy and a general comparison. Do not use
  them for trends or for exact comparison of values.

### Sparkline

- **C-18** Use a sparkline as a small summary when the exact values are not important.
- **C-19** A sparkline has one series and 12 values or fewer.
- **C-20** Remove ticks, labels, tooltips, the grid, the legend and the dots. The text next to the
  sparkline gives the context.

### Metric (one large value)

- **C-21** Use a metric to show one value: a count, a percentage, a sum, an average or a status.
  It answers questions such as "How many users are online now?".
- **C-21a** Layout of a metric:
  - Title: upper-left corner, regular text.
  - Subtitle: under the title, smaller text in a subdued color.
  - Icon: upper-right corner, optional.
  - Value: lower-right corner, large bold text. The unit follows in smaller text: "188.5 KB/s".
  - Extra: directly above the value, right-aligned, small text with a bold number: "Total
    1878.9 MB".
  - Background: plain, a status color, a progress bar or a trend.
- **C-22** The title and the subtitle must tell exactly what the value is. Be specific, but short.
  Long text and long exact numbers make a metric useless.
- **C-23** Show only the necessary digits. Show the size, not the exact value. Example: "3.4 M €"
  instead of "3,364,726 €". Show exact values in a table.
- **C-24** A metric can have one decoration in the background: a progress bar or a trend line. Do
  not show both.
- **C-24a** Put a vertical progress bar at the left edge of the metric. Put a horizontal progress bar
  at the lower edge. Show a trend as a light gray area or light gray bars behind the text.
- **C-25** A progress bar always starts at zero. If you need a different reference, show the
  difference from the reference. Example: the change from the last year. The user must see
  immediately what the bar means, because it has no scale.
- **C-26** If the value can be negative, add a visual signal, for example an icon.
- **C-27** A trend line uses 50 % of the metric height at maximum. The highest value touches the
  vertical center. A trend line gives context, not exact information. For an exact trend, use a
  line chart.
- **C-28** Metrics can be in a row, in a column or in a grid. In a row, you can align the progress
  bars vertically for comparison. In a column, align them horizontally.
- **C-29** Make the metric large enough. When it is small, it hides the subtitle and other
  secondary elements first. The title and the value always stay.
- **C-30** If the value cannot be calculated, show "N/A" (German: "k. A."). If the filter removes
  the metric completely, show an empty area.
- **C-31** If the value uses a different period or filter than the page, tell this in the subtitle
  or the unit text.
- **C-32** Alternatives: use a bar chart when many values have the same scale (for example
  percentages). Use a table to sort values and show detail. Use a text panel for a long
  explanation.

### Bullet chart (value against a target)

- **C-33** Use a bullet chart to show one value against a range and a target. It gives more detail
  than a metric.
- **C-34** Layout: the title in bold text and the subtitle under it on the left side. The value in
  large bold text on the right side. If there is a target, write it after the value: "483 / 150".
  Under the header: a dark bar for the value on light bands for the ranges, with a vertical mark
  for the target. Under the bar: the scale with ticks from zero.
- **C-35** Put many bullet charts in one panel as rows. When the panel becomes too small, change
  them to metrics (D-30).

## 11. Dashboards and report pages

A dashboard shows the most important information for one or more goals on one screen. The user
must understand it with one look.

### Before you design

- **B-1** Answer these four questions:
  1. Who uses the page? This tells how much you must explain in titles, chart types and help.
  2. How much time does the user have? Design for fast and clear reading. Do not make it
     complex.
  3. What is the primary goal, and what are the secondary goals? This tells which charts are
     primary and the sequence from primary to secondary.
  4. Which chart type shows the answer most directly? See section 10.

### Layout

- **B-1a** Start from one of four layouts. Each layout has a top row with large panels and lower
  rows with smaller, lower panels:
  1. Large left side: a wide panel on the left, a narrow panel on the right, in each row.
  2. Large right side: a narrow panel on the left, a wide panel on the right, in each row.
  3. Balanced: two panels of equal width in each row.
  4. Monitoring: four panels of equal width in each row.
- **B-2** Put related charts near each other. Charts that show the same data or have a related
  meaning must be next to each other.
- **B-3** Put the most important charts at the top. They give a short summary. Add more detail
  lower on the page.
- **B-4** You can put a large chart in the center of the page as the main point of attention.
- **B-5** Divide the page into rows. Each row is a section of related charts. Go from summary at
  the top to detail at the bottom.
- **B-5a** A typical order: a row of metrics at the top, a large chart with the detail of the same
  data under it.
- **B-6** Put space between panels. Space shows which elements belong together. Each panel has its
  own border and a light shadow. Do not divide one large panel into parts with lines.

### Color on a page

- **B-7** Use the palettes of the component library. They are tested for contrast.
- **B-8** To show a specific behavior, use a neutral color for all other elements and an accent
  color for the important elements (D-23).

### Numbers on a page

- **B-9** Use the minimum number of decimal places (D-16). Use tables for exact numbers.
- **B-10** Remove labels that repeat on many panels (D-9).

## 12. Buttons and save actions

- **S-1** Use a save button to create an object that the user can edit or delete later, and to
  change settings.
- **S-2** Use "Save" as the verb. Do not use "Update", "Create" or "Apply" for a save action.
- **S-3** Use "Apply" only for a change that is temporary and does not save data. Example: a filter
  in a popover. Put the "Apply" button in the lower-right corner of the popover.
- **S-4** Put the noun in the label: "Save dashboard", not "Save" (V-10).
- **S-5** The save button is the primary button: filled, in the primary color. It is the most
  visible action of the view.
- **S-6** Do not use the success color (green) for a save button. Do not use a secondary button
  (tint without fill) for the main action.
- **S-7** Use the same size as the other buttons of the group and as the form fields: medium for
  usual forms, small for compressed forms. Do not make the save button larger or smaller than the
  buttons next to it.
- **S-8** Do not put an icon on a save button. Icons such as a disk or a check mark do not have a
  clear meaning. Exception: an inline edit control that has no space for a label.
- **S-9** Order of buttons in a group, from left to right: other actions as empty buttons,
  secondary actions as secondary buttons, the primary button at the right end. Use one primary
  button for each group. Example: "Cancel" (empty button), "Save rule" (primary button).
- **S-10** A button that opens a form to create an object has the label "Create (object)" and can
  have a plus icon. The form has the title "Create a (object)". The primary button "Save
  (object)" is in the lower-right corner of the form.

## 13. Tables

### Count and selection

- **TB-1** Put the first column with check boxes for selection at the left side. Put the row
  actions (a "more actions" icon button) at the right end of each row.
- **TB-2** If no row is selected, show only the count above the table on the left side. Format:
  "Showing 1–10 of 45". Do not put other controls there. Put controls for columns and table style
  in a different location.
- **TB-3** Do not show the button for bulk actions if no row is selected. A bulk-action button
  without a selection makes the toolbar full and less clear.
- **TB-4** If some rows are selected, replace the count with a small secondary button in the
  primary color with a down arrow: "2 selected". The button opens the bulk actions.
- **TB-5** If the user selects all rows of the page with the check box in the header, show a link
  next to the button to select the rows of all pages: "25 selected", "Select all 482".
- **TB-6** If all rows of all pages are selected, show the text "All 482 selected" and a link
  "Clear selection" next to the button.

### Pagination of basic tables

These rules apply to basic tables, for example tables of objects that the user manages. Large
data grids can have different needs.

- **TB-7** Show 25 rows by default.
- **TB-8** Give these options: 10, 25, 50 and 100 rows. You can add "Show all rows" as the last
  option if the number of rows is small enough.
- **TB-9** Put the control "Rows per page: 25" under the table on the left side. Put the page
  numbers with the previous and next arrows under the table on the right side.
- **TB-10** Save the number of rows that the user selects. Use it again on the next pages and on
  the next visit.
- **TB-11** Let the user change the default number and the list of options in the settings.
- **TB-12** Do not use infinite scrolling in basic tables. It causes problems of performance and
  use.

## 14. Health and severity

Health tells the status of an object, good or bad. Severity tells an increasing level of risk.
Use the same six levels and colors for both, everywhere in the product.

| ID | Level | Name | Use | Color |
| --- | --- | --- | --- | --- |
| **HS-0** | 0 | Unknown | A value that you cannot assign to a level. It is not good and not bad. | Blue gray |
| **HS-1** | 1 | Good | Healthy objects and good results. | Green |
| **HS-2** | 2 | Neutral | Usual, acceptable states. The user must see them, but they must not attract attention. | Sky blue |
| **HS-3** | 3 | Warning | The first level of concern. The object needs attention. | Yellow |
| **HS-4** | 4 | Risk | The middle level of risk. The problem can become worse. | Orange |
| **HS-5** | 5 | Danger | The highest level. The object needs attention immediately. | Red |

- **HS-6** You can use different words for the levels in a context. Keep the colors of the levels.
  Examples:

  | Level | Alerts and priority | Health and status | Severity of logs |
  | --- | --- | --- | --- |
  | Unknown | – | Unknown, no data | Other |
  | Good | – | Healthy | – |
  | Neutral | Low | – | Low |
  | Warning | Medium | Degrading | Warn |
  | Risk | High | – | Minor, major |
  | Danger | Critical | Violated | Critical |

- **HS-7** Do not use these colors for other meanings near a status. Use the severity colors of the
  theme, not your own values.

## 15. Trees and nested drag and drop

- **N-1** For simple lists, use the drag-and-drop components of the component library.
- **N-2** To move items between levels of a tree, use a drag-and-drop library that supports nested
  levels and good performance.
- **N-3** Build the tree from nested accordions. Use one tab stop for the tree and move the focus
  with the arrow keys (roving tab index), as in the usual tree view pattern.
- **N-4** Do not copy mouse dragging to the keyboard. Give each item a "Move" action in a context
  menu. The menu opens from a button at the end of the item.

## 16. Implementation in this repository

The prototypes use React with a component library and a chart library. Use these components for
the patterns of this standard:

| Pattern | Component |
| --- | --- |
| Callout, error banner (E-16), validation summary (E-17) | `EuiCallOut` with `color="danger"` and `iconType="warning"` for errors |
| Toast, error warning (E-18) | `EuiToast` with `color="danger"` and `iconType="warning"` |
| Error page (E-15), empty state | `EuiEmptyPrompt` |
| Tooltip (H-4) | `EuiToolTip`, or `EuiIconTip` with `type="question"` |
| Popover (H-7) | `EuiPopover`, opened by an icon with `type="info"` |
| Flyout (H-11) | `EuiFlyout` with `type="push"` |
| Hint text (H-16), field error (E-17) | `EuiFormRow` with `helpText`, `isInvalid` and `error` |
| Chart theme (D-2) | `LIGHT_THEME` or `DARK_THEME` as `baseTheme` in `Settings` |
| Chart name and description (D-31 to D-33) | `Settings` with `ariaLabel` or `ariaLabelledBy`, `ariaLabelHeadingLevel`, `ariaDescription` or `ariaDescribedBy`, `ariaUseDefaultSummary={false}` |
| Hidden data table (D-34) | `Settings` with `ariaTableCaption` (partition charts only) |
| Texture fill (D-35) | `texture` in the series style of area and bar series |
| Color palettes (D-20 to D-23) | `euiPaletteColorBlind`, `euiPaletteForStatus`, `euiPaletteGreen`, `euiPaletteGray` and related functions |
| Save button (S-5 to S-9) | `EuiButton` with `fill`, `color="primary"`, `size="m"` (or `"s"` in compressed forms), no `iconType`. Other actions: `EuiButtonEmpty`. |
| Table count, selection, pagination (TB-1 to TB-12) | `EuiBasicTable` or `EuiInMemoryTable` with `selection`, `pagination={{ pageSizeOptions: [10, 25, 50, 100], initialPageSize: 25 }}` |
| Severity colors (HS-0 to HS-5) | `euiTheme.colors.severity.unknown`, `.success`, `.neutral`, `.warning`, `.risk`, `.danger` |
| Tree with "Move" action (N-3, N-4) | `EuiAccordion`, `EuiPopover` with `EuiContextMenu` in `extraAction` |
