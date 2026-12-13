"""tools/proto_sampling_server.py: the test server for MCP sampling (spike, ADR 0012).

A fake client stands in for the Claude desktop app. It runs in this process, on memory streams,
with or without a sampling callback. One test starts the server as a process over stdio, with
the `uv run` command of the test protocol.
"""
from __future__ import annotations

import asyncio
import base64
import importlib.util
import json
import struct
import zlib
from pathlib import Path

from mcp import ClientSession, StdioServerParameters, types
from mcp.client.stdio import stdio_client
from mcp.shared.memory import create_connected_server_and_client_session

_ROOT = Path(__file__).resolve().parents[1]
_SCRIPT = _ROOT / "tools" / "proto_sampling_server.py"
_spec = importlib.util.spec_from_file_location("proto_sampling_server", _SCRIPT)
probe = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(probe)


def _call(tool: str, arguments: dict | None = None, sampling_callback=None) -> dict:
    """Call `tool` of the test server with a fake client and return its report."""
    async def run() -> dict:
        async with create_connected_server_and_client_session(
            probe.mcp, sampling_callback=sampling_callback,
            client_info=types.Implementation(name="fake-client", version="1.2.3"),
        ) as client:
            result = await client.call_tool(tool, arguments or {})
            assert not result.isError, result.content
            return json.loads(result.content[0].text)
    return asyncio.run(run())


def _answering_client(seen: list, answer: str = "pong"):
    async def callback(context, params: types.CreateMessageRequestParams):
        seen.append(params)
        return types.CreateMessageResult(
            role="assistant", model="fake-model-1", stopReason="endTurn",
            content=types.TextContent(type="text", text=answer))
    return callback


def test_the_probe_reports_the_answer_of_a_client_with_sampling():
    seen: list = []
    report = _call("sampling_probe", sampling_callback=_answering_client(seen))

    assert report["client"] == {"name": "fake-client", "version": "1.2.3"}
    assert report["sampling_declared"] is True
    assert "sampling" in report["capabilities"]
    request = report["request"]
    assert request["status"] == probe.ANSWER
    assert request["answer"] == "pong"
    assert request["model"] == "fake-model-1"
    assert request["stop_reason"] == "endTurn"
    assert request["seconds"] >= 0
    assert len(seen) == 1
    assert seen[0].messages[0].content.text == probe.TEXT_PROMPT


def test_the_probe_sends_no_request_to_a_client_without_sampling():
    report = _call("sampling_probe")

    assert report["sampling_declared"] is False
    assert "sampling" not in report["capabilities"]
    assert report["request"]["status"] == probe.NOT_SENT
    assert "sampling" in report["request"]["reason"]
    assert "seconds" not in report["request"]


def test_the_probe_reports_the_error_of_a_client_without_sampling_when_forced():
    report = _call("sampling_probe", {"send_without_capability": True})

    assert report["sampling_declared"] is False
    request = report["request"]
    assert request["status"] == probe.ERROR
    assert isinstance(request["error_code"], int)
    assert request["error_message"] == "Sampling not supported"


def test_the_probe_reports_the_error_when_the_user_rejects_the_request():
    async def rejecting(context, params):
        return types.ErrorData(code=-1, message="User rejected sampling request")

    request = _call("sampling_probe", sampling_callback=rejecting)["request"]

    assert request["status"] == probe.ERROR
    assert request["error_code"] == -1
    assert request["error_message"] == "User rejected sampling request"


def test_the_probe_reports_a_timeout_when_the_client_does_not_answer():
    async def silent(context, params):
        await asyncio.sleep(2)  # longer than the timeout of the request

    request = _call("sampling_probe", {"timeout_seconds": 0.2}, sampling_callback=silent)["request"]

    assert request["status"] == probe.TIMEOUT
    assert request["seconds"] < 1.5


def test_the_probe_reports_the_type_of_an_answer_that_is_not_text():
    async def image_answer(context, params):
        return types.CreateMessageResult(
            role="assistant", model="fake-model-1",
            content=types.ImageContent(type="image", data="AAAA", mimeType="image/png"))

    request = _call("sampling_probe", sampling_callback=image_answer)["request"]

    assert request["status"] == probe.ANSWER
    assert request["answer"] == "<content of type image>"


def test_the_probe_reports_an_error_that_is_not_an_answer_of_the_client(monkeypatch):
    async def broken(self, *args, **kwargs):
        raise RuntimeError("stream closed")

    monkeypatch.setattr("mcp.server.session.ServerSession.create_message", broken)
    report = _call("sampling_probe", sampling_callback=_answering_client([]))

    assert report["client"]["name"] == "fake-client"
    assert report["request"]["status"] == probe.ERROR
    assert report["request"]["error_message"] == "RuntimeError: stream closed"


def test_the_image_probe_sends_a_png_and_the_question():
    seen: list = []
    report = _call("sampling_probe_image",
                   sampling_callback=_answering_client(seen, probe.IMAGE_AMOUNT))

    request = report["request"]
    assert request["status"] == probe.ANSWER
    assert request["content_type"] == "image"
    assert request["answer"] == request["expected_answer"] == "12,34"
    image, question = (message.content for message in seen[0].messages)
    assert image.type == "image" and image.mimeType == "image/png"
    assert base64.b64decode(image.data) == probe.receipt_png()
    assert question.text == probe.IMAGE_PROMPT


def test_the_image_probe_sends_no_request_to_a_client_without_sampling():
    request = _call("sampling_probe_image")["request"]

    assert request["status"] == probe.NOT_SENT
    assert request["expected_answer"] == "12,34"


def test_the_receipt_image_is_a_valid_png_with_dark_dots():
    png = probe.receipt_png()

    assert png[:8] == b"\x89PNG\r\n\x1a\n"
    width, height, depth, colour = struct.unpack(">IIBB", png[16:26])
    assert (depth, colour) == (8, 0)
    assert width == len(probe.IMAGE_TEXT) * 36 + 24 and height == 66
    length = struct.unpack(">I", png[33:37])[0]
    assert png[37:41] == b"IDAT"
    raw = zlib.decompress(png[41:41 + length])
    assert len(raw) == height * (width + 1)
    assert 0 < raw.count(b"\x00" * 6) and raw.count(b"\xff") > raw.count(b"\x00")
    assert len(png) < 2000


def test_the_font_has_each_character_of_the_image_text():
    for char in probe.IMAGE_TEXT:
        glyph = probe._FONT[char]
        assert len(glyph) == 7 and all(len(row) == 5 for row in glyph), char


def test_the_command_of_the_test_protocol_starts_a_server_over_stdio():
    """`uv run --project plugin python tools/proto_sampling_server.py` answers `initialize`, `tools/list` and a probe."""
    seen: list = []

    async def run():
        parameters = StdioServerParameters(
            command="uv", cwd=_ROOT,
            args=["run", "--quiet", "--project", "plugin", "python", "tools/proto_sampling_server.py"])
        async with stdio_client(parameters) as (read, write):
            async with ClientSession(read, write,
                                     sampling_callback=_answering_client(seen)) as client:
                started = await client.initialize()
                tools = await client.list_tools()
                result = await client.call_tool("sampling_probe", {})
                return started, tools, json.loads(result.content[0].text)

    started, tools, report = asyncio.run(asyncio.wait_for(run(), 60))

    assert started.serverInfo.name == probe.SERVER_NAME
    assert sorted(tool.name for tool in tools.tools) == ["sampling_probe", "sampling_probe_image"]
    assert report["request"]["status"] == probe.ANSWER
    assert report["request"]["answer"] == "pong"
