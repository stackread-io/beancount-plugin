"""Bank Austria .xls importer.

All data is made up. The layout follows the BA "Umsatzliste" export: one header
row, dates as Excel serial numbers, amounts as signed numbers, and separate
name/account columns for the payer (Auftraggeber) and the payee (Empfänger).
"""
from __future__ import annotations

import datetime
import json
from decimal import Decimal

import pytest
import xlwt

from beancount_importers import bank_austria as ba


def _iban(country: str, bban: str) -> str:
    digits = "".join(str(int(ch, 36)) for ch in bban + country + "00")
    return f"{country}{98 - int(digits) % 97:02d}{bban}"


OWN = _iban("AT", "1200000000000099")
SHOP = _iban("AT", "1200000000000001")
EMPLOYER = _iban("AT", "1200000000000002")
ENERGY = _iban("AT", "1200000000000003")
LANDLORD = _iban("AT", "1200000000000004")

# The real column layout of the Bank Austria export (17 columns).
HEADER = [
    "EZ", "Buchungsdatum", "Valutadatum", "Buchungstext", "Interne Notiz", "Währung",
    "Betrag", "Belegdaten", "Belegnummer", "Auftraggebername", "Auftraggeberkonto",
    "Auftraggeber BIC", "Empfängername", "Empfängerkonto", "Empfänger BIC",
    "Verwendungszweck", "Referenz",
]
COL = {name: i for i, name in enumerate(HEADER)}


def _serial(iso: str) -> float:
    return float((datetime.date.fromisoformat(iso) - datetime.date(1899, 12, 30)).days)


def row(date, text, amount, payer="", payer_acct="", payee="", payee_acct="", purpose="", ccy="EUR",
        details=""):
    values = {
        "Belegdaten": details,
        "Buchungsdatum": _serial(date), "Valutadatum": _serial(date), "Buchungstext": text,
        "Währung": ccy, "Betrag": amount, "Auftraggebername": payer,
        "Auftraggeberkonto": payer_acct, "Empfängername": payee, "Empfängerkonto": payee_acct,
        "Verwendungszweck": purpose,
    }
    return [values.get(name, "") for name in HEADER]


# As in the real export, the own account is only filled in on transfers and
# direct debits — card payments, real-time transfers and most credits leave
# both account columns empty.
ROWS = [
    # Card payment, older format: the merchant follows "POS … O".
    row("2026-03-01", "POS 54,20 AUT K01 01.03.2026 12:34 O BILLA DANKT 4711 WIEN 1100", -54.2),
    # Direct debit to a company, money out: the counterparty is the payee.
    row("2026-03-02", "SEPA Lastschrift", -63.5, payer="Max Muster", payer_acct=OWN,
        payee="Wien Energie GmbH", payee_acct=ENERGY, purpose="Strom Teilbetrag 03/2026"),
    # Salary, money in: the counterparty is the payer.
    row("2026-03-05", "Gutschrift", 3000.0, payer="Employer GmbH", payer_acct=EMPLOYER,
        payee="Max Muster", payee_acct=OWN, purpose="Gehalt Maerz 2026"),
    # Standing order: the name comes after "zG/".
    row("2026-03-06", "DA-NR.: 123456 zG/ Hausverwaltung Muster", -850.0, payer="Max Muster",
        payer_acct=OWN, payee_acct=LANDLORD, purpose="Miete 03/2026"),
    # Card payment in USD with an FX note at the end.
    row("2026-03-07", "E-COMM 9,99 USA K01 07.03.2026 10:00 O SPOTIFY 1234 STOCKHOLM "
        "SPESEN: 0,15 KURS:1,0832 VOM:07.03.2026", -9.37),
    # Cash withdrawal.
    row("2026-03-08", "ATM 100,00 AUT K01 08.03.2026 09:00 O BANKOMAT ABC 1234 WIEN", -100.0),
    # Second purchase at the same shop with another name, paid by transfer.
    row("2026-03-09", "Online Überweisung", -12.3, payer="Max Muster", payer_acct=OWN,
        payee="BILLA AG Filiale 12", payee_acct=SHOP, purpose="Rechnung 8812"),
    # Bank fee: both account columns hold the own IBAN.
    row("2026-03-10", "Kontoführung", -4.9, payer="Max Muster", payer_acct=OWN,
        payee="Max Muster", payee_acct=OWN, purpose="Entgelt 03/2026"),
    # Card payment, newer format: the merchant is at the start of the text.
    row("2026-03-11", "HOFER DANKT 2371 WIEN", -23.4),
    row("2026-03-12", "MCDONALDS155 2360", -11.8),
    # Real-time transfer and credit with only a name, no account columns.
    row("2026-03-13", "Echtzeitüberweisung zG/ Anna Beispiel", -50.0),
    row("2026-03-14", "Gutschrift a/Anna Beispiel", 20.0),
]


def write_xls(path, rows=ROWS, header=HEADER):
    book = xlwt.Workbook()
    sheet = book.add_sheet("Umsatzliste")
    for c, value in enumerate(header):
        sheet.write(0, c, value)
    for r, values in enumerate(rows, start=1):
        for c, value in enumerate(values):
            sheet.write(r, c, value)
    book.save(str(path))
    return path


@pytest.fixture
def xls(tmp_path):
    return write_xls(tmp_path / "Umsatzliste.xls")


def by_date(result):
    return {r.date: r for r in result.rows}


# ---------------------------------------------------------------- identify ---
def test_identifies_a_bank_austria_export(xls):
    assert ba.matches(xls.read_bytes())
    assert ba.BankAustriaImporter("Assets:Giro").identify(str(xls))


def test_does_not_identify_a_csv(tmp_path):
    csv = tmp_path / "statement.csv"
    csv.write_text("Date,Description,Amount\n2026-03-01,SHOP,-1.00\n")
    assert not ba.matches(csv.read_bytes())
    assert not ba.BankAustriaImporter("Assets:Giro").identify(str(csv))


def test_does_not_identify_another_xls(tmp_path):
    other = write_xls(tmp_path / "other.xls", rows=[[1, 2]], header=["Datum", "Betrag"])
    assert not ba.matches(other.read_bytes())


# -------------------------------------------------------------- read_rows ---
def test_dates_amounts_and_currency(xls):
    rows = by_date(ba.read_rows(xls.read_bytes()))
    assert len(rows) == len(ROWS)
    assert rows["2026-03-01"].amount == Decimal("-54.20")
    assert rows["2026-03-05"].amount == Decimal("3000.00")
    assert rows["2026-03-01"].currency == "EUR"


def test_counterparty_follows_the_direction_of_the_money(xls):
    rows = by_date(ba.read_rows(xls.read_bytes()))
    assert rows["2026-03-02"].counterparty_iban == ENERGY  # money out: payee
    assert rows["2026-03-05"].counterparty_iban == EMPLOYER  # money in: payer
    assert rows["2026-03-05"].counterparty == "Employer GmbH"


def test_own_iban_is_never_the_counterparty(xls):
    rows = by_date(ba.read_rows(xls.read_bytes()))
    assert rows["2026-03-10"].counterparty_iban == ""
    assert all(r.counterparty_iban != OWN for r in rows.values())


def test_own_iban_is_detected_from_rows_with_both_accounts(xls):
    result = ba.read_rows(xls.read_bytes())
    assert result.own_iban == OWN
    assert "both account columns" in result.own_iban_source


# As Bank Austria delivers a SEPA direct debit: the money goes OUT, but the
# collecting company is the payer (Auftraggeber) and the account holder is
# the payee (Empfänger), because the creditor starts the payment.
DIRECT_DEBIT = row("2026-03-20", "SEPA Lastschrift", -63.5, payer="Wien Energie GmbH",
                   payer_acct=ENERGY, payee="Max Muster", payee_acct=OWN, purpose="Strom")
DIRECT_DEBIT_CREDITOR_ONLY = row("2026-03-21", "SEPA Lastschrift", -41.0,
                                 payer="Wien Energie GmbH", payer_acct=ENERGY, purpose="Gas")


@pytest.mark.parametrize("own_iban", [OWN, ""])
def test_direct_debit_counterparty_is_the_creditor(tmp_path, own_iban):
    rows = [DIRECT_DEBIT, DIRECT_DEBIT, row("2026-03-22", "Gutschrift", 10.0, payer="Employer GmbH",
                                            payer_acct=EMPLOYER, payee="Max Muster", payee_acct=OWN)]
    path = write_xls(tmp_path / "x.xls", rows=rows)
    result = ba.read_rows(path.read_bytes(), own_iban=own_iban)
    debit = result.rows[0]
    assert debit.counterparty_iban == ENERGY
    assert debit.counterparty == "Wien Energie GmbH"


def test_direct_debit_with_only_the_creditor_account(tmp_path):
    path = write_xls(tmp_path / "x.xls", rows=[DIRECT_DEBIT_CREDITOR_ONLY])
    debit = ba.read_rows(path.read_bytes(), own_iban=OWN).rows[0]
    assert debit.counterparty_iban == ENERGY
    assert debit.counterparty == "Wien Energie GmbH"


def test_own_iban_is_detected_when_direct_debits_dominate(tmp_path):
    # On the "own side" (payer of money out) the creditor would win 3 to 1;
    # in the rows with both accounts, the own IBAN is in every one.
    rows = [DIRECT_DEBIT] * 3 + [
        row("2026-03-22", "Gutschrift", 10.0, payer="Employer GmbH", payer_acct=EMPLOYER,
            payee="Max Muster", payee_acct=OWN),
        row("2026-03-23", "Online Überweisung", -5.0, payer="Max Muster", payer_acct=OWN,
            payee="BILLA AG", payee_acct=SHOP),
    ]
    path = write_xls(tmp_path / "x.xls", rows=rows)
    assert ba.read_rows(path.read_bytes()).own_iban == OWN


def test_own_name_without_account_is_never_the_payee(tmp_path):
    rows = [row("2026-03-24", "HOFER DANKT 2371 WIEN", -23.4, payer="Max Muster")]
    path = write_xls(tmp_path / "x.xls", rows=rows)
    assert ba.read_rows(path.read_bytes(), own_iban=OWN).rows[0].counterparty == "HOFER DANKT"


def test_a_frequent_counterparty_is_not_taken_as_own_iban(tmp_path):
    # Like the real export: the own account is empty on most rows, so the
    # supplier's IBAN is the most frequent one in the file. It is never on
    # the own side (payer of money out), so it must not win.
    rows = [row(f"2026-03-{d:02d}", "SEPA Lastschrift", -10.0, payee="Wien Energie GmbH",
                payee_acct=ENERGY) for d in range(1, 6)]
    rows.append(row("2026-03-06", "Online Überweisung", -5.0, payer_acct=OWN,
                    payee="Employer GmbH", payee_acct=EMPLOYER))
    path = write_xls(tmp_path / "x.xls", rows=rows)
    result = ba.read_rows(path.read_bytes())
    assert result.own_iban == OWN
    assert {r.counterparty_iban for r in result.rows} == {ENERGY, EMPLOYER}


def test_own_iban_from_the_file_name(tmp_path):
    # The real export names the file after the account:
    # 12345678-Umsatzliste-20260101-1700000000000-AT…xls
    rows = [row("2026-03-01", "HOFER DANKT 2371 WIEN", -23.4)]
    name = f"12345678-Umsatzliste-20260101-1700000000000-{OWN}.xls"
    path = write_xls(tmp_path / name, rows=rows)
    result = ba.read_rows(path.read_bytes(), filename=name)
    assert result.own_iban == OWN
    assert result.own_iban_source == "the IBAN in the file name"


def test_metadata_wins_over_the_file_name(xls):
    result = ba.read_rows(xls.read_bytes(), own_iban=OWN, filename=f"x-{SHOP}.xls")
    assert result.own_iban == OWN
    assert result.own_iban_source == "the account's iban metadata"


def test_own_iban_given_by_the_caller_wins(xls):
    spaced = " ".join(OWN[i:i + 4] for i in range(0, len(OWN), 4))
    result = ba.read_rows(xls.read_bytes(), own_iban=spaced)
    assert result.own_iban == OWN
    assert result.own_iban_source == "the account's iban metadata"


def test_unknown_own_iban_is_refused(tmp_path):
    # Every row has a different account on the own side; none dominates.
    rows = [row("2026-03-0%d" % i, "Gutschrift", 10.0, payer="P",
                payee_acct=_iban("AT", "120000000000001%d" % i)) for i in range(1, 5)]
    path = write_xls(tmp_path / "x.xls", rows=rows)
    with pytest.raises(ba.BankAustriaError, match="own IBAN"):
        ba.read_rows(path.read_bytes())


# ----------------------------------------------------------- payee names ---
@pytest.mark.parametrize("text, expected", [
    ("POS 54,20 AUT K01 01.03.2026 12:34 O BILLA DANKT 4711 WIEN 1100", "BILLA DANKT"),
    ("ATM 100,00 AUT K01 08.03.2026 09:00 O BANKOMAT ABC 1234 WIEN", "Bargeld BANKOMAT ABC"),
    ("DA-NR.: 123456 zG/ Hausverwaltung Muster", "Hausverwaltung Muster"),
    ("E-COMM 9,99 USA K01 07.03.2026 10:00 O SPOTIFY 1234 STOCKHOLM "
     "SPESEN: 0,15 KURS:1,0832 VOM:07.03.2026", "SPOTIFY"),
    ("SEPA Lastschrift a/Wien Energie GmbH", "Wien Energie GmbH"),
    ("Wien Energie GmbH", "Wien Energie GmbH"),
    # Newer card format: the merchant is at the start of the text.
    ("HOFER DANKT 2371 WIEN", "HOFER DANKT"),
    ("MCDONALDS155 2360", "MCDONALDS"),
    ("Echtzeitüberweisung zG/ Anna Beispiel", "Anna Beispiel"),
    ("Gutschrift a/Anna Beispiel", "Anna Beispiel"),
    # Patterns from the real exports.
    ("Echtzeitgutschrift a/Anna Beispiel AT611904300234573201.03/22:13 Ref:", "Anna Beispiel"),
    ("'1070 MEDIAM", "MEDIAM"),
    ("'25,00 % KESt", "KESt"),
    ("94879522 FRANKFURT MAI", "FRANKFURT MAI"),
    # Payment providers: the merchant after the "*" is kept behind the provider.
    ("POS 24,99 AT D11 07.09. 13:01 O SUMUP *VETTORE WIEN 1090", "SUMUP VETTORE"),
    ("POS 50,00 AT D11 16.08. 16:43 O SUMUP *CEELMARINE GMB RUST 7071", "SUMUP CEELMARINE GMB RUST"),
    ("E-COMM 17,99 NL D11 23.08. 18:38 O PAYPAL *GODADDY COM 35314369001 1076EE", "PAYPAL GODADDY COM"),
    ("E-COMM 19,67 DE D11 12.05. 12:39 O PAYPAL * SDV GMBH 09119765156 90765", "PAYPAL SDV GMBH"),
    ("E-COMM 9,38 EUR D11 31.05. 10:21 O PAYPAL *CLOUDFLARE 4029357733 94107 "
     "SPESEN: 1,48 KURS:1,0832 VOM:31.05.2026", "PAYPAL CLOUDFLARE"),
    # Other "*" texts still end at the "*".
    ("E-COMM 12,00 DE D11 01.02. 10:00 O AMZN MKTP DE*2K4LQ 1234", "AMZN MKTP DE"),
    ("E-COMM 184,99 DE D11 14.12. 02:50 O CONDORFLU PAYPAL COM 63263", "CONDORFLU PAYPAL COM"),
])
def test_clean_payee(text, expected):
    assert ba.clean_payee(text) == expected


def test_payee_uses_the_name_column_and_falls_back_to_the_booking_text(xls):
    rows = by_date(ba.read_rows(xls.read_bytes()))
    assert rows["2026-03-02"].counterparty == "Wien Energie GmbH"
    assert rows["2026-03-01"].counterparty == "BILLA DANKT"
    assert rows["2026-03-06"].counterparty == "Hausverwaltung Muster"


def test_narration_keeps_the_original_text(xls):
    rows = by_date(ba.read_rows(xls.read_bytes()))
    assert rows["2026-03-02"].narration == "SEPA Lastschrift · Strom Teilbetrag 03/2026"
    assert "SPESEN: 0,15" in rows["2026-03-07"].narration


# ---------------------------------------------------------------- beangulp ---
def test_beangulp_extract(xls):
    importer = ba.BankAustriaImporter("Assets:Giro")
    assert importer.account(str(xls)) == "Assets:Giro"
    entries = {e.date.isoformat(): e for e in importer.extract(str(xls), [])}
    salary = entries["2026-03-05"]
    assert salary.payee == "Employer GmbH"
    assert salary.meta["counterparty-iban"] == EMPLOYER
    assert salary.postings[0].account == "Assets:Giro"
    assert salary.postings[0].units.number == Decimal("3000.00")


# ------------------------------------------------- through the MCP server ---
def test_own_iban_from_the_file_name_through_the_server(book, tmp_path):
    name = f"12345678-Umsatzliste-20260101-1700000000000-{OWN}.xls"
    path = write_xls(tmp_path / name)
    book.add_directives("2026-01-01 open Assets:Giro EUR", "Open account")
    summary = json.loads(book.propose_transactions(file_path=str(path), account="Assets:Giro"))
    assert summary["mapping"]["own_iban"] == OWN
    assert summary["mapping"]["own_iban_source"] == "the IBAN in the file name"


def test_propose_and_commit_a_bank_austria_file(book, xls):
    spaced = " ".join(OWN[i:i + 4] for i in range(0, len(OWN), 4))
    book.add_directives(f'2026-01-01 open Assets:Giro EUR\n  iban: "{spaced}"', "Open account")
    summary = json.loads(book.propose_transactions(file_path=str(xls), account="Assets:Giro"))
    assert summary["mapping"]["bank"] == "Bank Austria"
    assert summary["mapping"]["own_iban"] == OWN
    assert summary["mapping"]["own_iban_source"] == "the account's iban metadata"
    assert summary["counts"]["proposed"] == len(ROWS)
    payees = {p["payee"]: p for p in summary["payees"]}
    assert payees[ENERGY]["names"] == ["Wien Energie GmbH"]
    assert OWN not in payees

    result = json.loads(book.commit_proposal(
        summary["proposal_id"], json.dumps({"payees": {ENERGY: "Expenses:Energy"}}),
        open_new_accounts=True,
    ))
    assert result["written"] == len(ROWS)
    ledger = book.get_ledger()
    assert f'counterparty-iban: "{ENERGY}"' in ledger
    assert '"Wien Energie GmbH" "SEPA Lastschrift · Strom Teilbetrag 03/2026"' in ledger

    again = json.loads(book.propose_transactions(file_path=str(xls), account="Assets:Giro"))
    assert again["counts"]["skipped_as_already_imported"] == len(ROWS)


# ------------------------------------------------- IBAN outside the columns ---
# Many rows leave both account columns empty although the IBAN is in the row:
# in "Belegdaten" (direct debits) or in the booking text (real-time credits,
# where the IBAN is glued to the date that follows it).
INSURER = _iban("AT", "1200000000000005")
FRIEND = _iban("AT", "1200000000000006")
DE_SHOP = _iban("DE", "370400440532013000")


def spaced(iban: str) -> str:
    return " ".join(iban[i:i + 4] for i in range(0, len(iban), 4))


def _only(tmp_path, *rows):
    path = write_xls(tmp_path / "x.xls", rows=list(rows))
    return ba.read_rows(path.read_bytes(), own_iban=OWN).rows


def test_iban_from_belegdaten_of_a_direct_debit(tmp_path):
    details = (
        f"SEPA LASTSCHRIFT Belegnr.: 1 Zahlungspfl.: Max Muster ! IBAN: {OWN}: BKAUATWWXXX ! "
        f"Zahlungsempf.: Versicherung AG ! IBAN: {INSURER}: BKAUATWWXXX ! "
        f"CID: AT98ZZZ00000000001 SEPA"
    )
    [r] = _only(tmp_path, row("2026-03-02", "SEPA Lastschrift a/Versicherung AG", -14.1, details=details))
    assert r.counterparty_iban == INSURER


def test_iban_glued_to_the_date_in_the_booking_text(tmp_path):
    text = f"Echtzeitgutschrift a/Anna Beispiel {FRIEND}03.03/22:13 Ref: 1148558924253830"
    [r] = _only(tmp_path, row("2026-03-03", text, 211.34))
    assert r.counterparty_iban == FRIEND
    assert r.counterparty == "Anna Beispiel"


def test_spaced_foreign_iban_in_the_purpose(tmp_path):
    [r] = _only(tmp_path, row("2026-03-04", "Überweisung zG/Shop", -9.0,
                              purpose=f"Rechnung 77 IBAN {spaced(DE_SHOP)} danke"))
    assert r.counterparty_iban == DE_SHOP


def test_own_iban_in_the_text_is_not_the_counterparty(tmp_path):
    [r] = _only(tmp_path, row("2026-03-05", f"Gutschrift a/Max Muster {OWN}", 5.0))
    assert r.counterparty_iban == ""


def test_numbers_that_only_look_like_an_iban_are_ignored(tmp_path):
    [r] = _only(tmp_path, row("2026-03-06", "Echtzeitüberweisung zG/SVS 24.01/12:37 "
                              "Ref: AT3856918015197423 935302333143", -286.58))
    assert r.counterparty_iban == ""


def test_the_account_columns_still_win(tmp_path):
    [r] = _only(tmp_path, row("2026-03-07", f"Überweisung {FRIEND}", -1.0, payer="Max Muster",
                              payer_acct=OWN, payee="Shop", payee_acct=SHOP))
    assert r.counterparty_iban == SHOP
