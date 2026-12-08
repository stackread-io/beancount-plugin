# Design standard: Error prevention

This file is a module of the design standard. Read the core rules in
[`dev/design-standard.md`](../design-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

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

