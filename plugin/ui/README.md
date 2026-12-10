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
| `src/format.ts` | Shared format functions for amounts, counts, changes, dates and months (F-13). |
| `src/i18n.ts` | German texts for the English defaults of EUI (CR-1). |
| `src/catalog/` | The catalog page. It follows `location.hash`. `catalogPages` in `Catalog.tsx` maps each hash to its page. |
| `src/demo/` | Demo data and the demo menu of the catalog page. |
| `src/test/setup.ts` | Setup of the unit tests: DOM matchers, cleanup, `matchMedia` for jsdom. |

## Use AppFrame

1. Wrap the app in `EuiProvider` and in `EuiContext` with `i18n={{ mapping: euiI18nMapping }}`
   (see `src/main.tsx`).
2. Write the menu as a `MenuConfig` object. A group title labels the group and is not a link.
3. Give `AppFrame` the menu, the hash of the current page, the home hash and the breadcrumbs. The
   last breadcrumb is the current page. `AppFrame` removes its link (PG-2).
4. Put `EuiPageTemplate.Header` and `EuiPageTemplate.Section` elements into `AppFrame` as children.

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
