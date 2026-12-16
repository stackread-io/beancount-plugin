"""The schedules of the book as data: the result of the tool `list_schedules`.

The browser page "Daueraufträge" (plugin/ui) reads this result (spec #136, Q9; ADR 0011,
layer L2). The Pydantic model is the contract with the page: tools/gen_ui_types.py writes the
TypeScript types from it. Add a field for a new need. Do not change a field.

The tool reads the schedules as the tool `report_book` reads them (`reportbook.build()`): the
`custom "schedule"` entries of the book, or, when the book has none, the monthly payments that
`find_schedules()` finds. The page computes the status of the next payment with the logic of the
forecast (`upcomingPayments` in plugin/ui/src/report/forecast.ts). For that, the result has the
last booked day and the transactions of the accounts of the schedules, not a computed status.
"""
from __future__ import annotations

import datetime as dt
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field

from . import reportbook

ScheduleSource = Literal["book", "found"]


class ScheduleEntry(reportbook.ReportSchedule):
    """One schedule of the book."""

    source: ScheduleSource = Field(
        description='`book`: a `custom "schedule"` entry of the book. `found`: the book has no '
                    "such entry, and the tool found the monthly payment in the transactions of "
                    f"the last {reportbook.MONTHS_TO_FIND} complete months.")


class ScheduleList(BaseModel):
    """The result of the tool `list_schedules`."""

    today: str = Field(
        description="The ISO date of the last booked day of the bank account. The transactions "
                    "are complete up to this day.")
    schedules: list[ScheduleEntry] = Field(
        description="The schedules of the book.")
    transactions: list[reportbook.ReportTransaction] = Field(
        description="The transactions of the bank account on the accounts of the schedules, "
                    "from 1 January of the year of `today` to `today`.")


def listing(path: str | Path, *, current: dt.date | None = None) -> ScheduleList:
    """The schedules of the book with the main file `path`.

    `current` is the current date; the tests set it. A book that the report cannot read (for
    example a book without a transaction on a bank account) gives the `custom "schedule"`
    entries without transactions, and the current date as `today`.
    """
    current = current or dt.date.today()
    try:
        export = reportbook.build(path, current=current)
    except reportbook.ReportBookError:
        return _without_report(path, current)
    source: ScheduleSource = "found" if export.found_schedules else "book"
    accounts = {schedule.account for schedule in export.book.schedules}
    return ScheduleList(
        today=export.book.today,
        schedules=[ScheduleEntry(**schedule.model_dump(), source=source) for schedule in export.book.schedules],
        transactions=[item for item in export.book.transactions if item.account in accounts],
    )


def _without_report(path: str | Path, current: dt.date) -> ScheduleList:
    """The `custom "schedule"` entries of the book, without transactions."""
    from beancount import loader

    entries, _errors, _options = loader.load_file(str(path))
    _budget, schedules, _notes = reportbook.read_custom(entries, current.year, 3, [])
    return ScheduleList(
        today=current.isoformat(),
        schedules=[ScheduleEntry(**{"year": None, **schedule}, source="book") for schedule in schedules],
        transactions=[],
    )
