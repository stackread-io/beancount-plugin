# plugin/ui: reusable EUI components

This package holds one reusable React component for each of the patterns PT-7 to PT-11
([`dev/design/patterns.md`](../../dev/design/patterns.md)). Each component applies the
[design standard](../../dev/design-standard.md) and the
[language standard](../../dev/language-standard.md) once. A catalog page shows each component with
demo data. The decisions are in spec #41 and
[ADR 0005](../../dev/adr/0005-eui-component-library.md).

The end user does not see this package yet. It has no real book data.

## Commands

Run these commands in `plugin/ui/`:

| Command | Result |
| --- | --- |
| `npm ci` | Installs the dependencies from `package-lock.json`. |
| `npm run dev` | Starts the catalog page on <http://localhost:5173/#rahmen>. |
| `npm test` | Runs the unit tests (Vitest, Testing Library). |
| `npm run build` | Runs the type check, then builds the catalog page into `dist/`. |

`tools/check.sh` runs `npm run build` and `npm test` in step 3
([Tests](../../dev/README.md#tests)). `tools/check_ui_standard.py --all` checks the text of
`src/**/*.ts` and `src/**/*.tsx`.

## Contents

| Path | Content |
| --- | --- |
| `src/frame/AppFrame.tsx` | `AppFrame` (PT-11): two header rows, breadcrumbs, side menu. |
| `src/frame/menu.ts` | Types of the menu configuration (`MenuConfig`, `MenuGroup`, `MenuLink`, `Crumb`, `PageLink`) and `menuLinks()`. |
| `src/event/EventDetailPage.tsx` | `EventDetailPage` (PT-9): title sentence, status badge, one primary action, tabs, facts, chart panel, history panel. |
| `src/event/ThresholdChart.tsx` | `ThresholdChart` (PT-9): actual and plan over time, a band above the threshold and a marker. |
| `src/format.ts` | Shared format functions for amounts, whole amounts, counts, changes, dates, long dates and months (F-13), and `dayTimestamp()` for the x values of a time chart. |
| `src/i18n.ts` | German texts for the English defaults of EUI (CR-1). |
| `src/catalog/` | The catalog page. It follows `location.hash`. `catalogPages` in `Catalog.tsx` maps each hash to its page. The part of the hash after `/` goes to the page as `subPath`, for example the tab in `#ereignis/plan`. |
| `src/demo/` | Demo data and the demo menu of the catalog page. |
| `src/test/setup.ts` | Setup of the unit tests: DOM matchers, cleanup, `matchMedia` and `ResizeObserver` for jsdom. |

## Use AppFrame

1. Wrap the app in `EuiProvider` and in `EuiContext` with `i18n={{ mapping: euiI18nMapping }}`
   (see `src/main.tsx`).
2. Write the menu as a `MenuConfig` object. A group title labels the group and is not a link.
3. Give `AppFrame` the menu, the hash of the current page, the home hash and the breadcrumbs. The
   last breadcrumb is the current page. `AppFrame` removes its link (PG-2).
4. Put `EuiPageTemplate.Header` and `EuiPageTemplate.Section` elements into `AppFrame` as children.

## Use EventDetailPage and ThresholdChart

1. Import the CSS file of `@elastic/charts` for the color mode once in the app:
   `dist/theme_only_light.css` or `dist/theme_only_dark.css`. Without it, the chart stays empty.
   The catalog page has only the light mode (see `src/main.tsx`).
2. Format each value with `src/format.ts` before you give it to the page (F-13). Use
   `formatWholeAmount()` in the title, the facts and the chart (F-5).
3. Give `EventDetailPage` 3 facts at maximum. The page adds the status as the fourth fact (BU-5).
4. Give `tabHref` a function that puts the tab into the hash, so a reload shows the same tab
   (PG-3).
5. Give `ThresholdChart` a title with the measure, the unit and the period (D-7), a description
   with the main message (D-33) and a text that explains the band without color (CR-4, D-36).

## Add a component

1. Read the EUI page of each component that you use (CR-15, IM-1). The pages are in section 16 of
   [`implementation.md`](../../dev/design-standard/implementation.md).
2. Start the file with a comment that names the EUI pages and the rules that it applies.
3. Import only React, `@elastic/eui` and `@elastic/charts`. Do not import an app framework.
4. Format each value with a function of `src/format.ts`. Do not format inside a component (F-13).
5. Use only theme tokens for colors, fonts and spacing (AP-15, B-7).
6. Add the EUI tokens that the component renders to `src/i18n.ts`. The tokens are in
   `node_modules/@elastic/eui/i18ntokens.json`.
7. Add a test next to the file: `<Name>.test.tsx`.
8. Add a page to `src/catalog/`, its hash to `catalogPages` in `src/catalog/Catalog.tsx` and its
   link to `src/demo/menu.ts`.
9. Run `python3 tools/check_ui_standard.py <files>` and `tools/check.sh`.
