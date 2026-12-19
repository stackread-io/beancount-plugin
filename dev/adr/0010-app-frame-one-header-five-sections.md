# ADR 0010: App frame with one header and a side menu of five sections

Status: accepted, 2026-12-12. Changes decision 4 of
[ADR 0041](0041-eui-component-library.md): one header row, no breadcrumbs.

## Context

The developer described the first journey of an end user (specs #129 to #136). After
`/beancount:init`, the end user opens the app and sees a frame with one white header and a side
menu with the sections Budget, Accounts, Plan, Reports and Settings. Today `AppFrame` (PT-11,
[ADR 0041](0041-eui-component-library.md)) has a dark header row with a sitewide search, a light
row with breadcrumbs, and a menu with 2 groups. UI class K3: the app gets a new frame and new
top-level sections. Spec #131.

## Decision

- One fixed `EuiHeader` with `theme="default"`. Left: the logo link "Beancount", a vertical line,
  the book button. Right, from the right: user menu, docs link, changelog link, language, high
  contrast, dark or light.
- No breadcrumbs and no sitewide search. This changes PG-2 and PT-11 (instruction of the
  developer). A sub-page has a link "Zurück zu …" above its title.
- Variant A of the prototype: `EuiSideNav` with 5 root items that are labels with an icon, and
  all links visible. Sections and links, in German (CR-1): Budget (Übersicht, Prognose), Konten
  (Kontenplan, Journal, Ereignisse), Plan (Neuer Plan, Aktiver Plan), Berichte (Jahresbericht),
  Einstellungen (Allgemein, Regeln, Daueraufträge).
- The pages of today move: "Bericht" is "Berichte › Jahresbericht", "Buchungen" is "Konten ›
  Journal", "Regeln" is "Einstellungen › Regeln". The page title is the menu label (V-11).
- A page that a later spec builds shows `EuiPageTemplate.EmptyPrompt`: what the page shows and
  what the end user does in the chat until then (ST-1 to ST-3).
- The book button shows the open book. Its popover lists the books (one today) and tells how to
  create a book in the chat. Spec #37 adds the switch and the action.
- The app has a dark mode and a high contrast mode. `EuiProvider` gets `colorMode` and
  `highContrastMode`. The first value is the system setting. The app stores the choice in
  `localStorage`. The label of each toggle names the action; no `aria-pressed`.
- The language control shows "Deutsch (Österreich)" as the only language. Spec #12 adds more.
- The user menu shows the name "Benutzer" (spec #136 gives the name) and "Einstellungen öffnen".
- Below the breakpoint `m`, the display controls and the two links move into the user menu.
- The logo is an EUI icon until the developer gives an SVG file.
- The catalog (`katalog.html`) uses the same `AppFrame`.

## Alternatives

- Variant B: one root item, sections that are links and collapse. Shorter menu, but a page of a
  different section needs 2 clicks, and a section title is a link and a label at the same time.
- Variant C: the display controls only in the user menu. The developer listed them as header
  controls.
- `EuiCollapsibleNav`: not used. The developer named the complex side nav.
- English labels: not used. CR-1 requires German; spec #12 has the second language.

## Consequences

- The first ticket changes the standards: PT-11, PG-2, the IM-1 rows "Page" and "App frame", new
  rules for the display modes, for icon buttons, for links that leave the app and for a slash
  command in UI text, and new glossary rows.
- `AppFrame` loses `breadcrumbs`, `pageLink` and `onNavigate`. `Crumb` and `PageLink` go away.
- The charts must load the CSS file of the active color mode.
- A contrast test must cover the light, dark and high contrast mode.
- Accepted conflicts: H-15a (the docs control opens external docs), IM-1 (`EuiSideNav` without a
  visible `heading`).
- Findings of the prototype for the build are in `plan.md`, section 9.

## Sources

- Prototype and run folder: branch `claude/zealous-ritchie-xaiq6y`, folder
  `dev/design/runs/2026-12-12-app-frame/` (`plan.md`, `research.md`, `review.md`, `screenshots/`).
- References: REF-E8, REF-E9.
