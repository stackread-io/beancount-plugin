"""Read a file from a path the chat gave, as a regular file with a byte limit.

WHY THIS EXISTS
---------------
The readers of statements (``proposals.read_statement_file``) and receipts
(``receipts.read_input``) take a path from the chat. A path can name more than
a file on disk:

* A FIFO, a character device or a socket reports the size 0, so a size check
  with ``stat()`` passes, and a read of "the whole file" has no end. A FIFO
  without a writer even blocks the ``open()`` itself.
* A regular file can grow between the size check and the read.

So the reader checks the kind of file before it opens the file, opens it
without blocking, checks the open file again (the path can change between the
two checks), and reads at most ``limit + 1`` bytes. One byte more than the
limit is enough to know that the file is too large.
"""
from __future__ import annotations

import os
import stat
from pathlib import Path

#: The size of one ``os.read`` call.
CHUNK_BYTES = 64 * 1024


class NotARegularFile(OSError):
    """The path names a directory, a FIFO, a device or a socket."""

    def __init__(self, path: Path, kind: str):
        super().__init__(f"{path} is {kind}")
        self.path = path
        self.kind = kind


class FileTooLarge(OSError):
    """The file has more bytes than the limit.

    ``size`` is the size that ``stat()`` reported, or ``None`` when the file
    grew past the limit during the read and the full size is not known.
    """

    def __init__(self, path: Path, limit: int, size: int | None):
        super().__init__(f"{path} is larger than {limit} bytes")
        self.path = path
        self.limit = limit
        self.size = size


def kind_of(mode: int) -> str:
    """The kind of file in plain words, with an article, for a message."""
    if stat.S_ISDIR(mode):
        return "a directory"
    if stat.S_ISFIFO(mode):
        return "a named pipe"
    if stat.S_ISCHR(mode) or stat.S_ISBLK(mode):
        return "a device"
    if stat.S_ISSOCK(mode):
        return "a socket"
    return "a special file"


def read_regular_file(path: Path, limit: int) -> bytes:
    """The bytes of the regular file at ``path``, at most ``limit`` of them.

    Raises ``FileNotFoundError`` and the other ``OSError`` of ``os.stat`` and
    ``os.open``, ``NotARegularFile`` for any other kind of file, and
    ``FileTooLarge`` when the file has more than ``limit`` bytes — also when
    it grows past the limit during the read.
    """
    before = os.stat(path)
    if not stat.S_ISREG(before.st_mode):
        raise NotARegularFile(path, kind_of(before.st_mode))
    if before.st_size > limit:
        raise FileTooLarge(path, limit, before.st_size)

    # O_NONBLOCK: if the path became a FIFO after the check above, open()
    # returns at once instead of waiting for a writer. It has no effect on the
    # read of a regular file. Accepted trade-off: on Linux, the open of a
    # regular file with a lease (Samba, NFS) then fails at once with
    # EWOULDBLOCK instead of waiting; the caller reports "could not read".
    flags = os.O_RDONLY | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_BINARY", 0)
    fd = os.open(path, flags)
    try:
        opened = os.fstat(fd)
        if not stat.S_ISREG(opened.st_mode):
            raise NotARegularFile(path, kind_of(opened.st_mode))
        chunks: list[bytes] = []
        total = 0
        while total <= limit:
            chunk = os.read(fd, min(CHUNK_BYTES, limit + 1 - total))
            if not chunk:
                break
            chunks.append(chunk)
            total += len(chunk)
    finally:
        os.close(fd)
    if total > limit:
        raise FileTooLarge(path, limit, None)
    return b"".join(chunks)
