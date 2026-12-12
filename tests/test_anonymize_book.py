"""tools/anonymize_book.py — an anonymized copy of a Beancount book."""
from __future__ import annotations

import datetime
import importlib.util
import re
import subprocess
import sys
from pathlib import Path

import pytest
from beancount import loader
from beancount.core import data, interpolate
from dulwich import porcelain

_ROOT = Path(__file__).resolve().parents[1]
_TOOL = _ROOT / "tools" / "anonymize_book.py"
_spec = importlib.util.spec_from_file_location("anonymize_book", _TOOL)
anon = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(anon)

BOOK = _ROOT / "tests" / "fixtures" / "book_private" / "main.beancount"
BOOK_FILES = ("main.beancount", "accounts.beancount", "transactions.beancount", "prices.beancount")
# Every name of a person, a company or a place in the fixture book.
NAMES = ("Max", "Muster", "Anna", "Beispiel", "Karl", "Beispielmann", "Musterbank",
         "Musterstraße", "Hirschen", "Seeblick", "BILLA", "Werke", "Wien", "Weltfonds")
IBAN = re.compile(r"\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}")


def _book_text(out: Path) -> str:
    return "\n".join((out / name).read_text(encoding="utf-8") for name in BOOK_FILES)


@pytest.fixture(scope="module")
def out(tmp_path_factory):
    folder = tmp_path_factory.mktemp("anon") / "out"
    anon.run(BOOK, folder, seed=7)
    return folder


@pytest.fixture(scope="module")
def loaded(out):
    return loader.load_file(str(out / "main.beancount"))


def test_writes_the_layout_of_a_new_book(out):
    assert {p.name for p in out.iterdir()} == set(BOOK_FILES) | {"review.txt"}
    main = (out / "main.beancount").read_text(encoding="utf-8")
    for name in BOOK_FILES[1:]:
        assert f'include "{name}"' in main


def test_no_iban_survives(out):
    assert IBAN.search(_book_text(out)) is None


def test_no_name_survives(out):
    text = _book_text(out).lower()
    assert [n for n in NAMES if n.lower() in text] == []


def test_no_number_in_account_names_or_tags(loaded):
    entries, _, _ = loaded
    accounts = {e.account for e in entries if isinstance(e, data.Open)}
    tags = {t for e in entries if isinstance(e, data.Transaction) for t in e.tags}
    assert [a for a in accounts if re.search(r"\d", a)] == []
    assert [t for t in tags if re.search(r"\d", t)] == []
    assert "urlaub" in tags  # a generic tag stays


def test_no_metadata_comment_document_or_note(out, loaded):
    entries, _, _ = loaded
    keys = set()
    for entry in entries:
        keys |= set(entry.meta)
        for posting in getattr(entry, "postings", ()):
            keys |= set(posting.meta or {})
    assert {k for k in keys if not k.startswith("__")} <= {"filename", "lineno"}
    assert ";" not in _book_text(out)
    removed = (data.Document, data.Note, data.Custom, data.Event, data.Query, data.Pad)
    assert [e for e in entries if isinstance(e, removed)] == []
    assert not any(e.links for e in entries if isinstance(e, data.Transaction))


def test_result_passes_bean_check_and_each_transaction_balances(out, loaded):
    bean_check = Path(sys.executable).parent / "bean-check"
    proc = subprocess.run([str(bean_check), str(out / "main.beancount")], capture_output=True, text=True)
    assert proc.returncode == 0, proc.stdout + proc.stderr
    entries, errors, options_map = loaded
    assert errors == []
    transactions = [e for e in entries if isinstance(e, data.Transaction)]
    assert len(transactions) > 100
    for entry in transactions:
        residual = interpolate.compute_residual(entry.postings)
        assert all(abs(p.units.number) < 0.005 for p in residual), entry


def test_dates_are_shifted_into_the_period(loaded):
    entries, _, _ = loaded
    days = [e.date for e in entries if isinstance(e, data.Transaction)]
    assert min(days) >= anon.DEFAULT_START - datetime.timedelta(days=1)
    assert max(days) <= anon.DEFAULT_END
    # The book ends in the last weeks of the period, not years before.
    assert max(days) >= anon.DEFAULT_END - datetime.timedelta(days=91)


def test_amounts_get_one_factor(out, loaded):
    entries, _, _ = loaded
    review = (out / "review.txt").read_text(encoding="utf-8")
    factor = anon.Decimal(re.search(r"Amount factor: (\d+\.\d+)", review).group(1))
    salaries = {p.units.number for e in entries if isinstance(e, data.Transaction)
                for p in e.postings if p.account.startswith("Income:Gehalt")}
    assert salaries == {anon.quantize(anon.Decimal("-2814.37") * factor, 2)}


def test_same_real_payee_gives_the_same_fake_payee(loaded):
    entries, _, _ = loaded
    payees = {e.payee for e in entries if isinstance(e, data.Transaction) and e.payee}
    assert len(payees) == 8  # the eight payees of the fixture, each one name


def test_balance_assertion_is_written_again(loaded):
    entries, _, _ = loaded
    assert [e for e in entries if isinstance(e, data.Balance)]


def test_review_lists_the_replaced_and_the_kept_values(out):
    review = (out / "review.txt").read_text(encoding="utf-8")
    assert "Anna Beispiel  ->  " in review
    assert "Words KEPT" in review and "  lebensmittel" in review
    assert "Do NOT commit" in review


def test_names_file_replaces_a_kept_word(tmp_path):
    anon.run(BOOK, tmp_path / "out", seed=7, names={"replace": ["Hotel"]})
    assert "hotel" not in _book_text(tmp_path / "out").lower()


def test_same_seed_same_output(out, tmp_path):
    anon.run(BOOK, tmp_path / "again", seed=7)
    for name in BOOK_FILES:
        assert (tmp_path / "again" / name).read_bytes() == (out / name).read_bytes()
    anon.run(BOOK, tmp_path / "other", seed=8)
    assert _book_text(tmp_path / "other") != _book_text(out)


def test_refuses_a_folder_that_git_does_not_ignore(tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    porcelain.init(str(repo)).close()
    with pytest.raises(SystemExit, match="git does not ignore"):
        anon.run(BOOK, repo / "out", seed=7)
    assert not (repo / "out").exists()
    (repo / ".gitignore").write_text("out/\n")
    anon.run(BOOK, repo / "out", seed=7)
    assert (repo / "out" / "main.beancount").exists()


def test_default_folder_of_this_repository_is_ignored():
    assert anon.git_ignored(_ROOT / "tmp" / "anonymized")
    assert not anon.git_ignored(_ROOT / "tests" / "fixtures" / "anonymized")


def test_code_labels_have_no_digits():
    assert [anon.code(n) for n in (0, 1, 25, 26, 675, 676)] == ["Aa", "Ab", "Az", "Ba", "Zz", "Baa"]
