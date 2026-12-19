"""Category suggestions from the book's history.

For a new row the book is asked: which account did earlier transactions on the
same bank account use for this counterparty? By counterparty IBAN first, by
payee name when the row or the history has no IBAN. A suggestion is made only
when the history is unambiguous; otherwise the alternatives are reported.
"""
from __future__ import annotations

from pathlib import Path

from beancount_mcp import history

GIRO = "Assets:Giro"
IBAN = "AT611904300234573201"
OTHER_IBAN = "DE89370400440532013000"

HEADER = """\
2020-01-01 open Assets:Giro EUR
2020-01-01 open Assets:Kreditkarte EUR
2020-01-01 open Assets:Sparen:Kind EUR
2020-01-01 open Expenses:Lebensmittel EUR
2020-01-01 open Expenses:Drogerie EUR
2020-01-01 open Expenses:Wohnen:Energie EUR
2020-01-01 open Expenses:Unclassified EUR
2020-01-01 open Expenses:Rounding EUR
2020-01-01 open Income:Gehalt EUR
"""


def txn(date, payee, amount, other, iban="", flag="*", account=GIRO):
    meta = f'\n  counterparty-iban: "{iban}"' if iban else ""
    return (
        f'{date} {flag} "{payee}" "{payee}"{meta}\n'
        f"  {account}  {amount} EUR\n"
        f"  {other}\n"
    )


def learn(tmp_path: Path, *txns: str, account: str = GIRO) -> history.History:
    main = tmp_path / "main.beancount"
    main.write_text(HEADER + "\n".join(txns))
    return history.load(main, account)


def test_same_iban_suggests_the_account_used_before(tmp_path):
    h = learn(
        tmp_path,
        txn("2026-01-05", "Wien Energie", "-80.00", "Expenses:Wohnen:Energie", IBAN),
        txn("2026-02-05", "WIEN ENERGIE GMBH", "-80.00", "Expenses:Wohnen:Energie", IBAN),
    )
    s = h.suggest(counterparty_iban="AT61 1904 3002 3457 3201", payee="Wien Energie Vertrieb")
    assert s.account == "Expenses:Wohnen:Energie"
    assert s.basis == "iban" and s.count == 2 and not s.ambiguous


def test_payee_name_is_used_without_an_iban(tmp_path):
    h = learn(
        tmp_path,
        txn("2026-01-05", "BILLA DANKT 4711", "-12.00", "Expenses:Lebensmittel"),
        txn("2026-01-09", "BILLA DANKT 0815", "-7.00", "Expenses:Lebensmittel"),
    )
    s = h.suggest(payee="BILLA DANKT 1234")
    assert s.account == "Expenses:Lebensmittel" and s.basis == "payee" and s.count == 2


def test_iban_row_falls_back_to_name_when_history_has_no_iban(tmp_path):
    # Books imported before IBANs were kept have names only.
    h = learn(tmp_path, txn("2026-01-05", "Wien Energie", "-80.00", "Expenses:Wohnen:Energie"))
    s = h.suggest(counterparty_iban=IBAN, payee="Wien Energie")
    assert s.account == "Expenses:Wohnen:Energie" and s.basis == "payee"


def test_iban_history_beats_name_history(tmp_path):
    h = learn(
        tmp_path,
        txn("2026-01-05", "PayPal", "-20.00", "Expenses:Drogerie", IBAN),
        txn("2026-01-06", "PayPal", "-30.00", "Expenses:Lebensmittel"),
    )
    assert h.suggest(counterparty_iban=IBAN, payee="PayPal").account == "Expenses:Drogerie"


def test_different_accounts_make_it_ambiguous(tmp_path):
    h = learn(
        tmp_path,
        txn("2026-01-05", "PayPal", "-20.00", "Expenses:Drogerie", IBAN),
        txn("2026-01-06", "PayPal", "-30.00", "Expenses:Lebensmittel", IBAN),
        txn("2026-01-07", "PayPal", "-30.00", "Expenses:Lebensmittel", IBAN),
    )
    s = h.suggest(counterparty_iban=IBAN, payee="PayPal")
    assert s.account is None and s.ambiguous
    assert s.alternatives == {"Expenses:Lebensmittel": 2, "Expenses:Drogerie": 1}
    assert list(s.alternatives) == ["Expenses:Lebensmittel", "Expenses:Drogerie"]


def test_transfers_to_asset_accounts_count(tmp_path):
    h = learn(tmp_path, txn("2026-01-23", "Sparbuch Kind", "-100.00", "Assets:Sparen:Kind"))
    assert h.suggest(payee="Sparbuch Kind").account == "Assets:Sparen:Kind"


def test_income_is_learned_too(tmp_path):
    h = learn(tmp_path, txn("2026-01-30", "EMPLOYER GMBH", "3000.00", "Income:Gehalt", OTHER_IBAN))
    assert h.suggest(counterparty_iban=OTHER_IBAN, payee="Employer").account == "Income:Gehalt"


def test_placeholders_flags_and_splits_teach_nothing(tmp_path):
    split = (
        '2026-01-08 * "HOFER" "HOFER"\n'
        "  Assets:Giro  -30.00 EUR\n"
        "  Expenses:Lebensmittel  20.00 EUR\n"
        "  Expenses:Drogerie  10.00 EUR\n"
    )
    h = learn(
        tmp_path,
        txn("2026-01-05", "SPAR", "-5.00", "Expenses:Unclassified"),
        txn("2026-01-06", "BIPA", "-5.00", "Expenses:Drogerie", flag="!"),
        split,
    )
    assert h.suggest(payee="SPAR") is None
    assert h.suggest(payee="BIPA") is None
    assert h.suggest(payee="HOFER") is None


def test_rounding_leg_does_not_make_a_split(tmp_path):
    t = (
        '2026-01-08 * "Wise" "Wise"\n'
        "  Assets:Giro  -30.00 EUR\n"
        "  Expenses:Lebensmittel  29.99 EUR\n"
        "  Expenses:Rounding  0.01 EUR\n"
    )
    assert learn(tmp_path, t).suggest(payee="Wise").account == "Expenses:Lebensmittel"


def test_only_the_imported_bank_account_teaches(tmp_path):
    h = learn(
        tmp_path,
        txn("2026-01-05", "BILLA", "-12.00", "Expenses:Lebensmittel", account="Assets:Kreditkarte"),
    )
    assert h.suggest(payee="BILLA") is None


def test_unknown_counterparty_has_no_suggestion(tmp_path):
    h = learn(tmp_path, txn("2026-01-05", "BILLA", "-12.00", "Expenses:Lebensmittel"))
    assert h.suggest(counterparty_iban=IBAN, payee="Neuer Laden") is None
    assert h.suggest() is None


def test_closed_accounts_are_not_suggested(tmp_path):
    h = learn(
        tmp_path,
        txn("2026-01-05", "BILLA", "-12.00", "Expenses:Drogerie"),
        "2026-02-01 close Expenses:Drogerie\n",
    )
    assert h.suggest(payee="BILLA") is None
