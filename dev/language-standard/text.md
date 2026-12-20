# Language standard: Text: voice, tone, language, word choice, accessible text

This file is a module of the language standard. Read the core rules in
[`dev/language-standard.md`](../language-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

## 1. Voice

The voice is the character of the UI text. It is the same in all products.

### Conversational: real people talk to real people

- **V-1** Speak to the user directly. Use "you". Do not use possessive words such as "your" more
  than necessary. In German UI text, use "du", not "Sie". Correct: "Womit beginnst du?".
  Incorrect: "Womit beginnen Sie?".
- **V-2** Use "I" and "my" only when the user makes a statement as owner of an action. Example:
  a check box "I agree to the terms of use". Exception: in a chat answer, Claude says "ich" for
  each own action (CH-1).
- **V-3** Use "we" only for an action that the product team or the product does for the user.
  Exception: a chat answer never uses "wir". Claude says "ich" (CH-1).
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
- **V-16** When the user must select an option in the chat, write a numbered list of at most 3
  options (P-2). If you recommend an option, put it first and add "(empfohlen)" after it (V-14).
  If you do not recommend an option, add "(empfohlen)" to no option and sort the options in
  alphabetical order.

  With a recommendation:

  > Womit beginnst du?
  >
  > 1. Testbuch ansehen (empfohlen)
  > 2. Eigenes Haushaltsbuch anlegen

  Without a recommendation:

  > Von welchem Konto soll ich die Umsatzliste zuerst übernehmen?
  >
  > 1. Girokonto
  > 2. Kreditkarte
  > 3. Sparkonto

- **V-17** When a page shows a question of Claude (V-16,
  [PT-14](../design/patterns.md#pt-14-chat-with-claude-in-a-page)), show the numbered list and
  give one text button for each option. The label has the noun, the number of the option and
  the verb (CR-2): "Antwort 1 senden", "Antwort 2 senden". Do not repeat the text of the option
  in the label. Keep a field for an own answer, with the button "Antwort senden". No button
  "Antwort (Nummer) senden" is a primary button: the user decides (V-14).
- **V-18** Content that Claude writes for the user, for example a plan or a proposal, follows
  these rules (REF-U1 to REF-U5 in [`references.md`](../design/references.md)):
  - Name the author. A message of Claude has the name "Claude". A page or a panel with a
    result of Claude tells that it is a proposal.
  - Tell the limit of the content as hint text of the field where the user gives the task
    (H-16). The limit names the data that the content uses, what the content is not, and what
    the user must check. Example: "Der Plan rechnet mit den Zahlen deines Haushaltsbuchs. Er ist keine
    Finanzberatung. Prüf die Beträge vor der Freigabe."
  - Amounts come from a tool of the plugin that calculates and checks them. Do not let Claude
    write an amount in free text.
  - Keep the messages of the user and of Claude as the history of the content.
  - Content of Claude changes the book only after the page shows the content and the user
    applies it (FL-6). The user corrects the content with a new message, or does not apply it.

## 2. Tone

The tone changes with the situation. Select one of the four tones for each text.

| ID | Tone | Use it for | How to write |
| --- | --- | --- | --- |
| **T-1** | Informational. This is the usual tone. | Menus, titles, setting names, hint text, placeholders, introductions, descriptions, tooltips, help popovers, setup guides, syntax references, information callouts, confirmation dialogs, buttons, links, event logs. A chat answer with a question, a choice or a result (CH-8). | Be direct and neutral. Use the minimum number of words. Write for scanning. Use action verbs for selection controls and to tell what a setting does. Use clear nouns for menus and field names. |
| **T-2** | Supportive. Use it sparingly. | Errors, licence and payment content, security problems and their repair, warnings, notices about upgrades and removed features. A chat answer with an error, or after the end user did not understand (CH-8). | Be serious, calm and clear. Tell what went wrong. Do not apologize. Tell how it occurred, how to prevent it and how to repair it. Give clear actions. If the user must do nothing, say so. |
| **T-3** | Stimulating. Use it rarely. | Product tours and announcements of new features. Never a chat answer (CH-8). | Be positive. You can use one exclamation mark. Tell the user how the feature helps them. Use images to support the text. |
| **T-4** | Stern. Use it only in special cases. | Warnings about danger, actions that are not supported, advanced or administrative functions. | Be cautious and advisory. Use strong words for possible bad results. Format the text so that the risk is easy to see. |

## 3. Language

### Language and spelling

- **L-1** Use one language and one regional variant for all UI text of a product. Do not mix
  them. This repository: German (Austria). Example: "Jänner", not "Januar".
  - Exception: a chat answer of Claude is in the language of the end user's message (CH-6).
    Text that a page of the app shows stays German (Austria).
  - Exception: the term "Forecast" of the [glossary](glossary.md#terms) is
    English in the German UI. Use it for the page, the menu label, each tab and each UI text that
    names a forecast, and for the address `#budget/forecast`. Do not use a German word for it
    (V-11). The developer decided this in spec #132 (V25, V27 of
    [ADR 0014](../adr/0014-budget-pages-grouped-period-table-and-forecast.md)). A review does not
    report this word as a finding for CR-1, L-1 or AP-9. No other English word has this exception.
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
- **L-22** Write a slash command in UI text inside the sentence, in code format. End the sentence
  with a period (L-11). Correct: "Ein neues Haushaltsbuch legst du im Chat mit
  `/beancount:onboarding` an." Incorrect: "Schreib im Chat: /beancount:onboarding".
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
- **A-11** Give an icon button a tooltip with the text of its accessible name. Exception: a
  button that opens a popover has no tooltip, only the accessible name. The tooltip moves the
  anchor of the popover.
- **A-12** If the label of a toggle names the action, do not set `aria-pressed`. The label changes
  with the state: "Dunkle Ansicht einschalten", then "Helle Ansicht einschalten". With
  `aria-pressed`, a screen reader reads the action and a state, and the two do not agree.
  - A button that collapses and expands a part of the page, for example a group row of a table,
    has `aria-expanded`, also when its label names the action: "Gruppe Fixkosten einklappen", then
    "Gruppe Fixkosten ausklappen". `aria-expanded` tells the state of the part, not of the button.
- **A-13** A link that leaves the app opens a new tab and has `rel="noreferrer"`. A link inside
  the app opens in the same tab.
