"""The data of a debt: list_debts and set_debt_data (ticket #184, spec #134 Q6)."""
from __future__ import annotations

import json
from datetime import date
from decimal import Decimal

import pytest

from beancount_mcp import debts
from beancount_mcp.ledger import Ledger, LedgerError

import gitbook

LOAN = "Liabilities:Bank:Kredit"
CARD = "Liabilities:Kreditkarte"

OPEN = """\
2020-01-01 open Assets:Giro EUR
2020-01-01 open Liabilities:Bank:Kredit EUR
2020-01-01 open Liabilities:Kreditkarte EUR
2020-01-01 open Liabilities:Privat:Darlehen EUR
2020-01-01 open Expenses:Food
2020-01-01 open Equity:Opening"""

BOOKED = """\
2026-01-01 * "Kredit"
  Assets:Giro               12000.00 EUR
  Liabilities:Bank:Kredit  -12000.00 EUR

2026-02-01 * "Einkauf"
  Expenses:Food               1234.56 EUR
  Liabilities:Kreditkarte    -1234.56 EUR

2026-02-03 * "Darlehen"
  Assets:Giro                  500.00 EUR
  Liabilities:Privat:Darlehen -500.00 EUR

2026-03-03 * "Darlehen zurück"
  Assets:Giro                 -500.00 EUR
  Liabilities:Privat:Darlehen  500.00 EUR"""


@pytest.fixture
def root(book, isolated_home):
    assert book.open_accounts(OPEN).startswith("Committed")
    assert book.add_transactions(BOOKED).startswith("Committed")
    return isolated_home / ".beancount" / "main"


def listed(book) -> dict[str, dict]:
    return {row["account"]: row for row in book.list_debts().model_dump()["debts"]}


def preview(book, *args) -> dict:
    return json.loads(book.set_debt_data(*args))


def confirm(book, proposal: dict) -> dict:
    return json.loads(book.set_debt_data("", "", "", proposal["proposal_id"]))


# ---- list_debts -------------------------------------------------------------
def test_a_debt_has_a_positive_balance_and_a_short_name(book, root):
    loan = listed(book)[LOAN]
    assert loan["name"] == "Kredit"
    assert loan["balance"] == "12000.00"
    assert loan["currency"] == "EUR"
    assert loan["text"]["balance"] == "12.000,00 €"


def test_missing_values_have_a_marker(book, root):
    loan = listed(book)[LOAN]
    assert loan["interest_rate"] is None and loan["minimum_payment"] is None
    assert loan["missing"] == ["interest_rate", "minimum_payment"]
    assert loan["text"]["interest_rate"] == "fehlt"
    message = book.list_debts().model_dump()["message"]
    assert message.startswith("2 Schulden. Es fehlt: Kredit (Zinssatz und Mindestrate)")


def test_an_account_with_a_balance_of_0_is_not_listed(book, root):
    assert sorted(listed(book)) == [LOAN, CARD]


def test_a_book_without_debts_says_so(book):
    out = book.list_debts().model_dump()
    assert out["debts"] == []
    assert out["message"].startswith("Keine Schulden gefunden.")


def test_a_transaction_after_today_does_not_count(book, root):
    out = debts.list_debts(Ledger(root), today=date(2026, 1, 15))
    assert [row["account"] for row in out["debts"]] == [LOAN]


def test_two_accounts_with_the_same_last_part_get_two_parts(book, root):
    book.open_accounts("2020-01-01 open Liabilities:Auto:Kredit EUR")
    book.add_transactions(
        '2026-03-01 * "Auto"\n  Assets:Giro  900.00 EUR\n  Liabilities:Auto:Kredit  -900.00 EUR'
    )
    rows = listed(book)
    assert rows[LOAN]["name"] == "Bank Kredit"
    assert rows["Liabilities:Auto:Kredit"]["name"] == "Auto Kredit"


def test_a_value_of_the_book_that_is_not_usable_is_missing_with_a_reason(book, root):
    path = root / "accounts.beancount"
    path.write_text(path.read_text().replace(
        f"open {LOAN} EUR", f'open {LOAN} EUR\n  zinssatz: 140\n  mindestrate: "viel"'
    ))
    gitbook.commit_all(root, "Hand edit")
    loan = listed(book)[LOAN]
    assert loan["missing"] == ["interest_rate", "minimum_payment"]
    assert len(loan["problems"]) == 2


# ---- set_debt_data: preview and commit ------------------------------------------
def test_the_first_call_is_a_preview_and_writes_nothing(book, root):
    before = gitbook.head(root)
    out = preview(book, LOAN, "4,5", "150")
    assert out["written"] is False and out["proposal_id"].startswith("dbt_")
    assert out["entry_before"] == f"2020-01-01 open {LOAN} EUR"
    assert out["entry_after"] == (
        f"2020-01-01 open {LOAN} EUR\n  zinssatz: 4.5\n  mindestrate: 150.00"
    )
    assert out["message"] == (
        "Vorschau für Kredit, noch nichts geschrieben: "
        "Zinssatz 4,5 % pro Jahr (bisher: fehlt), "
        "Mindestrate 150,00 € pro Monat (bisher: fehlt)."
    )
    assert gitbook.head(root) == before and gitbook.is_clean(root)
    assert listed(book)[LOAN]["missing"] == ["interest_rate", "minimum_payment"]


def test_the_second_call_writes_both_values_as_one_commit(book, root):
    count = len(gitbook.subjects(root))
    done = confirm(book, preview(book, LOAN, "4,5", "150"))
    assert done["written"] is True and done["commit"]
    assert done["message"] == (
        "Kredit gespeichert: Zinssatz 4,5 % pro Jahr, Mindestrate 150,00 € pro Monat."
    )
    text = (root / "accounts.beancount").read_text()
    assert f"open {LOAN} EUR\n  zinssatz: 4.5\n  mindestrate: 150.00\n" in text
    Ledger(root).validate()  # bean-check passes
    subjects = gitbook.subjects(root)
    assert len(subjects) == count + 1
    assert subjects[0] == f"Set zinssatz and mindestrate of {LOAN}"
    assert gitbook.is_clean(root)

    loan = listed(book)[LOAN]
    assert (loan["interest_rate"], loan["minimum_payment"]) == ("4.5", "150.00")
    assert loan["missing"] == []
    assert loan["text"]["interest_rate"] == "4,5 % pro Jahr"
    assert loan["text"]["minimum_payment"] == "150,00 € pro Monat"

    from beancount import loader
    from beancount.core import data
    entries, errors, _ = loader.load_file(str(root / "main.beancount"))
    meta = next(e for e in entries if isinstance(e, data.Open) and e.account == LOAN).meta
    assert not errors
    assert (meta["zinssatz"], meta["mindestrate"]) == (Decimal("4.5"), Decimal("150.00"))


def test_revert_of_the_commit_makes_both_values_missing_again(book, root):
    done = confirm(book, preview(book, LOAN, "4,5", "150"))
    assert book.revert(done["commit"]).message.startswith("Reverted")
    assert listed(book)[LOAN]["missing"] == ["interest_rate", "minimum_payment"]


def test_a_preview_cannot_be_written_two_times(book, root):
    proposal = preview(book, LOAN, "4,5", "150")
    confirm(book, proposal)
    head = gitbook.head(root)
    with pytest.raises(LedgerError, match="gibt es nicht mehr"):
        confirm(book, proposal)
    assert gitbook.head(root) == head


def test_one_value_changes_and_the_other_stays(book, root):
    confirm(book, preview(book, LOAN, "4,5", "150"))
    out = preview(book, LOAN, "7,25", "")
    assert [c["field"] for c in out["changes"]] == ["interest_rate"]
    assert "Zinssatz 7,25 % pro Jahr (bisher: 4,5 % pro Jahr)" in out["message"]
    confirm(book, out)
    text = (root / "accounts.beancount").read_text()
    assert f"open {LOAN} EUR\n  zinssatz: 7.25\n  mindestrate: 150.00\n" in text
    assert text.count("zinssatz:") == 1


def test_the_same_values_are_no_change(book, root):
    confirm(book, preview(book, LOAN, "4.5", "150"))
    out = preview(book, LOAN, "4,50 %", "150,00 €")
    assert out["changes"] == [] and "proposal_id" not in out
    assert "Es gibt nichts zu schreiben." in out["message"]


def test_the_other_metadata_of_the_entry_stay(book, root):
    path = root / "accounts.beancount"
    path.write_text(path.read_text().replace(
        f"open {CARD} EUR", f'open {CARD} EUR\n    iban: "AT61 1904 3002 3457 3201"'
    ))
    gitbook.commit_all(root, "Hand edit")
    confirm(book, preview(book, CARD, "12", "25,5"))
    assert (
        f'open {CARD} EUR\n    iban: "AT61 1904 3002 3457 3201"\n'
        "    zinssatz: 12.0\n    mindestrate: 25.50\n"
    ) in path.read_text()


def test_a_preview_is_refused_after_the_entry_changed(book, root):
    proposal = preview(book, LOAN, "4,5", "150")
    confirm(book, preview(book, LOAN, "3", "100"))
    head = gitbook.head(root)
    with pytest.raises(LedgerError, match="seit der Vorschau geändert"):
        confirm(book, proposal)
    assert gitbook.head(root) == head and gitbook.is_clean(root)


# ---- set_debt_data: refusals ----------------------------------------------------
@pytest.mark.parametrize(
    ("rate", "payment", "expected"),
    [
        ("140", "150", "Der Zinssatz 140,0 % liegt nicht im Bereich von 0 % bis 100 %."),
        ("-1", "150", "liegt nicht im Bereich von 0 % bis 100 %."),
        ("4,5", "-20", "Die Mindestrate \u221220,00\u00a0€ liegt unter 0,00\u00a0€."),
        ("4,5", "1.500", "höchstens 2 Nachkommastellen"),
        ("4,5", "150 %", '"150 %" ist keine Zahl für das Feld Mindestrate.'),
        ("4,5 €", "150", '"4,5 €" ist keine Zahl für das Feld Zinssatz.'),
        ("4,5", "9" * 30, "ist keine Zahl für das Feld Mindestrate."),
        ("\u0664", "150", "ist keine Zahl für das Feld Zinssatz."),
        ("viel", "150", '"viel" ist keine Zahl für das Feld Zinssatz.'),
        ("4,555", "150", "höchstens 2 Nachkommastellen"),
        ("", "", "Für Kredit fehlt ein Wert."),
    ],
)
def test_a_value_outside_its_range_is_refused(book, root, rate, payment, expected):
    head = gitbook.head(root)
    with pytest.raises(LedgerError) as error:
        preview(book, LOAN, rate, payment)
    assert expected in str(error.value)
    assert "Das Plugin hat nichts geschrieben." in str(error.value)
    assert gitbook.head(root) == head and gitbook.is_clean(root)


@pytest.mark.parametrize("rate", ["0", "100"])
def test_the_limits_of_the_range_are_accepted(book, root, rate):
    assert preview(book, LOAN, rate, "0")["proposal_id"]


@pytest.mark.parametrize(
    ("account", "expected"),
    [
        ("Assets:Giro", "ist kein Schuldenkonto"),
        ("Liabilities:Nichts", "gibt es nicht"),
        ("", "Das Konto fehlt."),
    ],
)
def test_an_account_that_is_not_a_debt_account_is_refused(book, root, account, expected):
    with pytest.raises(LedgerError) as error:
        preview(book, account, "4,5", "150")
    assert expected in str(error.value)
    assert "Kredit (Liabilities:Bank:Kredit)" in str(error.value)


def test_an_id_that_is_not_a_preview_id_is_refused(book, root):
    with pytest.raises(LedgerError, match="ist keine Vorschau-ID"):
        book.set_debt_data("", "", "", "prp_0123456789ab")


def test_add_directives_still_refuses_configuration_directives(book, root):
    out = book.add_directives('2026-01-01 custom "plan" Expenses:Food "2026-01" 100 EUR')
    assert out.startswith("REJECTED")


def test_minus_0_is_0(book, root):
    assert preview(book, LOAN, "-0", "-0,00")["entry_after"].endswith(
        "  zinssatz: 0.0\n  mindestrate: 0.00"
    )


def test_a_line_separator_in_a_text_before_the_entry_does_not_move_the_edit(book, root):
    # str.splitlines also splits at U+2028. Beancount counts lines at "\n" only.
    path = root / "accounts.beancount"
    path.write_text(path.read_text().replace(
        "open Assets:Giro EUR", 'open Assets:Giro EUR\n  notiz: "Zeile A\u2028Zeile B"'
    ))
    gitbook.commit_all(root, "Hand edit")
    out = preview(book, LOAN, "4,5", "150")
    assert out["entry_before"] == f"2020-01-01 open {LOAN} EUR"
    done = confirm(book, out)
    assert (done["interest_rate"], done["minimum_payment"]) == ("4.5", "150.00")
    assert f"open {LOAN} EUR\n  zinssatz: 4.5\n  mindestrate: 150.00\n" in path.read_text()


def test_values_that_do_not_arrive_on_the_account_are_not_committed(book, root, monkeypatch):
    proposal = preview(book, LOAN, "4,5", "150")
    head = gitbook.head(root)
    before = (root / "accounts.beancount").read_text()
    real = debts._with_values

    def on_the_wrong_entry(text, lineno, account, values):
        _new, entry_before, entry_after = real(text, lineno, account, values)
        card_line = text.split("\n").index(f"2020-01-01 open {CARD} EUR") + 1
        return real(text, card_line, CARD, values)[0], entry_before, entry_after

    monkeypatch.setattr(debts, "_with_values", on_the_wrong_entry)
    with pytest.raises(LedgerError, match="kann die Werte nicht in den Eintrag open von Kredit"):
        confirm(book, proposal)
    assert gitbook.head(root) == head and gitbook.is_clean(root)
    assert (root / "accounts.beancount").read_text() == before


def test_an_entry_in_the_last_line_without_a_newline_takes_the_values(book, root):
    path = root / "accounts.beancount"
    text = path.read_text().replace(f"2020-01-01 open {LOAN} EUR\n", "").rstrip("\n")
    path.write_text(text + f"\n2020-01-01 open {LOAN} EUR")
    gitbook.commit_all(root, "Hand edit")
    confirm(book, preview(book, LOAN, "4,5", "150"))
    assert path.read_text().endswith(
        f"open {LOAN} EUR\n  zinssatz: 4.5\n  mindestrate: 150.00\n"
    )


def test_the_preview_tells_that_an_account_owes_nothing_today(book, root):
    out = preview(book, "Liabilities:Privat:Darlehen", "2", "20")
    assert out["message"].endswith("Darlehen hat heute keinen offenen Betrag.")
    assert "keinen offenen Betrag" not in preview(book, LOAN, "4,5", "150")["message"]


def test_a_debt_in_a_different_currency_is_listed_in_that_currency(book, root):
    book.open_accounts("2020-01-01 open Liabilities:Frei\n2020-01-01 open Assets:Dollar USD")
    book.add_transactions(
        '2026-03-01 * "Loan"\n  Assets:Dollar  110.00 USD\n  Liabilities:Frei  -110.00 USD'
    )
    row = listed(book)["Liabilities:Frei"]
    assert (row["balance"], row["currency"]) == ("110.00", "USD")
    assert row["text"]["balance"] == "110,00\u00a0USD"
    done = confirm(book, preview(book, "Liabilities:Frei", "5", "10"))
    assert done["message"].endswith("Mindestrate 10,00\u00a0USD pro Monat.")


# ---- the Testbuch -----------------------------------------------------------
def test_the_testbuch_takes_and_returns_the_values(server, tmp_path):
    # The Testbuch has a car loan and a credit card bill that is not paid yet.
    server._create_demo_book(str(tmp_path / "demo"), today=date.today())
    assert sorted(listed(server)) == [LOAN, CARD]
    loan = confirm(server, preview(server, LOAN, "5,4", "285"))
    card = confirm(server, preview(server, CARD, "12,9", "50"))
    assert (loan["interest_rate"], loan["minimum_payment"]) == ("5.4", "285.00")
    assert (card["interest_rate"], card["minimum_payment"]) == ("12.9", "50.00")
    rows = listed(server)
    assert sorted(rows) == [LOAN, CARD]
    assert (rows[LOAN]["interest_rate"], rows[LOAN]["minimum_payment"]) == ("5.4", "285.00")
    assert (rows[CARD]["interest_rate"], rows[CARD]["minimum_payment"]) == ("12.9", "50.00")
    assert rows[LOAN]["missing"] == rows[CARD]["missing"] == []
    Ledger(tmp_path / "demo").validate()


def test_the_tool_returns_a_model_for_the_page(book, root):
    # The browser page reads the debts over HTTP: the model is the contract (ticket #191).
    result = book.list_debts()
    assert isinstance(result, debts.DebtList)
    assert all(row.problems == [] and row.other_currencies == [] for row in result.debts)
    assert {"account", "name", "balance", "interest_rate", "minimum_payment", "missing", "text"} <= set(
        result.model_dump()["debts"][0])
