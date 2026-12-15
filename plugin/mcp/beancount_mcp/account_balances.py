"""The balance of each account that holds money or a debt.

The page of a plan draft shows the accounts of the household next to the
debts of the plan (spec #134, ticket #191). ``list_balances`` reads each open
``Assets`` and ``Liabilities`` account with its balance of today in the
operating currency of the book. It writes nothing.
"""
from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

from .debts import _Book, labels_of

_KINDS = {"Assets": "asset", "Liabilities": "liability"}


class AccountBalance(BaseModel):
    """One account with its balance."""

    account: str
    name: str = Field(description="The short name of the account.")
    kind: Literal["asset", "liability"] = Field(
        description='"asset": an `Assets` account. "liability": a `Liabilities` account.'
    )
    balance: Decimal = Field(
        description="The balance in the currency of the book, with the sign of the book: "
        "a debt is below 0."
    )


class AccountBalances(BaseModel):
    """The balances of the `Assets` and `Liabilities` accounts of the book."""

    as_of: str = Field(description="The ISO date of the balances.")
    currency: str = Field(description="The operating currency of the book.")
    accounts: list[AccountBalance] = Field(description="The accounts in the order of their names.")


def list_balances(ledger, today: date | None = None) -> AccountBalances:
    """Each open `Assets` and `Liabilities` account with its balance up to ``today``.

    Only postings in the operating currency count. An account whose postings
    are all in a different currency is not in the list: the page does not
    convert a currency (F-6).
    """
    today = today or date.today()
    book = _Book(ledger)
    balances: dict[str, Decimal] = {}
    foreign: set[str] = set()
    for entry in book.entries:
        if not isinstance(entry, book._transaction) or entry.date > today:
            continue
        for posting in entry.postings:
            if posting.units is None or posting.account.split(":")[0] not in _KINDS:
                continue
            if posting.units.currency == book.operating:
                balances[posting.account] = balances.get(posting.account, Decimal(0)) + posting.units.number
            else:
                foreign.add(posting.account)
    accounts = sorted(
        account for account in book.opens
        if account.split(":")[0] in _KINDS
        and account not in book.closed
        and (account in balances or account not in foreign)
    )
    names = labels_of(accounts)
    return AccountBalances(
        as_of=today.isoformat(),
        currency=book.operating,
        accounts=[
            AccountBalance(
                account=account,
                name=names[account],
                kind=_KINDS[account.split(":")[0]],
                balance=balances.get(account, Decimal(0)).quantize(Decimal("0.01")),
            )
            for account in accounts
        ],
    )
