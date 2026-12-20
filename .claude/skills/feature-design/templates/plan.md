# Plan: <title of the feature>

## 1. Goal

- End user: <who>
- Time of the end user: <how long, how often>
- Primary goal: <…>
- Secondary goals: <…>

## 2. Pattern and base

- Pattern: <PT-x> (pattern catalog of the config)
- Base in the code: <file, branch> — <reuse | adapt | build new>
- Data source: <MCP tool, query, export, custom entries>

## 3. Layout

<Sketch in text: rows from top to bottom, panels, controls. Name the layout of B-1a if it is a page.>

## 4. UI text

| Element | Text (German) | Rule |
| --- | --- | --- |
| Page title | <…> | L-3 |
| Primary button | <…> | V-10, S-4 |
| Empty state | <title, description, action> | ST-1 |
| Error message | <problem, cause, recommendation> | E-12 to E-14 |

## 5. Rules that apply

| Rule | How the design applies it |
| --- | --- |
| <ID> | <…> |

## 6. Budget

| Budget | Value in this design | Maximum |
| --- | --- | --- |
| BU-x | <…> | <…> |

## 7. Conflicts and gaps

| Rule or gap | Conflict | Decision of the developer |
| --- | --- | --- |
| <ID or "gap"> | <…> | <…> |

## 8. Prototype

- Needed: <yes, UI | yes, logic | no, reason>
- Branch: `proto/<YYYY-MM-DD>-<slug>`
- Variants: <A: …, B: …, C: …>

## 9. Decisions

Filled in step 5 (grilling) and step 6 (selected variant).

| # | Question | Answer | Rules |
| --- | --- | --- | --- |
| Q1 | <…> | <…> | <…> |

## 10. EUI pages

The EUI page of each component of the design (CR-15, IM-1), or "none" for a design without an
EUI component. Paths are under `https://eui.elastic.co/docs/`.

| Component | EUI page | Props used | "Do" and "Don't" items |
| --- | --- | --- | --- |
| <`EuiBasicTable`> | <`components/tables/basic/`> | <…> | <…> |
