# ADR 0041: Reusable EUI components in plugin/ui

Status: accepted, 2026-12-10

This ADR first had the number 0005. Spec #336 gave it the number of spec #41, 0041, because a
second ADR had the number 0005. PR #58 closed ticket #42 of spec #41.

## Context

The developer gave four Kibana screenshots and asked for design patterns from them. In the
grilling, the request grew: reusable EUI components for these patterns, a page frame with the side
menu of screenshot 3, a rule that makes the EUI documentation mandatory, and later a rebuild of the
report UI prototype from the components.

Before this decision, the EUI code was only in two places. The report UI prototype is a throwaway
branch (`claude/wonderful-feynman-036dsc`). An earlier private EUI project of the developer has pages
without reusable components. `main` had no React package. UI class: K3, because a catalog page
shows the components.

## Decision

1. Add five patterns to `dev/design/patterns.md`: PT-7 grouped table with trend, PT-8 detail
   flyout, PT-9 event detail page with a threshold chart, PT-10 list page, PT-11 app frame.
2. Build one component for each pattern in a new package `plugin/ui/` on `main`: Vite, React 18,
   `@elastic/eui` 124, `@elastic/charts` 74, Vitest. The components import only React, EUI and
   the charts library.
3. PT-10 is the base for all lists. `ListTable` (toolbar, count line, table, pagination, empty
   state) and `ListPage` (page header, optional metric row, `ListTable`). One configuration object
   per data type sets the columns, filters, statuses and actions. The component applies CR-8,
   CR-9, TB-1 to TB-12, PG-4 to PG-11, FL-9 and ST-1. The lists of PT-2, PT-4, PT-5 and PT-6 use
   it.
4. PT-11 uses `EuiPageTemplate` with `.Sidebar` and `EuiSideNav`, two header rows and
   breadcrumbs (PG-2). No footer, no hamburger menu.
5. New rule CR-15 (short form) and IM-1 (full text): read the page of each EUI component on
   `eui.elastic.co/docs` before you design or build with it. The rule goes into 10 places of the
   workflow (`plan.md`, section 5).
6. No prototype. The screenshots set the layouts. The catalog page of `plugin/ui/` is the object of
   the review in each PR.

## Alternatives

- Patterns in the docs only, without components: not selected. The developer wants reuse.
- Components only on the prototype branch: not selected. They are then not reusable on `main`.
- A separate package for several projects now: not selected. Only one project needs the
  components today. The import rule (no app framework) keeps this path open.
- Copy of the list page of the private project: not selected. It has differences from CR-8,
  CR-9, PG-4, PG-6 and PG-11, and English UI text. The structure is the model; the code is new.
- A row of metrics as a fixed part of PT-10: not selected (AP-1). The metric row is optional.

## Consequences

- `tools/check.sh` builds and tests `plugin/ui/`. `tools/check_ui_standard.py --all` reads
  `plugin/ui/src/`.
- `plugin/ui/` has its own shared format module (F-13). It does not import the prototype.
- The rebuild of the report UI prototype is a separate spec after the merge of these tickets.
- Accepted conflict: the optional metric row under the page title (AP-1, B-1). A data type shows it
  only if it answers the primary goal of the page. Each metric has its own panel (B-6).
- The change indicator in a cell, the reason sentence with value tokens, the threshold band and
  the status badge with a menu have no rule yet. The patterns describe them. A separate spec adds
  rules.

## Sources

- Run folder: branch `claude/eui-design-patterns-hzmeoy`, folder
  `dev/design/runs/2026-12-10-eui-patterns/`. No prototype branch.
- References: REF-E3 to REF-E8 in `dev/design/references.md`.
