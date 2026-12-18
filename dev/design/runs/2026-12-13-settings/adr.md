# ADR <NNNN>: Settings pages show the book, the rules and the schedules, read only

Status: accepted, 2026-12-14

The first ticket of spec #136 copies this ADR to `dev/adr/` and gives it the next free number.

## Context

Spec #136 fills the section "Einstellungen" of the side menu (spec #131, ADR 0010) with three
pages: "Allgemein" (`#einstellungen/allgemein`), "Regeln" (`#regeln`) and "Daueraufträge"
(`#einstellungen/dauerauftraege`). UI class K3: two new pages and one changed page. The questions
of the design: what "Allgemein" shows and in which form, how "Regeln" shows the order in which the
book applies the rules, and how "Daueraufträge" shows each schedule, its next payment and the
source of the schedules. The app has no write action from the browser (spec #71, Q7).

## Decision

- All three pages only read. Each page tells the chat action in a sentence, without a button
  (ST-2, BU-4).
- "Allgemein" is a page of facts of one object, a new pattern PT-15 "Facts of one object". It has
  one `EuiPanel` for each group, with an `h2`, an `EuiDescriptionList`
  (`type="responsiveColumn"`) and the chat sentence under the list (variant A). Groups:
  "Haushaltsbuch" (Name, Ort with a copy button and the source of the location, Währung),
  "Inhalt" (Konten, Buchungen, Erste Buchung, Letzte Buchung, Letzte Änderung) and "Benutzer"
  (Name). No language, display mode or target group (P-2, V-11).
- The data of "Allgemein" comes from a new read tool `book_info`. The user name is the key `user`
  in `~/.beancount/config.json`; a new chat tool `set_user_name` writes it. The header shows the
  title of the book and the user name.
- "Regeln" keeps the columns of spec #71, Q8, and gets a first column "Reihenfolge" with a help
  icon (H-4, H-5). The list sorts by it (PG-9, R4). A rule that the book skips has no order and
  stands after the active rules.
- "Daueraufträge" is a list (PT-10) with the columns "Empfänger", "Kategorie", "Nächster Termin",
  "Status", "Betrag" and "Wiederholung", sorted by the next date (PG-9). The status of the next
  payment uses the texts of `forecast.ts` (V-11): "Überfällig", "Fällig", "Geplant", "Bezahlt",
  and "Beendet" for a single payment of a past year (CR-4, HS-1 to HS-3, HS-9).
- The data of "Daueraufträge" comes from a new read tool `list_schedules` with a field `source`
  (`book` or `found`). With `found`, a callout "Aus den Buchungen erkannt" stands between the
  page header and the list (E-13).
- No detail flyout in this spec (PT-8 later).

## Alternatives

- "Allgemein" variant B, a read-only form with `EuiDescribedFormGroup`: rejected. Its read-only
  fields look like inputs that the end user can change.
- "Regeln" as one sentence for each rule ("Empfänger enthält … → Kategorie …"): rejected. The
  columns of spec #71, Q8 stay, and search and filters work on them.
- "Daueraufträge" under "Budget" or "Plan", as in other products (REF-A10, REF-F3): rejected. The
  menu of spec #131 and ADR 0010 stay.
- The user name from the operating system: rejected. The end user chooses the name.

## Consequences

- R6 of spec #136 changes: a schedule has no name and no bank account; the list shows the payee
  and the category.
- `ListPage` gets a place for a callout between the page header and the list.
- `dev/design/patterns.md` gets PT-15. `dev/design-standard/implementation.md` (IM-1) gets rows
  for `EuiDescriptionList` and `EuiCopy`.
- The demo source gives the rules in the order of `list_rules`.
- The status "Bezahlt" shows only for a payment that is booked before its date; a booked payment
  of this month moves the row to its next date.

## Sources

- Prototype and run folder: branch `proto/2026-12-13-settings`, folder
  `dev/design/runs/2026-12-13-settings/`
- References: REF-A10, REF-FV1, REF-F3, REF-Y12, REF-B1, REF-E11
