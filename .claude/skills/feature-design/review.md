# Step 7: Review against the design and language standards

The review has three parts. Do them in this order.

## 1. Automatic check

Run the UI checker of the config ([`.claude/workflow/config.md`](../../workflow/config.md),
section "Standards") on each changed UI file:

```bash
<UI checker of the config> <files>
```

Each finding gives the file, the line, the rule identifier and the repair. Repair each finding and
run the checker again until it reports nothing. The header of the checker lists what it finds and
what it does not find. The checker does not replace parts 2 and 3.

If the config names no UI checker, write "no UI checker in the config" into `review.md` of the run.
Then do parts 2 and 3.

## 2. Checklist

Answer each question with "yes", "no" (a finding) or "not applicable" and the reason. Copy the
list into `review.md` of the run.

**Classification and context**

- [ ] Is the UI class correct (`develop/classify.md`)?
- [ ] Did you load each module that the load matrix names?
- [ ] Does the design use the pattern and the base from the plan?

**Text (CR-1 to CR-3, CR-6)**

- [ ] Is all UI text German (Austria), in sentence case?
- [ ] Does each button have a verb and a noun?
- [ ] Are amounts, dates and account names in the format of section 17?

**Structure**

- [ ] Is the view within the budget (BU-1 to BU-11)?
- [ ] Is no anti-pattern AP-1 to AP-16 present?
- [ ] Does each area that can be empty have an empty state (ST-1)?
- [ ] Is there one primary action for each group (S-9, PG-1)?
- [ ] Does the code use each EUI component as its page shows (CR-15)?
- [ ] Does the code use EUI props and utility classes instead of custom CSS? Does each exception
  have the marker with its kind and its reason (CR-16, IM-2)?

**Charts and tables (if present)**

- [ ] Does the chart title tell measure, unit, period and split (D-7)?
- [ ] Does each chart have an accessible name and description (D-31, D-33)?
- [ ] Are amounts right-aligned, with digits of equal width (PG-4, PG-7)?

**Errors and flows (if present)**

- [ ] Does each error use the pattern of its type (E-1 to E-4)?
- [ ] Does a flow that writes to the book show a preview (FL-6)?
- [ ] Is there a confirmation or an undo action for each change that the end user cannot see back
  (FL-1)?

**Render and look**

- [ ] Did you look at the screenshot of each variant (`prototype.md`, check step 2)?

## 3. Review with a fresh context

Send a sub-agent that did not write the design. Give it:

- the paths of the changed files and of the screenshots,
- the paths of the design standard and the language standard of the config, and the modules of
  the run (from `brief.md`),
- this instruction: "Find each place where the design does not follow a rule of the design standard or the language standard.
  For each finding, give the file and line or the screenshot, the rule identifier, what is wrong
  and the repair. Report only findings that you can connect to a rule identifier. Report gaps in
  the standards separately."

Copy the findings into `review.md` of the run. Repair each finding for a "must" or "do not" rule.
For a "prefer" rule, repair it or write the reason for the exception.
