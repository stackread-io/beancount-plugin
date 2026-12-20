"""The readers of statements and receipts read only regular files, with a byte limit.

A path from the chat can name a FIFO, a device or a socket. Such a file reports
the size 0, so a size check with ``stat()`` passes, and a read of "the whole
file" has no end. Both readers refuse such a path at once, and they read at
most the limit plus one byte of a regular file, also when it grows during the
read.
"""
from __future__ import annotations

import os
import socket
import threading

import pytest

from beancount_mcp import file_reading, proposals, receipts

needs_mkfifo = pytest.mark.skipif(not hasattr(os, "mkfifo"), reason="os.mkfifo is not on this OS")

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
CSV = b"Date,Description,Amount\n2026-03-01,SHOP,-12.50\n"


def _statement(path):
    return proposals.read_statement_file(str(path))


def _receipt(path):
    return receipts.read_input(file_path=str(path))


READERS = [
    pytest.param(_statement, proposals.ProposalError, "statement file", id="statement"),
    pytest.param(_receipt, receipts.ReceiptInputError, "receipt file", id="receipt"),
]


def _run_with_timeout(fn, seconds=5.0):
    """Run ``fn`` in a thread; return its exception, or fail if it blocks."""
    outcome: dict = {}

    def target():
        try:
            outcome["value"] = fn()
        except BaseException as exc:  # noqa: BLE001 - the test inspects it
            outcome["error"] = exc

    thread = threading.Thread(target=target, daemon=True)
    thread.start()
    thread.join(seconds)
    assert not thread.is_alive(), "the reader blocked on the path"
    return outcome


@needs_mkfifo
@pytest.mark.parametrize("read, error, noun", READERS)
def test_refuses_a_fifo_without_a_writer_at_once(tmp_path, read, error, noun):
    fifo = tmp_path / "statement.csv"
    os.mkfifo(fifo)
    outcome = _run_with_timeout(lambda: read(fifo))
    assert isinstance(outcome.get("error"), error)
    message = str(outcome["error"])
    assert "a named pipe" in message
    assert f"not a {noun}" in message


@needs_mkfifo
@pytest.mark.parametrize("read, error, noun", READERS)
def test_refuses_a_fifo_with_an_endless_writer_and_reads_at_most_one_chunk(
    tmp_path, read, error, noun, monkeypatch
):
    fifo = tmp_path / "receipt.png"
    os.mkfifo(fifo)
    written = {"bytes": 0}
    stop = threading.Event()

    def endless_writer():
        with open(fifo, "wb", buffering=0) as pipe:
            while not stop.is_set():
                try:
                    written["bytes"] += pipe.write(b"x" * 4096)
                except BrokenPipeError:
                    return

    writer = threading.Thread(target=endless_writer, daemon=True)
    writer.start()
    reads: list[int] = []
    real_read = os.read

    def counting_read(fd, n):
        data = real_read(fd, n)
        reads.append(len(data))
        return data

    monkeypatch.setattr(os, "read", counting_read)
    try:
        outcome = _run_with_timeout(lambda: read(fifo))
        monkeypatch.undo()
    finally:
        stop.set()
        # Open and close a read end, so that a writer that still waits in
        # open() returns and ends.
        fd = os.open(fifo, os.O_RDONLY | os.O_NONBLOCK)
        os.close(fd)
        writer.join(5)
    assert isinstance(outcome.get("error"), error)
    assert "a named pipe" in str(outcome["error"])
    # Refused before the open: not one byte of the endless stream is read,
    # which is less than the limit plus one chunk.
    assert sum(reads) <= file_reading.CHUNK_BYTES
    assert sum(reads) == 0


@pytest.mark.parametrize("read, error, noun", READERS)
def test_refuses_a_device(read, error, noun):
    if not os.path.exists("/dev/zero"):
        pytest.skip("/dev/zero is not on this OS")
    outcome = _run_with_timeout(lambda: read("/dev/zero"))
    assert isinstance(outcome.get("error"), error)
    assert "a device" in str(outcome["error"])


@pytest.mark.skipif(not hasattr(socket, "AF_UNIX"), reason="no Unix sockets on this OS")
@pytest.mark.parametrize("read, error, noun", READERS)
def test_refuses_a_socket(read, error, noun, tmp_path_factory):
    # A short path: a Unix socket path has a limit of about 100 bytes.
    path = tmp_path_factory.mktemp("s") / "s"
    if len(str(path)) > 100:
        pytest.skip("the temporary path is too long for a Unix socket")
    server = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    try:
        server.bind(str(path))
        outcome = _run_with_timeout(lambda: read(path))
    finally:
        server.close()
    assert isinstance(outcome.get("error"), error)
    assert "a socket" in str(outcome["error"])


@pytest.mark.parametrize("read, error, noun", READERS)
def test_refuses_a_directory(tmp_path, read, error, noun):
    with pytest.raises(error, match="is a directory"):
        read(tmp_path)


def test_refuses_a_statement_above_the_limit_with_the_size_and_the_limit(tmp_path, monkeypatch):
    monkeypatch.setattr(proposals, "MAX_STATEMENT_BYTES", 10)
    path = tmp_path / "giro.csv"
    path.write_bytes(CSV)
    with pytest.raises(proposals.ProposalError) as caught:
        _statement(path)
    assert f"is {len(CSV):,} bytes; the limit is 10" in str(caught.value)


def test_refuses_a_receipt_above_the_limit_with_the_size_and_the_limit(tmp_path, monkeypatch):
    monkeypatch.setattr(receipts, "MAX_RECEIPT_BYTES", 10)
    path = tmp_path / "receipt.png"
    path.write_bytes(PNG)
    with pytest.raises(receipts.ReceiptInputError) as caught:
        _receipt(path)
    assert f"is {len(PNG)} bytes and the limit is 10" in str(caught.value)


def test_reads_at_most_the_limit_plus_one_byte_when_the_file_grows(tmp_path, monkeypatch):
    # The file passes the size check, then grows before the read. The read
    # stops one byte after the limit and refuses.
    path = tmp_path / "growing.csv"
    path.write_bytes(b"a" * 8)
    limit = 16
    real_open = os.open
    reads: list[int] = []
    real_read = os.read

    def grow_then_open(p, flags, *args):
        with open(path, "ab") as handle:
            handle.write(b"b" * 1_000_000)
        return real_open(p, flags, *args)

    def counting_read(fd, n):
        data = real_read(fd, n)
        reads.append(len(data))
        return data

    monkeypatch.setattr(os, "open", grow_then_open)
    monkeypatch.setattr(os, "read", counting_read)
    with pytest.raises(file_reading.FileTooLarge) as caught:
        file_reading.read_regular_file(path, limit)
    assert caught.value.size is None
    assert sum(reads) == limit + 1


def test_a_statement_that_grows_past_the_limit_is_refused(tmp_path, monkeypatch):
    monkeypatch.setattr(proposals, "MAX_STATEMENT_BYTES", 100)
    path = tmp_path / "giro.csv"
    path.write_bytes(CSV)
    real_open = os.open

    def grow_then_open(p, flags, *args):
        with open(path, "ab") as handle:
            handle.write(b"2026-03-02,SHOP,-1.00\n" * 100)
        return real_open(p, flags, *args)

    monkeypatch.setattr(os, "open", grow_then_open)
    with pytest.raises(proposals.ProposalError, match="more than 100 bytes; the limit is 100"):
        _statement(path)


def test_a_receipt_that_grows_past_the_limit_is_refused(tmp_path, monkeypatch):
    monkeypatch.setattr(receipts, "MAX_RECEIPT_BYTES", 100)
    path = tmp_path / "receipt.png"
    path.write_bytes(PNG)
    real_open = os.open

    def grow_then_open(p, flags, *args):
        with open(path, "ab") as handle:
            handle.write(b"\x00" * 10_000)
        return real_open(p, flags, *args)

    monkeypatch.setattr(os, "open", grow_then_open)
    with pytest.raises(receipts.ReceiptInputError, match="more than 100 bytes and the limit is 100"):
        _receipt(path)


def test_a_file_of_exactly_the_limit_is_read(tmp_path):
    path = tmp_path / "exact.bin"
    path.write_bytes(b"z" * 32)
    assert file_reading.read_regular_file(path, 32) == b"z" * 32


def test_a_normal_statement_is_read_as_before(tmp_path):
    path = tmp_path / "giro.csv"
    path.write_bytes(CSV)
    assert _statement(path) == (CSV, str(path))


def test_a_normal_receipt_is_read_as_before(tmp_path):
    path = tmp_path / "receipt.png"
    path.write_bytes(PNG)
    assert _receipt(path) == PNG


def test_a_missing_receipt_is_refused(tmp_path):
    with pytest.raises(receipts.ReceiptInputError, match="Could not read"):
        _receipt(tmp_path / "missing.png")


def test_a_symlink_to_a_regular_file_is_read(tmp_path):
    path = tmp_path / "receipt.png"
    path.write_bytes(PNG)
    link = tmp_path / "link.png"
    try:
        link.symlink_to(path)
    except (OSError, NotImplementedError):
        pytest.skip("symlinks are not available")
    assert _receipt(link) == PNG
