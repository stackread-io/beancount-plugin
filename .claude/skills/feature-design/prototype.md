# Step 6: Prototype on a throwaway branch

A prototype is throwaway code that answers one question. This step follows the skill `prototype`
by Matt Pocock (MIT licence), adapted to this repository. Build a prototype for class K2 and K3,
and for each open question about logic. For class K1, write the texts into the plan instead.

## Branch

1. Start from `main`:
   `git fetch origin main && git switch -c proto/<YYYY-MM-DD>-<slug> origin/main`.
   The report UI is in `plugin/ui/`.
2. If the session may push only to one branch, ask the developer where the prototype goes.
3. Commit the run folder `dev/design/runs/<YYYY-MM-DD>-<slug>/` on the same branch.
4. Do not merge the branch into `main`. The ADR names the branch (step 8).

## Select the branch of the prototype

| Question | Shape |
| --- | --- |
| "What should this look like?" | UI prototype |
| "Does this logic or state model work?" (schedule matching, duplicate check, rules) | Logic prototype |

### UI prototype

- **Sub-shape A (preferred):** put the variants into an existing page of `plugin/ui/`: a tab of
  the page "Jahresbericht" (`plugin/ui/src/report/`) or a page of the catalog (`catalogPages` in
  `plugin/ui/src/catalog/Catalog.tsx`). Real header, real data shape, real density.
- **Sub-shape B:** a new page only if no existing page can hold it. Add the page to `appPages` in
  `plugin/ui/src/app/App.tsx` with a hash such as `#konto-prototyp`.
- Build up to 3 variants that differ in structure: layout, hierarchy of information, primary
  action. Variants that differ only in color or text are not variants.
- Select the variant with the search parameter before the hash:
  `http://localhost:5173/?variant=B#bericht/ausgaben`. Add a small switch bar at the lower edge
  that the production build does not show (`import.meta.env.DEV`).
- Use the demo data in `plugin/ui/src/demo/`. The hashes of the pages are in
  [`plugin/ui/README.md`, "Commands"](../../../plugin/ui/README.md#commands), the files in
  ["Contents"](../../../plugin/ui/README.md#contents). To look at a real book, follow
  ["Show a local book"](../../../plugin/ui/README.md#show-a-local-book). The local book never goes
  into a commit.
- Each variant follows the design standard and the language standard. A prototype is not an exception. Use the components of
  these tables:
  - section 21 (`dev/design-standard/components.md`),
  - section 22 (`dev/design-standard/components-charts.md`) for a chart,
  - section 23 (`dev/design-standard/components-chat.md`) for a chat.
- Read the EUI page of each component before you use it (CR-15, IM-1). Use the props of the
  examples on the page. The plan, section "EUI pages", names the pages.

### Logic prototype

- One HTML file without a build step, or one Python script under `tools/` with a name that starts
  with `proto_`.
- Put the logic into a pure function or a small state machine without DOM access, so that the
  build step can take it over.
- Show the full state after each action. Give scenarios for the happy path, an edge case and a case
  that must fail.

## Check

1. Run the brief check of `AGENTS.md`: start `npm run dev`, open the changed page, read the
   console, select the changed feature once.
2. Render and look:
   `node tools/ui_look.mjs "http://localhost:5173/?variant=A#bericht/ausgaben" <scratch>/a.png`.
   The script writes a screenshot at scale 1. It reports console errors, horizontal overflow,
   text wider than its element (`cutText`), text that a container clips (`clippedText`) and
   controls without a name. The header of `tools/ui_look.mjs` gives the details. The script does
   not check text in a `canvas` or an `svg`, or overlapping text.
   Open the PNG. Name at least one defect, or tell for each item of this list why it does not
   apply: cut or overlapping text, a column that cannot be read, a chart that is too narrow
   (D-27), a second primary button (S-9), color as the only signal (A-10), an empty area without an
   empty state (ST-1), amounts in a different format (F-1). Repair, render again. Do this 2 times
   at maximum. If no browser is available, write "automatisch geprüft, nicht visuell geprüft" into
   the review.
3. Run `python3 tools/check_ui_standard.py <changed files>` and repair each finding.

## Hand over

Give the developer the URL of each variant and one sentence about the difference. The useful
answer is often "the header from B with the table from C". Record the selected variant and the
reason in `plan.md`, section "Decisions".

## Do not

- Do not add tests to a prototype.
- Do not write to a real book. Use in-memory state or the demo data.
- Do not copy the prototype into `main`. Write the code again in phase B of `develop`.
