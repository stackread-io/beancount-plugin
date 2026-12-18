"""The tools `propose_sort`, `sort_files` and `undo_sort` (spec #130, ticket #305).

Each folder is a temporary folder with the invented files of the tests of `scan_folder`. No file
holds real book data.
"""
from __future__ import annotations

import asyncio
import json
import os
from pathlib import Path

import pytest
from dulwich.repo import Repo

from beancount_mcp import folder_scan, folder_sort
from beancount_mcp.ledger import Ledger
from test_folder_scan import IBAN_GIRO, build_folder

BOOK_FILES = {"main.beancount", "accounts.beancount", "transactions.beancount",
              "prices.beancount", "rules.beancount", ".gitignore"}


def tree(folder: Path) -> dict[str, bytes | None]:
    """Each file and folder of the end user below `folder`, with the bytes of each file."""
    found = {}
    for path in sorted(folder.rglob("*")):
        relative = path.relative_to(folder).as_posix()
        if relative.split("/")[0] in {".git", ".plugin"} or relative in BOOK_FILES:
            continue
        found[relative] = path.read_bytes() if path.is_file() else None
    return found


def names_for(folder: Path) -> dict[str, str]:
    """The account names that the end user confirmed: the Girokonto and the card group."""
    (group,) = folder_scan.scan(str(folder)).groups
    return {IBAN_GIRO: "Girokonto", group.id: "Kreditkarte"}


def saved_states(folder: Path) -> int:
    return len(Ledger(folder).history(100))


@pytest.fixture
def folder(tmp_path, server):
    """The invented folder of #304 with a new book in it."""
    folder = build_folder(tmp_path / "Bank")
    server.create_book("Test", "EUR", path=str(folder))
    return folder


EXPECTED_MOVES = {
    f"Umsaetze-{IBAN_GIRO}-2026-01.csv": f"Umsatzlisten/Girokonto/2026/Umsaetze-{IBAN_GIRO}-2026-01.csv",
    f"Umsaetze-{IBAN_GIRO}-2026-02.csv": f"Umsatzlisten/Girokonto/2026/Umsaetze-{IBAN_GIRO}-2026-02.csv",
    f"Umsaetze-{IBAN_GIRO}-2026-03.csv": f"Umsatzlisten/Girokonto/2026/Umsaetze-{IBAN_GIRO}-2026-03.csv",
    "kreditkarte-2025-11.csv": "Umsatzlisten/Kreditkarte/2025/kreditkarte-2025-11.csv",
    "kreditkarte-2025-12.csv": "Umsatzlisten/Kreditkarte/2025/kreditkarte-2025-12.csv",
    "rechnung-strom.pdf": "Belege/rechnung-strom.pdf",
    "kassenbon.jpg": "Belege/kassenbon.jpg",
}


# ------------------------------------------------------------ the proposal --
def test_the_proposal_moves_statements_and_documents_and_writes_nothing(folder):
    before = tree(folder)
    proposal = folder_sort.propose(str(folder), names_for(folder))
    assert tree(folder) == before
    assert {m.source: m.target for m in proposal.moves} == EXPECTED_MOVES
    assert proposal.new_folders == [
        "Belege", "Umsatzlisten", "Umsatzlisten/Girokonto", "Umsatzlisten/Girokonto/2026",
        "Umsatzlisten/Kreditkarte", "Umsatzlisten/Kreditkarte/2025"]
    assert [s.path for s in proposal.stays] == ["notizen.txt"]
    assert proposal.problems == []
    assert proposal.book_in_folder is True
    assert proposal.proposal_id.startswith("srt_")


def test_a_statement_without_a_name_stays(folder):
    proposal = folder_sort.propose(str(folder), {IBAN_GIRO: "Girokonto"})
    stays = {s.path: s.reason for s in proposal.stays}
    assert set(stays) == {"notizen.txt", "kreditkarte-2025-11.csv", "kreditkarte-2025-12.csv"}
    assert "No account name" in stays["kreditkarte-2025-11.csv"]


def test_the_iban_key_can_have_spaces(folder):
    spaced = " ".join(IBAN_GIRO[i:i + 4] for i in range(0, len(IBAN_GIRO), 4)).lower()
    proposal = folder_sort.propose(str(folder), {spaced: "Girokonto"})
    assert sum(m.target.startswith("Umsatzlisten/Girokonto/") for m in proposal.moves) == 3


@pytest.mark.parametrize("name", ["", "a/b", "..", ".versteckt", "Konto:1", "CON", "x" * 65])
def test_an_account_name_that_cannot_be_a_folder_is_refused(folder, name):
    with pytest.raises(folder_sort.SortError):
        folder_sort.propose(str(folder), {IBAN_GIRO: name})


def test_the_proposal_names_a_target_that_exists(folder):
    (folder / "Belege").mkdir()
    (folder / "Belege" / "kassenbon.jpg").write_bytes(b"\xff\xd8\xff\xe0other")
    proposal = folder_sort.propose(str(folder), names_for(folder))
    assert [(p.kind, p.target) for p in proposal.problems] == [
        ("target_exists", "Belege/kassenbon.jpg")]


def test_the_proposal_names_two_files_with_one_target(tmp_path, server):
    folder = tmp_path / "Bank"
    folder.mkdir()
    (folder / "beleg.pdf").write_bytes(b"%PDF-1.4\n% a\n")
    (folder / "BELEG.PDF").write_bytes(b"%PDF-1.4\n% b\n")
    if len(list(folder.iterdir())) == 1:
        pytest.skip("this file system does not tell upper and lower case apart")
    proposal = folder_sort.propose(str(folder))
    assert [(p.kind, sorted(p.files)) for p in proposal.problems] == [
        ("same_target", ["BELEG.PDF", "beleg.pdf"])]


def test_the_proposal_names_a_file_in_the_place_of_a_folder(tmp_path):
    folder = tmp_path / "Bank"
    folder.mkdir()
    (folder / "beleg.pdf").write_bytes(b"%PDF-1.4\n% a\n")
    (folder / "Belege").write_text("a file, not a folder\n", encoding="utf-8")
    proposal = folder_sort.propose(str(folder))
    assert [p.kind for p in proposal.problems] == ["not_a_folder"]


def test_the_proposal_refuses_the_home_folder(isolated_home):
    with pytest.raises(folder_scan.FolderScanError, match="home folder"):
        folder_sort.propose(str(isolated_home))


# ---------------------------------------------------------------- the sort --
def test_sort_and_undo_give_back_the_tree_of_the_folder(folder):
    """Acceptance criteria 1 and 2."""
    before = tree(folder)
    states = saved_states(folder)
    proposal = folder_sort.propose(str(folder), names_for(folder))
    result = folder_sort.sort(str(folder), proposal.proposal_id)

    after = tree(folder)
    files = [p for p, data in after.items() if data is not None]
    for source, target in EXPECTED_MOVES.items():
        assert target in files and source not in after
        assert after[target] == before[source]  # no new name, the same bytes
    assert {"notizen.txt", "alt/rechnung-2024.pdf", ".DS_Store"} <= set(files)
    assert {t.rsplit("/", 1)[0] for t in EXPECTED_MOVES.values()} == {
        "Umsatzlisten/Girokonto/2026", "Umsatzlisten/Kreditkarte/2025", "Belege"}
    assert result.record == "sortierung.json"
    assert saved_states(folder) == states + 1
    record = json.loads((folder / "sortierung.json").read_text(encoding="utf-8"))
    assert {m["from"]: m["to"] for m in record["sorts"][0]["moves"]} == EXPECTED_MOVES
    head = Ledger(folder).history(1)[0]
    assert "sortierung.json" in head["message"]

    undone = folder_sort.undo(str(folder))
    assert tree(folder) == before
    assert len(undone.moved_back) == 7 and undone.kept == []
    assert "Belege" in undone.removed_folders
    assert not (folder / "sortierung.json").exists()
    assert saved_states(folder) == states + 2
    assert "sortierung.json" not in tracked_files(folder)


def tracked_files(folder: Path) -> set[str]:
    """The files in the last saved state of the book."""
    repo = Repo(str(folder))
    try:
        tree_id = repo[repo.head()].tree
        return {entry.path.decode() for entry in repo.object_store.iter_tree_contents(tree_id)}
    finally:
        repo.close()


def test_the_moved_files_stay_outside_the_history(folder):
    proposal = folder_sort.propose(str(folder), names_for(folder))
    folder_sort.sort(str(folder), proposal.proposal_id)
    tracked = tracked_files(folder)
    assert "sortierung.json" in tracked
    assert not any(p.startswith(("Umsatzlisten/", "Belege/")) for p in tracked)


def test_a_file_at_one_target_moves_no_file(folder):
    """Acceptance criterion 3."""
    proposal = folder_sort.propose(str(folder), names_for(folder))
    (folder / "Belege").mkdir()
    (folder / "Belege" / "kassenbon.jpg").write_bytes(b"\xff\xd8\xff\xe0other")
    before, states = tree(folder), saved_states(folder)
    with pytest.raises(folder_sort.SortError, match="Belege/kassenbon.jpg"):
        folder_sort.sort(str(folder), proposal.proposal_id)
    assert tree(folder) == before
    assert saved_states(folder) == states


def test_an_error_during_the_moves_takes_back_the_moves_before_it(folder, monkeypatch):
    """Acceptance criterion 4."""
    proposal = folder_sort.propose(str(folder), names_for(folder))
    before, states = tree(folder), saved_states(folder)
    real = folder_sort._rename
    calls = []

    def fail_third(source, target):
        calls.append(source)
        if len(calls) == 3:
            raise PermissionError("invented error of the test")
        real(source, target)

    monkeypatch.setattr(folder_sort, "_rename", fail_third)
    with pytest.raises(folder_sort.SortError, match="2 moves before it were taken back"):
        folder_sort.sort(str(folder), proposal.proposal_id)
    assert tree(folder) == before
    assert saved_states(folder) == states
    assert not (folder / "sortierung.json").exists()


def test_a_failed_commit_takes_back_all_moves(folder, monkeypatch):
    proposal = folder_sort.propose(str(folder), names_for(folder))
    before = tree(folder)

    def fail(*_args, **_kwargs):
        raise OSError("invented error of the test")

    monkeypatch.setattr(Ledger, "commit_side_file", fail)
    with pytest.raises(folder_sort.SortError, match="7 moves before it were taken back"):
        folder_sort.sort(str(folder), proposal.proposal_id)
    assert tree(folder) == before


def test_a_file_that_changed_after_the_proposal_stops_the_sort(folder):
    proposal = folder_sort.propose(str(folder), names_for(folder))
    target = folder / "kassenbon.jpg"
    target.write_bytes(b"\xff\xd8\xff\xe0changed after the proposal")
    before = tree(folder)
    with pytest.raises(folder_sort.SortError, match="changed after the proposal"):
        folder_sort.sort(str(folder), proposal.proposal_id)
    assert tree(folder) == before


def test_the_sort_without_a_book_is_refused_with_the_next_step(tmp_path):
    """Acceptance criterion 6."""
    folder = build_folder(tmp_path / "Bank")
    proposal = folder_sort.propose(str(folder), names_for(folder))
    assert proposal.book_in_folder is False
    before = tree(folder)
    with pytest.raises(folder_sort.SortError, match="create_book"):
        folder_sort.sort(str(folder), proposal.proposal_id)
    assert tree(folder) == before


def test_an_unknown_proposal_or_a_different_folder_is_refused(folder, tmp_path, server):
    with pytest.raises(folder_sort.SortError, match="propose_sort again"):
        folder_sort.sort(str(folder), "srt_000000000000")
    other = build_folder(tmp_path / "Anders")
    server.create_book("Anders", "EUR", path=str(other))
    proposal = folder_sort.propose(str(other), names_for(other))
    with pytest.raises(folder_sort.SortError, match="not for"):
        folder_sort.sort(str(folder), proposal.proposal_id)


def test_a_proposal_runs_only_once(folder):
    proposal = folder_sort.propose(str(folder), names_for(folder))
    folder_sort.sort(str(folder), proposal.proposal_id)
    with pytest.raises(folder_sort.SortError, match="No proposal"):
        folder_sort.sort(str(folder), proposal.proposal_id)


# ---------------------------------------------------------------- the undo --
def test_the_undo_leaves_a_file_that_the_user_moved_and_names_it(folder):
    """Acceptance criterion 5."""
    proposal = folder_sort.propose(str(folder), names_for(folder))
    folder_sort.sort(str(folder), proposal.proposal_id)
    (folder / "Belege" / "kassenbon.jpg").rename(folder / "alt" / "kassenbon.jpg")
    states = saved_states(folder)
    undone = folder_sort.undo(str(folder))
    assert [(k.path, k.source) for k in undone.kept] == [
        ("Belege/kassenbon.jpg", "kassenbon.jpg")]
    assert "not at its place" in undone.kept[0].reason
    assert len(undone.moved_back) == 6
    assert (folder / "alt" / "kassenbon.jpg").is_file()
    assert not (folder / "kassenbon.jpg").exists()
    assert (folder / "rechnung-strom.pdf").is_file()
    assert not (folder / "Belege").exists()
    assert saved_states(folder) == states + 1


def test_the_undo_leaves_a_file_whose_old_place_is_taken(folder):
    proposal = folder_sort.propose(str(folder), names_for(folder))
    folder_sort.sort(str(folder), proposal.proposal_id)
    (folder / "kassenbon.jpg").write_bytes(b"\xff\xd8\xff\xe0a new download")
    undone = folder_sort.undo(str(folder))
    assert [k.path for k in undone.kept] == ["Belege/kassenbon.jpg"]
    assert "old place" in undone.kept[0].reason
    assert (folder / "Belege" / "kassenbon.jpg").is_file()
    assert (folder / "kassenbon.jpg").read_bytes().endswith(b"a new download")


def test_the_undo_keeps_a_folder_that_has_a_file_of_the_user(folder):
    proposal = folder_sort.propose(str(folder), names_for(folder))
    folder_sort.sort(str(folder), proposal.proposal_id)
    (folder / "Belege" / "neu.pdf").write_bytes(b"%PDF-1.4\n% new\n")
    undone = folder_sort.undo(str(folder))
    assert "Belege" not in undone.removed_folders
    assert (folder / "Belege" / "neu.pdf").is_file()


def test_the_undo_takes_back_only_the_last_sort(folder):
    proposal = folder_sort.propose(str(folder), names_for(folder))
    folder_sort.sort(str(folder), proposal.proposal_id)
    (folder / "neu.pdf").write_bytes(b"%PDF-1.4\n% new\n")
    second = folder_sort.propose(str(folder), names_for(folder))
    assert [m.source for m in second.moves] == ["neu.pdf"]
    folder_sort.sort(str(folder), second.proposal_id)
    undone = folder_sort.undo(str(folder))
    assert [m.source for m in undone.moved_back] == ["neu.pdf"]
    assert (folder / "Belege" / "kassenbon.jpg").is_file()
    record = json.loads((folder / "sortierung.json").read_text(encoding="utf-8"))
    assert len(record["sorts"]) == 1
    folder_sort.undo(str(folder))
    assert not (folder / "sortierung.json").exists()


def test_the_undo_ignores_a_place_outside_the_folder(folder, tmp_path):
    outside = tmp_path / "draussen.txt"
    outside.write_text("x\n", encoding="utf-8")
    record = {"version": 1, "sorts": [{"sorted_at": "2026-12-18T10:00:00+01:00", "new_folders": [],
                                       "moves": [{"from": "../draussen-neu.txt", "to": "../draussen.txt"}]}]}
    (folder / "sortierung.json").write_text(json.dumps(record), encoding="utf-8")
    undone = folder_sort.undo(str(folder))
    assert undone.moved_back == []
    assert "not a place of the sort" in undone.kept[0].reason
    assert outside.is_file() and not (tmp_path / "draussen-neu.txt").exists()


def test_the_undo_without_a_record_is_refused(folder):
    with pytest.raises(folder_sort.SortError, match="no sort to undo"):
        folder_sort.undo(str(folder))


def test_the_undo_without_a_book_is_refused(tmp_path):
    folder = build_folder(tmp_path / "Bank")
    with pytest.raises(folder_sort.SortError, match="create_book"):
        folder_sort.undo(str(folder))


# --------------------------------------------------------- over the server --
def test_sort_and_undo_over_the_mcp_server(folder, server):
    """The path of the developer: the four tools over the MCP server."""
    before = tree(folder)

    def call(name, arguments):
        return asyncio.run(server.mcp.call_tool(name, arguments))[1]

    scan = call("scan_folder", {"path": str(folder)})
    names = {IBAN_GIRO: "Girokonto", scan["groups"][0]["id"]: "Kreditkarte"}
    proposal = call("propose_sort", {"path": str(folder), "account_names": names})
    assert len(proposal["moves"]) == 7 and proposal["problems"] == []
    result = call("sort_files", {"path": str(folder), "proposal_id": proposal["proposal_id"]})
    assert result["new_folders"][0] == "Belege"
    assert (folder / "Umsatzlisten" / "Kreditkarte" / "2025" / "kreditkarte-2025-12.csv").is_file()
    undone = call("undo_sort", {"path": str(folder)})
    assert len(undone["moved_back"]) == 7
    assert tree(folder) == before


def test_the_hints_of_the_tools(server):
    tools = server.mcp._tool_manager
    assert tools.get_tool("propose_sort").annotations.readOnlyHint is True
    assert tools.get_tool("sort_files").annotations.readOnlyHint is False
    assert tools.get_tool("sort_files").annotations.destructiveHint is False
    assert tools.get_tool("undo_sort").annotations.destructiveHint is True
    for tool in (server.propose_sort, server.sort_files, server.undo_sort):
        assert tool not in server.HTTP_TOOLS


def test_a_group_id_stays_the_same_in_each_scan(folder):
    first = folder_scan.scan(str(folder)).groups[0].id
    os.utime(folder / "kreditkarte-2025-11.csv")
    assert folder_scan.scan(str(folder)).groups[0].id == first
    assert first.startswith("grp_")


@pytest.mark.parametrize("move", [
    {"from": "x.csv", "to": "main.beancount"},
    {"from": "x.csv", "to": ".git/config"},
    {"from": "main.beancount", "to": "Belege/main.beancount"},
    {"from": "alt/a.pdf", "to": "Belege/a.pdf"},
    {"from": ".gitignore", "to": "Belege/.gitignore"},
])
def test_the_undo_moves_no_file_of_the_book(folder, move):
    if move["to"].startswith("Belege/"):
        (folder / "Belege").mkdir()
        (folder / move["to"]).write_text("x\n", encoding="utf-8")
    record = {"version": 1, "sorts": [{"moves": [move], "new_folders": []}]}
    (folder / "sortierung.json").write_text(json.dumps(record), encoding="utf-8")
    before = tree(folder)
    main = (folder / "main.beancount").read_bytes()
    undone = folder_sort.undo(str(folder))
    assert undone.moved_back == []
    assert (folder / "main.beancount").read_bytes() == main
    assert {k: v for k, v in tree(folder).items() if k != "sortierung.json"} == {
        k: v for k, v in before.items() if k != "sortierung.json"}


def test_the_undo_does_not_follow_a_linked_folder(folder, tmp_path):
    elsewhere = tmp_path / "anderswo"
    elsewhere.mkdir()
    (elsewhere / "a.pdf").write_bytes(b"%PDF-1.4\n% a\n")
    try:
        (folder / "Belege").symlink_to(elsewhere, target_is_directory=True)
    except OSError:
        pytest.skip("this system cannot make a symbolic link")
    record = {"version": 1, "sorts": [{"moves": [{"from": "a.pdf", "to": "Belege/a.pdf"}],
                                       "new_folders": []}]}
    (folder / "sortierung.json").write_text(json.dumps(record), encoding="utf-8")
    undone = folder_sort.undo(str(folder))
    assert undone.moved_back == []
    assert (elsewhere / "a.pdf").is_file() and not (folder / "a.pdf").exists()


def test_a_linked_target_folder_is_a_problem(folder, tmp_path):
    elsewhere = tmp_path / "anderswo"
    elsewhere.mkdir()
    try:
        (folder / "Belege").symlink_to(elsewhere, target_is_directory=True)
    except OSError:
        pytest.skip("this system cannot make a symbolic link")
    proposal = folder_sort.propose(str(folder), names_for(folder))
    assert {p.kind for p in proposal.problems} == {"not_a_folder"}


def test_a_move_never_replaces_a_file_that_comes_after_the_check(tmp_path, monkeypatch):
    source, target = tmp_path / "a.pdf", tmp_path / "b.pdf"
    source.write_bytes(b"source")
    target.write_bytes(b"came after the check")
    monkeypatch.setattr(folder_sort.os.path, "lexists", lambda _path: False)
    with pytest.raises(FileExistsError):
        folder_sort._rename(source, target)
    assert source.read_bytes() == b"source"
    assert target.read_bytes() == b"came after the check"


def test_two_names_for_one_account_are_refused(folder):
    spaced = " ".join(IBAN_GIRO[i:i + 4] for i in range(0, len(IBAN_GIRO), 4))
    with pytest.raises(folder_sort.SortError, match="Two names"):
        folder_sort.propose(str(folder), {IBAN_GIRO: "Girokonto", spaced: "Gehaltskonto"})


def test_a_failed_commit_of_the_undo_leaves_no_staged_change(folder, monkeypatch):
    from dulwich import porcelain
    proposal = folder_sort.propose(str(folder), names_for(folder))
    folder_sort.sort(str(folder), proposal.proposal_id)
    real = porcelain.commit

    def fail(*_args, **_kwargs):
        raise OSError("invented error of the test")

    monkeypatch.setattr(porcelain, "commit", fail)
    with pytest.raises(folder_sort.SortError, match="Call undo_sort again"):
        folder_sort.undo(str(folder))
    monkeypatch.setattr(porcelain, "commit", real)
    assert (folder / "sortierung.json").is_file()
    repo = Repo(str(folder))
    try:
        staged = porcelain.status(repo, untracked_files="no").staged
    finally:
        repo.close()
    assert not any(staged.values())
    again = folder_sort.undo(str(folder))
    assert again.moved_back == [] and len(again.kept) == 7
    assert not (folder / "sortierung.json").exists()
