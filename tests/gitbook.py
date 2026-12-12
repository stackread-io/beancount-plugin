"""Read and change the git repository of a book in the tests.

With dulwich, as the plugin does, so the tests run on a computer without the
git program. Each function names the git command that it replaces.
"""
from __future__ import annotations

from pathlib import Path

from dulwich import porcelain
from dulwich.repo import Repo


def head(root: Path) -> str:
    """``git rev-parse HEAD``."""
    with Repo(str(root)) as repo:
        return repo.head().decode("ascii")


def is_clean(root: Path) -> bool:
    """``git status --porcelain`` prints nothing: no staged, changed or untracked file."""
    status = porcelain.status(str(root))
    return not any(status.staged.values()) and not status.unstaged and not status.untracked


def tracked(root: Path) -> list[str]:
    """``git ls-files``."""
    with Repo(str(root)) as repo:
        return sorted(path.decode("utf-8") for path in repo.open_index())


def subjects(root: Path) -> list[str]:
    """``git log --format=%s``: the first line of each message, newest first."""
    with Repo(str(root)) as repo:
        return [
            entry.commit.message.decode("utf-8").splitlines()[0]
            for entry in repo.get_walker()
        ]


def commit_all(root: Path, message: str) -> None:
    """``git commit -qam <message>``: commit each changed or deleted tracked file."""
    status = porcelain.status(str(root), untracked_files="no")
    changed = [str(root / path.decode("utf-8")) for path in status.unstaged]
    if changed:
        porcelain.add(str(root), changed)
    porcelain.commit(str(root), message=(message + "\n").encode("utf-8"), sign=False)


def commit(root: Path, paths: list[str], message: str) -> None:
    """``git add <paths>`` and ``git commit -qm <message>``."""
    porcelain.add(str(root), [str(root / path) for path in paths])
    porcelain.commit(str(root), message=(message + "\n").encode("utf-8"), sign=False)
