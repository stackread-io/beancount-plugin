"""The tool `scan_folder` (spec #130, ticket #304).

Each folder is a temporary folder with invented files. No file holds real book data. The IBANs
are the example IBAN of the standards and an invented one with a valid checksum.
"""
from __future__ import annotations

import asyncio
import shutil
from pathlib import Path

import pytest

from beancount_mcp import folder_scan

IBAN_GIRO = "AT611904300234573201"
IBAN_SAVINGS = "AT483200000012345864"
BANK_AUSTRIA = Path(__file__).parent / "fixtures" / "bank_austria" / "sample.xls"


def _csv(rows: list[tuple[str, str, str]], head: str = "Buchungsdatum;Empfänger;Betrag") -> str:
    return head + "\n" + "".join(f"{d};{p};{a}\n" for d, p, a in rows)


def build_folder(folder: Path) -> Path:
    """The folder of the first acceptance criterion: 10 files, 1 of them hidden."""
    folder.mkdir(parents=True, exist_ok=True)
    for month in ("01", "02", "03"):
        (folder / f"Umsaetze-{IBAN_GIRO}-2026-{month}.csv").write_text(_csv([
            (f"05.{month}.2026", "Supermarkt Muster", "-54,20"),
            (f"28.{month}.2026", "Arbeitgeber GmbH", "2.400,00"),
        ]), encoding="utf-8")
    (folder / "kreditkarte-2025-11.csv").write_text(_csv([
        ("10.11.2025", "Buchhandlung", "-19,90"), ("20.11.2025", "Tankstelle", "-61,00"),
    ], head="Datum;Händler;Betrag"), encoding="utf-8")
    (folder / "kreditkarte-2025-12.csv").write_text(_csv([
        ("10.12.2025", "Buchhandlung", "-12,90"), ("22.12.2025", "Tankstelle", "-58,00"),
        ("23.12.2025", "Kino", "-24,00"),
    ], head="Datum;Händler;Betrag"), encoding="utf-8")
    (folder / "rechnung-strom.pdf").write_bytes(b"%PDF-1.4\n% invented\n")
    (folder / "kassenbon.jpg").write_bytes(b"\xff\xd8\xff\xe0invented")
    (folder / "notizen.txt").write_text("Steuer 2026 nicht vergessen\n", encoding="utf-8")
    (folder / ".DS_Store").write_bytes(b"\0\0\0\1Bud1")
    (folder / "alt").mkdir(exist_ok=True)
    (folder / "alt" / "rechnung-2024.pdf").write_bytes(b"%PDF-1.4\n% old\n")
    return folder


def snapshot(folder: Path) -> dict:
    """Each entry below `folder` with its bytes and its time of change."""
    return {
        p.relative_to(folder).as_posix(): (p.read_bytes() if p.is_file() else None, p.stat().st_mtime_ns)
        for p in sorted(folder.rglob("*"))
    }


@pytest.fixture
def downloads(tmp_path):
    return build_folder(tmp_path / "Bank")


def test_the_scan_finds_statements_groups_documents_and_other_files(downloads):
    result = folder_scan.scan(str(downloads))
    assert result.folder == str(downloads.resolve())
    assert result.book_in_folder is False
    assert result.counts.model_dump() == {"statement": 5, "pdf": 2, "image": 1, "other": 1}
    assert result.skipped_hidden == 1
    assert result.stopped_at_limit is False
    assert len(result.files) == 9

    by_path = {f.path: f for f in result.files}
    giro = [f for f in result.files if f.iban == IBAN_GIRO]
    assert [f.path for f in giro] == [f"Umsaetze-{IBAN_GIRO}-2026-0{m}.csv" for m in (1, 2, 3)]
    assert (giro[0].first_date, giro[0].last_date, giro[0].rows) == ("2026-01-05", "2026-01-28", 2)
    assert {f.format for f in giro} == {"csv"}
    assert all(f.top_level for f in giro)

    assert by_path["kreditkarte-2025-12.csv"].kind == "statement"
    assert by_path["kreditkarte-2025-12.csv"].iban is None
    assert len(result.groups) == 1
    group = result.groups[0]
    assert group.name_pattern == "kreditkarte-#-#.csv"
    assert group.files == ["kreditkarte-2025-11.csv", "kreditkarte-2025-12.csv"]
    assert (group.first_date, group.last_date, group.rows) == ("2025-11-10", "2025-12-23", 5)
    assert group.columns == ["datum", "haendler", "betrag"]

    pdfs = [f for f in result.files if f.kind == "pdf"]
    assert sorted((f.path, f.top_level) for f in pdfs) == [
        ("alt/rechnung-2024.pdf", False), ("rechnung-strom.pdf", True)]
    assert by_path["kassenbon.jpg"].kind == "image"
    other = by_path["notizen.txt"]
    assert other.kind == "other" and other.reason
    assert other.iban is None and other.first_date is None
    assert ".DS_Store" not in by_path


def test_files_are_in_name_order_without_case(downloads):
    paths = [f.path for f in folder_scan.scan(str(downloads)).files]
    assert paths == [
        "alt/rechnung-2024.pdf", "kassenbon.jpg", "kreditkarte-2025-11.csv",
        "kreditkarte-2025-12.csv", "notizen.txt", "rechnung-strom.pdf",
        f"Umsaetze-{IBAN_GIRO}-2026-01.csv", f"Umsaetze-{IBAN_GIRO}-2026-02.csv",
        f"Umsaetze-{IBAN_GIRO}-2026-03.csv",
    ]


def test_a_bank_austria_export_is_a_statement_with_its_iban(tmp_path):
    folder = tmp_path / "Bank"
    folder.mkdir()
    shutil.copy(BANK_AUSTRIA, folder / "Umsatzliste.xls")
    (only,) = folder_scan.scan(str(folder)).files
    assert only.kind == "statement"
    assert only.format == "Bank Austria"
    assert only.iban == "AT521055368002182198"
    assert only.rows == 200
    assert only.first_date <= only.last_date


def test_the_iban_comes_from_the_first_lines_or_the_own_account_column(tmp_path):
    folder = tmp_path / "Bank"
    folder.mkdir()
    (folder / "export.csv").write_text(
        f"Kontoauszug;{IBAN_SAVINGS}\n\n" + _csv([("01.02.2026", "Zinsen", "1,20"),
                                                    ("03.02.2026", "Einzahlung", "100,00")]),
        encoding="utf-8")
    (folder / "konto.csv").write_text(
        "Auftragskonto;Buchungstag;Beguenstigter;Betrag\n"
        f"{IBAN_GIRO};01.03.2026;Miete;-700,00\n"
        f"{IBAN_GIRO};02.03.2026;Strom;-60,00\n", encoding="utf-8")
    by_path = {f.path: f for f in folder_scan.scan(str(folder)).files}
    assert by_path["export.csv"].iban == IBAN_SAVINGS
    assert by_path["konto.csv"].iban == IBAN_GIRO
    assert folder_scan.scan(str(folder)).groups == []


def test_an_ofx_file_is_a_statement(tmp_path):
    folder = tmp_path / "Bank"
    folder.mkdir()
    (folder / "konto.ofx").write_text(
        "OFXHEADER:100\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>EUR"
        f"<BANKACCTFROM><ACCTID>{IBAN_GIRO}</BANKACCTFROM><BANKTRANLIST>"
        "<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260105<TRNAMT>-12.50<FITID>1<NAME>Bäckerei</STMTTRN>"
        "<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20260128<TRNAMT>2400.00<FITID>2<NAME>Lohn</STMTTRN>"
        "</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>\n", encoding="utf-8")
    (only,) = folder_scan.scan(str(folder)).files
    assert (only.kind, only.format, only.iban, only.rows) == ("statement", "ofx", IBAN_GIRO, 2)
    assert (only.first_date, only.last_date) == ("2026-01-05", "2026-01-28")


@pytest.mark.parametrize("name, data", [
    ("tabelle.xlsx", b"PK\x03\x04invented"),
    ("programm.bin", b"\x7fELF\x00\x00\x00invented"),
    ("leer.csv", b""),
    ("liste.csv", "Name;Telefon\nAnna;0664 123\nBert;0676 456\n".encode()),
    ("lang.csv", ('x;"' + "a" * 140_000 + '"\n01.01.2026;1,00\n').encode()),
])
def test_a_file_that_is_no_statement_is_other_with_a_reason(tmp_path, name, data):
    folder = tmp_path / "Bank"
    folder.mkdir()
    (folder / name).write_bytes(data)
    (only,) = folder_scan.scan(str(folder)).files
    assert only.kind == "other"
    assert only.reason


def test_the_files_of_a_book_are_not_in_the_result(tmp_path, server):
    folder = build_folder(tmp_path / "Bank")
    server.create_book("Test", "EUR", path=str(folder))
    (folder / "sortierung.json").write_text('{"moves": []}', encoding="utf-8")
    result = folder_scan.scan(str(folder))
    assert result.book_in_folder is True
    paths = {f.path for f in result.files}
    assert not paths & {"main.beancount", "accounts.beancount", "transactions.beancount",
                        "prices.beancount", "rules.beancount", "sortierung.json"}
    assert len(result.files) == 9
    # .git and .gitignore belong to the book; only .DS_Store is a hidden file of the user.
    assert result.skipped_hidden == 1


def test_an_include_with_a_full_path_or_outside_the_folder_gives_no_error(tmp_path, server):
    folder = build_folder(tmp_path / "Bank")
    server.create_book("Test", "EUR", path=str(folder))
    (folder / "2025.beancount").write_text("", encoding="utf-8")
    with (folder / "main.beancount").open("a", encoding="utf-8") as main:
        main.write(f'include "{folder / "2025.beancount"}"\n')
        main.write('include "/nicht/da/*.beancount"\n')
        main.write('include "../../**/*.beancount"\n')
    result = folder_scan.scan(str(folder))
    assert "2025.beancount" not in {f.path for f in result.files}
    assert len(result.files) == 9


def test_sortierung_json_without_a_book_is_a_file_of_the_user(downloads):
    (downloads / "sortierung.json").write_text("{}", encoding="utf-8")
    paths = {f.path for f in folder_scan.scan(str(downloads)).files}
    assert "sortierung.json" in paths


def test_symbolic_links_are_skipped(downloads, tmp_path):
    outside = tmp_path / "outside.csv"
    outside.write_text(_csv([("01.01.2026", "X", "1,00")]), encoding="utf-8")
    try:
        (downloads / "link.csv").symlink_to(outside)
    except OSError:
        pytest.skip("this system cannot make a symbolic link")
    result = folder_scan.scan(str(downloads))
    assert "link.csv" not in {f.path for f in result.files}
    assert result.skipped_hidden == 2


def test_the_home_folder_is_refused(isolated_home):
    with pytest.raises(folder_scan.FolderScanError, match="home folder"):
        folder_scan.scan(str(isolated_home))
    with pytest.raises(folder_scan.FolderScanError, match="home folder"):
        folder_scan.scan("~")


def test_the_root_of_a_drive_is_refused():
    root = Path(Path.cwd().anchor)
    with pytest.raises(folder_scan.FolderScanError, match="root of a drive"):
        folder_scan.scan(str(root))


def test_a_file_path_is_refused(downloads):
    with pytest.raises(folder_scan.FolderScanError, match="is a file, not a folder"):
        folder_scan.scan(str(downloads / "notizen.txt"))


def test_a_missing_folder_is_refused(tmp_path):
    with pytest.raises(folder_scan.FolderScanError, match="no folder at"):
        folder_scan.scan(str(tmp_path / "nicht-da"))


@pytest.mark.parametrize("path", ["", "Documents/Bank"])
def test_an_empty_or_relative_path_is_refused(path):
    with pytest.raises(folder_scan.FolderScanError, match="full path"):
        folder_scan.scan(path)


def test_the_scan_stops_at_500_files(tmp_path):
    folder = tmp_path / "Viele"
    folder.mkdir()
    for n in range(folder_scan.MAX_FILES + 1):
        (folder / f"datei-{n:03}.txt").write_text("x\n", encoding="utf-8")
    result = folder_scan.scan(str(folder))
    assert result.stopped_at_limit is True
    assert len(result.files) == 500
    assert result.files[-1].path == "datei-499.txt"


def test_exactly_500_files_is_no_stop(tmp_path):
    folder = tmp_path / "Viele"
    folder.mkdir()
    for n in range(folder_scan.MAX_FILES):
        (folder / f"datei-{n:03}.txt").write_text("x\n", encoding="utf-8")
    result = folder_scan.scan(str(folder))
    assert result.stopped_at_limit is False
    assert len(result.files) == 500


def test_the_scan_changes_no_file(downloads):
    before = snapshot(downloads)
    folder_scan.scan(str(downloads))
    assert snapshot(downloads) == before


def test_scan_folder_over_the_mcp_server(downloads, server):
    """The path of the developer: the tool over the MCP server, without a book."""
    before = snapshot(downloads)
    _content, result = asyncio.run(server.mcp.call_tool("scan_folder", {"path": str(downloads)}))
    assert result["counts"] == {"statement": 5, "pdf": 2, "image": 1, "other": 1}
    assert result["skipped_hidden"] == 1
    assert len(result["groups"]) == 1
    assert snapshot(downloads) == before


def test_scan_folder_is_a_read_tool_and_not_a_tool_of_the_browser_page(server):
    tool = server.mcp._tool_manager.get_tool("scan_folder")
    assert tool.annotations.readOnlyHint is True
    assert server.scan_folder not in server.HTTP_TOOLS
