# Step 6: Prototype on a throwaway branch

A prototype is throwaway code that answers one question. This step follows the skill `prototype`
by Matt Pocock (MIT licence), adapted to this workflow. Build a prototype for class K2 and K3,
and for each open question about logic. For class K1, write the texts into the plan instead.

The facts of the UI are in [`.claude/workflow/config.md`](../../workflow/config.md), section
"Surfaces of the end user": UI source, demo data, dev server, screenshot tool. A key with the
value "none": skip the part that needs it and write "none in the config" into the review.

## Branch

1. Start from `main`:
   `git fetch origin main && git switch -c proto/<YYYY-MM-DD>-<slug> origin/main`.
   The UI is in the UI source of the config.
2. If the session may push only to one branch, ask the developer where the prototype goes.
3. Commit the run folder `<run folder>/<YYYY-MM-DD>-<slug>/` ([`SKILL.md`](SKILL.md)) on the same
   branch.
4. Do not merge the branch into `main`. The ADR names the branch (step 8).

## Select the branch of the prototype

| Question | Shape |
| --- | --- |
| "What should this look like?" | UI prototype |
| "Does this logic or state model work?" (matching, duplicate check, rules) | Logic prototype |

### UI prototype

- **Sub-shape A (preferred):** put the variants into an existing page of the UI source: a tab of
  an existing page or a page of the component catalog. Real header, real data shape, real density.
- **Sub-shape B:** a new page only if no existing page can hold it. Add the page to the routes of
  the app with a hash such as `#konto-prototyp`.
- Build up to 3 variants that differ in structure: layout, hierarchy of information, primary
  action. Variants that differ only in color or text are not variants.
- Select the variant with the search parameter before the hash:
  `<dev server URL>/?variant=B#<page>`. Add a small switch bar at the lower edge that the
  production build does not show (`import.meta.env.DEV`).
- Use the demo data of the config. The README of the UI source names the pages and the files.
  Real data of the end user never goes into a commit.
- Each variant follows the design standard and the language standard. A prototype is not an
  exception. Use the components that the design standard lists, for a chart too.
- Read the EUI page of each component before you use it (CR-15, IM-1). Use the props of the
  examples on the page. The plan, section "EUI pages", names the pages.

### Logic prototype

- One HTML file without a build step, or one script with a name that starts with `proto_`.
- Put the logic into a pure function or a small state machine without DOM access, so that the
  build step can take it over.
- Show the full state after each action. Give scenarios for the happy path, an edge case and a case
  that must fail.

## Check

1. Run the brief check of `AGENTS.md`: start the dev server of the config, open the changed page,
   read the console, select the changed feature once.
2. Render and look: run the screenshot tool of the config on the URL of each variant, for example
   `<screenshot tool> "<dev server URL>/?variant=A#<page>" <scratch>/a.png`. The header of the
   tool tells what it reports and what it does not check.
   Open the PNG. Name at least one defect, or tell for each item of this list why it does not
   apply: cut or overlapping text, a column that cannot be read, a chart that is too narrow
   (D-27), a second primary button (S-9), color as the only signal (A-10), an empty area without an
   empty state (ST-1), amounts in a different format (F-1). Repair, render again. Do this 2 times
   at maximum. If no browser or no screenshot tool is available, write "automatically checked,
   not visually checked" into the review.
3. Run the UI checker of the config on the changed files and repair each finding.

## Hand over

Give the developer the URL of each variant and one sentence about the difference. The useful
answer is often "the header from B with the table from C". Record the selected variant and the
reason in `plan.md`, section "Decisions".

## Do not

- Do not add tests to a prototype.
- Do not write to real data of the end user. Use in-memory state or the demo data.
- Do not copy the prototype into `main`. Write the code again in phase B of `develop`.
