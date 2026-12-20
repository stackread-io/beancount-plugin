"""The HTTP entry point of the MCP server for the page "Haushaltsbuch" (ADR 0011, layer L3).

The MCP process serves Claude over stdio. This module adds a second entry point in the same
process and the same event loop: an HTTP server on a free port of 127.0.0.1. It serves the files
of the page at `/` and the MCP tools of an allowlist at `/mcp` (Streamable HTTP: one POST for
each call, one JSON answer).

Protection:

- Each request needs the header `Host` of this endpoint. A different host gets 421.
- A URL of `new_url()` has a token. The token works one time, for `TOKEN_SECONDS`. The endpoint
  answers it with a redirect and a session cookie. Each other request needs the cookie.
- The MCP SDK checks `Host` and `Origin` of each request to `/mcp`.
- Each request that is not GET, HEAD or OPTIONS needs the XSRF value in the header `XSRF_HEADER`
  (ADR 0011, Q7 and Q25; ADR 0013). So each call of a tool needs it, and a tool that writes can be
  in the allowlist. The redirect of a token sets the value as a second cookie that the script of
  the page can read. The endpoint compares the header with its own value, not with the cookie.
  A page of a different site cannot send a custom header without a CORS preflight, and this
  endpoint allows no preflight. A page on 127.0.0.1 at a different port can read the cookie
  (see the last item), but the check of `Origin` refuses its request.
- The name of each cookie has the port: the browser shares the cookies of 127.0.0.1 between ports.
- Each response has the headers of `SECURITY_HEADERS`. `Content-Security-Policy` and
  `X-Frame-Options` stop a different site from showing this page in a frame.
  `X-Content-Type-Options` stops the browser from guessing the type of a file.

Nothing here writes to stdout: stdout is the stdio transport. uvicorn runs without an access log
and without its log configuration.
"""
from __future__ import annotations

import asyncio
import hashlib
import os
import secrets
import socket
import time
from pathlib import Path
from typing import Callable, Iterable

import uvicorn
from mcp.server.fastmcp import FastMCP
from mcp.server.transport_security import TransportSecuritySettings
from pydantic import BaseModel, Field
from starlette.requests import Request
from starlette.responses import HTMLResponse, PlainTextResponse, RedirectResponse, Response
from starlette.routing import Mount
from starlette.staticfiles import StaticFiles
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

HOST = "127.0.0.1"
TOKEN_SECONDS = 600
STOP_SECONDS = 3
# The header of a request with the XSRF value. plugin/ui/src/api/client.ts sends it.
XSRF_HEADER = "X-XSRF-Token"
# A method that changes nothing needs no XSRF value (RFC 9110, safe methods).
_SAFE_METHODS = ("GET", "HEAD", "OPTIONS")

# The headers of each HTTP response (ticket #433). No other site can show this page in a frame.
# The browser does not guess the type of a file. Each directive of the policy allows only the
# sources that the shipped page needs. The page needs its own scripts, the style elements of
# Emotion and EUI ('unsafe-inline'), the data: images in the styles of EUI, and the tool calls to
# the same origin.
CONTENT_SECURITY_POLICY = "; ".join((
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
))
SECURITY_HEADERS = {
    "Content-Security-Policy": CONTENT_SECURITY_POLICY,
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
}

# The shipped page as package data (`npm run build:page` in plugin/ui writes it, git holds it),
# else the build output of `npm run build` in a clone.
PACKAGE_PAGE = Path(__file__).resolve().parent / "webui"
CLONE_PAGE = Path(__file__).resolve().parents[2] / "ui" / "dist"

# Folders and files of the book directory that are not a part of the book's version: the history,
# the written reports and the load cache of Beancount (a read writes it).
_NOT_IN_VERSION = (".git", "reports")
_CACHE_SUFFIX = ".picklecache"

_NO_ACCESS_TITLE = "Diese Adresse gilt nicht mehr"
# The slash command in code format inside the sentence (L-22). The plain text has no markup.
_NO_ACCESS_BEFORE, _NO_ACCESS_COMMAND, _NO_ACCESS_AFTER = (
    "Öffne die Seite im Chat mit ", "/beancount:report", ".")
_NO_ACCESS_BODY = f"{_NO_ACCESS_BEFORE}{_NO_ACCESS_COMMAND}{_NO_ACCESS_AFTER}"
_NO_ACCESS_BODY_HTML = f"{_NO_ACCESS_BEFORE}<code>{_NO_ACCESS_COMMAND}</code>{_NO_ACCESS_AFTER}"
_NO_ACCESS_PAGE = f"""<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{_NO_ACCESS_TITLE}</title>
<style>
body {{ font-family: system-ui, sans-serif; margin: 20vh auto 0; max-width: 32rem;
  padding: 0 1rem; text-align: center; color: #1d2a3e; }}
h1 {{ font-size: 1.5rem; }}
</style>
</head>
<body>
<h1>{_NO_ACCESS_TITLE}</h1>
<p>{_NO_ACCESS_BODY_HTML}</p>
</body>
</html>
"""
_NO_ACCESS_TEXT = f"{_NO_ACCESS_TITLE}. {_NO_ACCESS_BODY}"
_WRONG_HOST_TEXT = "Diese Adresse gehört nicht zu dieser Seite."


# -------------------------------------------------------------- results of the tools ---
class BookVersion(BaseModel):
    """The result of the tool `book_version`."""

    has_book: bool = Field(description="False when the book directory has no book.")
    version: str = Field(
        description="Changes with each change of a file of the book. Empty without a book.")
    build: str = Field(
        description="Changes with the files of the page. Empty when the page is not built.")


class OpenUi(BaseModel):
    """The result of the tool `open_ui`."""

    opened: bool = Field(description="True when the browser of this computer opened the page.")
    url: str = Field(
        description="A URL of the page with its own token. It works one time, for 10 minutes, "
                    "on this computer.")


class Reverted(BaseModel):
    """The result of the tool `revert`."""

    reverted: str = Field(description="The commit that the revert undid.")
    commit: str = Field(description="The new commit of the revert.")
    message: str = Field(description="One line for the user.")


# ------------------------------------------------------------------ page and version ---
def page_dir() -> Path | None:
    """The directory of the built page, or None when no build exists."""
    for directory in (PACKAGE_PAGE, CLONE_PAGE):
        if (directory / "index.html").is_file():
            return directory
    return None


def _files_digest(root: Path, skip_top: tuple[str, ...] = (), skip_suffix: str = "") -> str:
    """A hash of the name, the change time and the size of each file under `root`.

    The walk does not enter the folders `skip_top` of `root`: the folder .git of a book grows
    with each change, and the page asks for the version each 5 seconds.
    """
    lines = []
    for folder, folders, files in os.walk(root):
        if folder == str(root):
            folders[:] = [name for name in folders if name not in skip_top]
        for name in files:
            if skip_suffix and name.endswith(skip_suffix):
                continue
            path = Path(folder, name)
            try:
                stat = path.stat()
            except OSError:  # the file went away during the walk
                continue
            lines.append(
                f"{path.relative_to(root).as_posix()}\0{stat.st_mtime_ns}\0{stat.st_size}\n")
    return hashlib.sha256("".join(sorted(lines)).encode()).hexdigest()[:16]


def book_version(root: Path) -> str:
    """The version of the book in `root`. It changes with each change of a file of the book."""
    return _files_digest(root, _NOT_IN_VERSION, _CACHE_SUFFIX)


def build_id() -> str:
    """The version of the built page. Empty when no build exists."""
    directory = page_dir()
    return _files_digest(directory) if directory else ""


class _PageFiles(StaticFiles):
    """The files of the page. The browser must ask again before it uses a stored file.

    The file names of the shipped page have no hash: a new build changes the same files. Without
    this header, the browser can use a stored file of an old build.
    """

    def file_response(self, *args, **kwargs) -> Response:
        response = super().file_response(*args, **kwargs)
        response.headers["Cache-Control"] = "no-cache"
        return response


# ------------------------------------------------------------------------- endpoint ---
class WebUi:
    """One HTTP endpoint: the page, the tools of the allowlist, the tokens and the session."""

    def __init__(
        self,
        tools: Iterable[Callable],
        directory: Path,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._clock = clock
        self._session = secrets.token_urlsafe(32)
        self._xsrf = secrets.token_urlsafe(32)
        self._tokens: dict[str, float] = {}  # token → the time when it stops to work
        self._task: asyncio.Task | None = None
        self._server: uvicorn.Server | None = None
        self._start_error: BaseException | None = None
        self._socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            self._socket.bind((HOST, 0))  # a free port
            self.port: int = self._socket.getsockname()[1]
            self.app = self._build_app(tools, directory)
        except BaseException:
            self._socket.close()
            raise

    @property
    def host(self) -> str:
        return f"{HOST}:{self.port}"

    @property
    def origin(self) -> str:
        return f"http://{self.host}"

    @property
    def cookie_name(self) -> str:
        return f"beancount_ui_{self.port}"

    @property
    def xsrf_cookie_name(self) -> str:
        return f"beancount_ui_xsrf_{self.port}"

    @property
    def running(self) -> bool:
        return self._task is not None and not self._task.done()

    def _build_app(self, tools: Iterable[Callable], directory: Path) -> ASGIApp:
        # A second FastMCP server that has only the tools of the allowlist. A tool that is not
        # in the list does not exist on this entry point.
        web = FastMCP(
            "beancount-web",
            stateless_http=True,
            json_response=True,
            transport_security=TransportSecuritySettings(
                enable_dns_rebinding_protection=True,
                allowed_hosts=[self.host],
                allowed_origins=[self.origin],
            ),
        )
        for tool in tools:
            web.add_tool(tool)
        app = web.streamable_http_app()
        app.router.routes.append(Mount("/", _PageFiles(directory=directory, html=True)))
        return _Gate(app, self)

    # -- tokens and session --
    def new_url(self) -> str:
        """A URL of the page with a new token."""
        now = self._clock()
        self._tokens = {t: end for t, end in self._tokens.items() if end > now}
        token = secrets.token_urlsafe(32)
        self._tokens[token] = now + TOKEN_SECONDS
        return f"{self.origin}/?token={token}"

    def discard_url(self, url: str) -> None:
        """Make the token of a URL that nobody opened stop to work."""
        self._tokens.pop(url.partition("?token=")[2], None)

    def _use_token(self, token: str) -> bool:
        end = self._tokens.pop(token, None)  # one use
        return end is not None and self._clock() < end

    def _has_session(self, request: Request) -> bool:
        cookie = request.cookies.get(self.cookie_name, "")
        return secrets.compare_digest(cookie.encode(), self._session.encode())

    def _has_xsrf(self, request: Request) -> bool:
        value = request.headers.get(XSRF_HEADER, "")
        return secrets.compare_digest(value.encode(), self._xsrf.encode())

    def refusal(self, request: Request) -> Response | None:
        """The answer for a request that must not pass, or None when the request can pass."""
        if request.headers.get("host") != self.host:
            return PlainTextResponse(_WRONG_HOST_TEXT, status_code=421)
        is_get = request.method in ("GET", "HEAD")
        token = request.query_params.get("token")
        if token is not None:
            # Only GET uses a token: a HEAD of a link preview must not use up the URL.
            if request.method == "GET" and self._use_token(token):
                # The redirect removes the token from the address bar and the history entry.
                response = RedirectResponse("/", status_code=303)
                response.set_cookie(
                    self.cookie_name, self._session, httponly=True, samesite="strict", path="/")
                # Not HttpOnly: the script of the page reads the value and sends it as a header.
                response.set_cookie(
                    self.xsrf_cookie_name, self._xsrf, httponly=False, samesite="strict", path="/")
                response.headers["Cache-Control"] = "no-store"
                response.headers["Referrer-Policy"] = "no-referrer"
                return response
        elif self._has_session(request):
            if request.method in _SAFE_METHODS or self._has_xsrf(request):
                return None
        if is_get:
            return HTMLResponse(_NO_ACCESS_PAGE, status_code=403,
                                headers={"Cache-Control": "no-store"})
        return PlainTextResponse(_NO_ACCESS_TEXT, status_code=403)

    # -- life --
    async def start(self) -> None:
        """Serve in the running event loop. Return when the endpoint accepts connections."""
        # No access log and no log configuration: uvicorn must not write to stdout.
        config = uvicorn.Config(
            self.app, log_config=None, access_log=False, lifespan="on",
            timeout_graceful_shutdown=STOP_SECONDS, server_header=False)
        self._server = uvicorn.Server(config)
        self._task = asyncio.get_running_loop().create_task(self._serve())
        while not self._server.started:
            if self._task.done():
                self._socket.close()
                cause = self._start_error or "uvicorn stopped during its start"
                raise RuntimeError(f"The HTTP server of the page did not start: {cause!r}")
            await asyncio.sleep(0.01)

    async def _serve(self) -> None:
        # uvicorn calls sys.exit when its startup fails. Without this catch, the SystemExit ends
        # the MCP process.
        try:
            await self._server.serve(sockets=[self._socket])
        except (Exception, SystemExit) as error:
            self._start_error = error

    async def stop(self) -> None:
        """Stop the HTTP server and wait for its end."""
        if self._server is None or self._task is None:
            self._socket.close()
            return
        self._server.should_exit = True
        await asyncio.wait([self._task], timeout=STOP_SECONDS + 2)
        if not self._task.done():
            self._task.cancel()


class _Gate:
    """ASGI middleware: a request passes only when `WebUi.refusal` gives None.

    Each HTTP response gets the headers of `SECURITY_HEADERS`: the page, its files, the tools,
    the redirect of a token and each refusal.
    """

    def __init__(self, app: ASGIApp, ui: WebUi) -> None:
        self.app = app
        self.ui = ui

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "lifespan":
            await self.app(scope, receive, send)
        elif scope["type"] == "http":
            async def send_with_headers(message: Message) -> None:
                if message["type"] == "http.response.start":
                    MutableHeaders(scope=message).update(SECURITY_HEADERS)
                await send(message)

            refusal = self.ui.refusal(Request(scope))
            await (refusal or self.app)(scope, receive, send_with_headers)
        else:  # the page uses no WebSocket
            await send({"type": "websocket.close", "code": 1008})


# ------------------------------------------------------- the endpoint of the process ---
_ui: WebUi | None = None
_lock: asyncio.Lock | None = None


async def start(tools: Iterable[Callable], directory: Path) -> WebUi:
    """The endpoint of this process. The first call starts it. A later call gives the same."""
    global _ui, _lock
    if _lock is None:
        _lock = asyncio.Lock()
    async with _lock:
        if _ui is None or not _ui.running:
            ui = WebUi(tools, directory)
            await ui.start()
            _ui = ui
        return _ui


async def stop() -> None:
    """Stop the endpoint of this process, if it runs."""
    global _ui, _lock
    ui, _ui, _lock = _ui, None, None
    if ui is not None:
        await ui.stop()
