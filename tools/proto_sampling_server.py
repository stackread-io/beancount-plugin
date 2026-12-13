"""Test server for MCP sampling (spike, ADR 0011). Not a part of the plugin.

The server answers one question: does an MCP client, for example the Claude desktop app, give a
model answer to a server that sends `sampling/createMessage`? It has two tools:

- `sampling_probe` reports the capabilities that the client declared, sends one sampling request
  with a short text and reports the answer or the error.
- `sampling_probe_image` does the same with a small generated image of a receipt line.

Start (stdio):

    uv run --project plugin python tools/proto_sampling_server.py

The test protocol for the developer is in dev/adr/0011-mcp-sampling-in-the-claude-desktop-app.md.
The server reads no book and writes no file.
"""
from __future__ import annotations

import base64
import struct
import time
import zlib
from typing import Any

import anyio
from mcp import types
from mcp.server.fastmcp import Context, FastMCP
from mcp.shared.exceptions import McpError

SERVER_NAME = "sampling-probe"
TEXT_PROMPT = "Reply with the one word: pong"
IMAGE_PROMPT = (
    "The image shows one line of a receipt. Reply with the amount only, as it is in the image."
)
IMAGE_TEXT = "SUMME 12,34 EUR"
#: The amount that a model must read from the image of `sampling_probe_image`.
IMAGE_AMOUNT = "12,34"
DEFAULT_TIMEOUT_SECONDS = 120.0
MAX_TOKENS = 100

# Status values of the field `request.status` in the report of a tool.
NOT_SENT = "not_sent"
ANSWER = "answer"
ERROR = "error"
TIMEOUT = "timeout"

mcp = FastMCP(
    SERVER_NAME,
    instructions=(
        "Test server for MCP sampling. Call the tool sampling_probe, then sampling_probe_image. "
        "Show each result to the user without a change."
    ),
)

# 5 x 7 dot font for the characters of IMAGE_TEXT. Each string is one row, "#" is a dark dot.
_FONT: dict[str, tuple[str, ...]] = {
    " ": (".....",) * 7,
    ",": (".....", ".....", ".....", ".....", "..##.", "..##.", ".#..."),
    "1": ("..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."),
    "2": (".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"),
    "3": ("####.", "....#", "....#", ".###.", "....#", "....#", "####."),
    "4": ("...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."),
    "E": ("#####", "#....", "#....", "####.", "#....", "#....", "#####"),
    "M": ("#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"),
    "R": ("####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"),
    "S": (".####", "#....", "#....", ".###.", "....#", "....#", "####."),
    "U": ("#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."),
}


def receipt_png(text: str = IMAGE_TEXT, scale: int = 6) -> bytes:
    """Return a grayscale PNG with `text` in dark dots on a light background."""
    margin = 2 * scale
    columns = [_FONT[char] for char in text]
    width = len(columns) * 6 * scale + 2 * margin
    height = 7 * scale + 2 * margin
    rows = [bytearray(b"\xff" * width) for _ in range(height)]
    for index, glyph in enumerate(columns):
        left = margin + index * 6 * scale
        for y, line in enumerate(glyph):
            for x, dot in enumerate(line):
                if dot != "#":
                    continue
                for dy in range(scale):
                    row = rows[margin + y * scale + dy]
                    start = left + x * scale
                    row[start:start + scale] = b"\x00" * scale

    def chunk(kind: bytes, data: bytes) -> bytes:
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body))

    header = struct.pack(">IIBBBBB", width, height, 8, 0, 0, 0, 0)  # 8 bit, grayscale
    raw = b"".join(b"\x00" + bytes(row) for row in rows)  # filter 0 for each row
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header)
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


def _client_report(ctx: Context) -> dict[str, Any]:
    """The part of the report that the client declared in `initialize`."""
    params = ctx.session.client_params
    if params is None:
        return {"client": None, "protocol_version": None, "capabilities": {},
                "sampling_declared": False}
    capabilities = params.capabilities.model_dump(mode="json", exclude_none=True)
    return {
        "client": {"name": params.clientInfo.name, "version": params.clientInfo.version},
        "protocol_version": str(params.protocolVersion),
        "capabilities": capabilities,
        "sampling_declared": params.capabilities.sampling is not None,
    }


def _content_report(content: Any) -> str:
    """The text of an answer, or the type of a content block that is not text."""
    if isinstance(content, types.TextContent):
        return content.text
    return f"<content of type {getattr(content, 'type', type(content).__name__)}>"


async def _probe(
    ctx: Context,
    content: types.TextContent | types.ImageContent,
    prompt: str,
    send_without_capability: bool,
    timeout_seconds: float,
) -> dict[str, Any]:
    """Report the client, send one sampling request and report its result."""
    report = _client_report(ctx)
    request: dict[str, Any] = {"prompt": prompt, "content_type": content.type}
    report["request"] = request
    if not report["sampling_declared"] and not send_without_capability:
        request["status"] = NOT_SENT
        request["reason"] = "The client did not declare the capability 'sampling'."
        return report

    messages = [types.SamplingMessage(role="user", content=content)]
    if isinstance(content, types.ImageContent):
        # The question follows the image as a second message of the user.
        messages.append(types.SamplingMessage(
            role="user", content=types.TextContent(type="text", text=prompt)))
    start = time.monotonic()
    try:
        with anyio.fail_after(timeout_seconds):
            result = await ctx.session.create_message(
                messages,
                max_tokens=MAX_TOKENS,
                related_request_id=ctx.request_id,
            )
    except McpError as error:
        request.update(status=ERROR, error_code=error.error.code,
                       error_message=error.error.message)
    except TimeoutError:
        request.update(status=TIMEOUT,
                       error_message=f"No answer in {timeout_seconds:g} seconds.")
    except Exception as error:  # a closed stream or an invalid result: keep the client report
        request.update(status=ERROR, error_message=f"{type(error).__name__}: {error}")
    else:
        request.update(status=ANSWER, model=result.model, stop_reason=result.stopReason,
                       answer=_content_report(result.content))
    request["seconds"] = round(time.monotonic() - start, 1)
    return report


@mcp.tool()
async def sampling_probe(
    ctx: Context,
    send_without_capability: bool = False,
    timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
) -> dict[str, Any]:
    """Test MCP sampling with a short text. Show the result to the user without a change.

    The result has the name and the version of the client, the capabilities that it declared,
    and `request`: the status (`answer`, `error`, `timeout` or `not_sent`), the model, the
    answer or the error, and the time in seconds. The expected answer is "pong".

    Set `send_without_capability` to true to send the request also when the client did not
    declare the capability `sampling`.
    """
    content = types.TextContent(type="text", text=TEXT_PROMPT)
    return await _probe(ctx, content, TEXT_PROMPT, send_without_capability, timeout_seconds)


@mcp.tool()
async def sampling_probe_image(
    ctx: Context,
    send_without_capability: bool = False,
    timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
) -> dict[str, Any]:
    """Test MCP sampling with an image. Show the result to the user without a change.

    The server makes a small PNG with the text "SUMME 12,34 EUR" and asks the model for the
    amount. The expected answer is "12,34". The result has the same fields as the result of
    `sampling_probe`, and `request.expected_answer`.
    """
    data = base64.b64encode(receipt_png()).decode("ascii")
    content = types.ImageContent(type="image", data=data, mimeType="image/png")
    report = await _probe(ctx, content, IMAGE_PROMPT, send_without_capability, timeout_seconds)
    report["request"]["expected_answer"] = IMAGE_AMOUNT
    return report


def main() -> None:
    mcp.run()


if __name__ == "__main__":
    main()
