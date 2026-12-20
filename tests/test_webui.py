"""The HTTP entry point for the page "Haushaltsbuch": webui.py, `open_ui` and `book_version`.

Two kinds of test:

- In this process: a `WebUi` endpoint on a free port of 127.0.0.1, with a fake clock for the
  life of a token. httpx sends the requests.
- A server process over stdio, as the Claude desktop app starts it. The test writes and reads
  the JSON-RPC lines itself, so it sees each line of stdout and the end of the process.

The page is a temporary directory with a small index.html. No test opens a browser.
"""
from __future__ import annotations

import asyncio
import json
import os
import subprocess
import sys
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

import httpx
import pytest

from beancount_mcp import webui
from beancount_mcp.ledger import LedgerError

import gitbook

PAGE = "<!doctype html><title>Haushaltsbuch</title><p>Testseite</p>"
MCP_HEADERS = {"Accept": "application/json, text/event-stream", "Content-Type": "application/json"}

# The arguments of the call of each tool of HTTP_TOOLS on the Testbuch. A new tool in
# HTTP_TOOLS needs an entry here: test_each_http_tool_has_arguments fails without it.
HTTP_TOOL_ARGUMENTS: dict[str, dict] = {
    "book_info": {},
    "book_version": {},
    "list_rules": {},
    "list_schedules": {},
    "list_transactions": {},
    "report_book": {},
    "list_plan_drafts": {},
    "get_plan_draft": {"draft_id": "<the id of the draft that the test makes>"},
    "active_plan": {},
    "working_state_version": {},
    "list_claude_tasks": {},
    "request_claude_task": {"kind": "plan", "text": "Ich will in 2 Jahren schuldenfrei sein."},
    "usual_month": {},
    "list_debts": {},
    "account_balances": {},
    # Only the preview: the call without a preview_id writes nothing.
    "approve_plan": {"draft_id": "<the id of a draft with a proposal>"},
    "revert": {"commit": "<the commit of an approval that the test makes>"},
    "delete_plan_draft": {"draft_id": "<the id of the draft that the test makes>"},
}
# The tools of HTTP_TOOLS that write. Each other tool of the list reads only.
HTTP_WRITE_TOOLS = {"request_claude_task", "approve_plan", "revert", "delete_plan_draft"}
# The write tools that change or delete data. The page asks the end user before each one: the
# page of a draft is the preview of the approval, a dialog confirms the delete of a draft, and the
# undo of an approval is the action of the end user (CR-11, FL-1, FL-6; ticket #192).
HTTP_DESTRUCTIVE_TOOLS = {"approve_plan", "revert", "delete_plan_draft"}


@pytest.fixture
def page(tmp_path) -> Path:
    directory = tmp_path / "page"
    directory.mkdir()
    (directory / "index.html").write_text(PAGE, encoding="utf-8")
    return directory


@pytest.fixture
def testbuch(server, isolated_home) -> Path:
    """The Testbuch small-business as the current book."""
    target = isolated_home / "testbuch"
    server._create_demo_book("small-business", str(target))
    return target


class Clock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


def call(name: str, arguments: dict | None = None, request_id: int = 1) -> dict:
    return {"jsonrpc": "2.0", "id": request_id, "method": "tools/call",
            "params": {"name": name, "arguments": arguments or {}}}


def serve(tools, page: Path, scenario, clock=None):
    """Run `scenario(ui, client)` against a started endpoint.

    The client starts without a cookie. It does not follow a redirect. It keeps each cookie
    that a response sets, also the cookies of the redirect of a token. It sends these cookies
    with each later request without a header `Cookie` of its own. A request without the
    session cookie comes before the first token, uses a client of its own, or sends an empty
    header `Cookie`.
    """
    async def main():
        ui = webui.WebUi(tools, page, **({"clock": clock} if clock else {}))
        await ui.start()
        try:
            async with httpx.AsyncClient(base_url=ui.origin, timeout=10) as client:
                return await scenario(ui, client)
        finally:
            await ui.stop()
    return asyncio.run(main())


async def session_cookie(ui: webui.WebUi, client: httpx.AsyncClient) -> dict[str, str]:
    """Open a URL with a token and give the headers of the page for the next requests.

    The headers are the session cookie and the XSRF value, as the script of the page sends them.
    """
    response = await client.get(ui.new_url())
    assert response.status_code == 303
    return {"Cookie": f"{ui.cookie_name}={response.cookies[ui.cookie_name]}",
            webui.XSRF_HEADER: response.cookies[ui.xsrf_cookie_name]}


def browser_headers(browser: httpx.Client, port: int) -> dict[str, str]:
    """The headers of a tool call of the page, for a client that keeps the cookies."""
    return {**MCP_HEADERS, webui.XSRF_HEADER: browser.cookies[f"beancount_ui_xsrf_{port}"]}


# ------------------------------------------------------- token and session cookie ---
def test_a_url_with_a_token_gives_a_redirect_and_the_session_cookie(page):
    async def scenario(ui, client):
        url = ui.new_url()
        assert url.startswith(f"http://127.0.0.1:{ui.port}/?token=")
        first = await client.get(url)
        assert first.status_code == 303
        assert first.headers["location"] == "/"  # the address has no token after the redirect
        # The first Set-Cookie is the session cookie. headers["set-cookie"] joins all of them.
        set_cookie = first.headers.get_list("set-cookie")[0]
        assert set_cookie.startswith(f"beancount_ui_{ui.port}=")
        assert "HttpOnly" in set_cookie and "SameSite=strict" in set_cookie
        cookie = {"Cookie": f"{ui.cookie_name}={first.cookies[ui.cookie_name]}"}
        home = await client.get("/", headers=cookie)
        assert home.status_code == 200 and home.text == PAGE
    serve([], page, scenario)


def test_a_request_without_the_cookie_gets_the_page_for_no_access(page):
    async def scenario(ui, client):
        response = await client.get("/")
        assert response.status_code == 403
        assert response.headers["content-type"].startswith("text/html")
        assert '<html lang="de">' in response.text
        assert "<h1>Diese Adresse gilt nicht mehr</h1>" in response.text
        # The slash command is in code format inside the sentence (L-22).
        assert ("<p>Öffne die Seite im Chat mit <code>/beancount:report</code>.</p>"
                in response.text)
        assert PAGE not in response.text
        wrong = await client.get("/", headers={"Cookie": f"{ui.cookie_name}=wrong"})
        assert wrong.status_code == 403
    serve([], page, scenario)


def test_a_token_works_one_time(page):
    async def scenario(ui, client):
        url = ui.new_url()
        assert (await client.get(url)).status_code == 303
        second = await client.get(url)
        assert second.status_code == 403 and "set-cookie" not in second.headers
        assert (await client.get("/?token=wrong")).status_code == 403
    serve([], page, scenario)


def test_a_used_token_is_refused_also_with_the_cookie(page):
    async def scenario(ui, client):
        url = ui.new_url()
        cookie = await session_cookie(ui, client)
        assert (await client.get(url, headers=cookie)).status_code == 303
        assert (await client.get(url, headers=cookie)).status_code == 403
    serve([], page, scenario)


def test_a_token_stops_to_work_after_10_minutes(page):
    clock = Clock()

    async def scenario(ui, client):
        in_time, late = ui.new_url(), ui.new_url()
        clock.now += 599
        assert (await client.get(in_time)).status_code == 303
        clock.now += 1
        response = await client.get(late)
        assert response.status_code == 403 and "set-cookie" not in response.headers
    serve([], page, scenario, clock)


def test_only_get_uses_a_token(page):
    async def scenario(ui, client):
        post, head = ui.new_url(), ui.new_url()
        response = await client.post(post)
        assert response.status_code == 403 and "set-cookie" not in response.headers
        # A HEAD (a link preview) does not use up the URL.
        response = await client.head(head)
        assert response.status_code == 403 and "set-cookie" not in response.headers
        assert (await client.get(head)).status_code == 303
    serve([], page, scenario)


def test_two_urls_each_work_one_time(page):
    """The browser opens its own URL. The URL in the result of open_ui then still works."""
    async def scenario(ui, client):
        browser, result = ui.new_url(), ui.new_url()
        assert browser != result
        assert (await client.get(browser)).status_code == 303
        assert (await client.get(result)).status_code == 303
        assert (await client.get(result)).status_code == 403
    serve([], page, scenario)


def test_a_discarded_url_does_not_work(page):
    async def scenario(ui, client):
        url = ui.new_url()
        ui.discard_url(url)
        assert (await client.get(url)).status_code == 403
    serve([], page, scenario)


def test_a_failed_start_is_an_error_and_does_not_end_the_process(page):
    async def main():
        ui = webui.WebUi([], page)

        async def broken(scope, receive, send):
            raise ValueError("broken app")
        ui.app = broken
        try:
            with pytest.raises(RuntimeError, match="did not start"):
                await ui.start()
            assert not ui.running
        finally:
            await ui.stop()
    asyncio.run(main())


# ------------------------------------------------------------------ Host and Origin ---
def test_a_foreign_host_gets_421(page):
    async def scenario(ui, client):
        cookie = await session_cookie(ui, client)
        for host in ("attacker.example", f"localhost:{ui.port}", "127.0.0.1",
                     f"127.0.0.1:{ui.port + 1}", f"{ui.host}.attacker.example",
                     f"attacker.{ui.host}"):
            response = await client.get("/", headers={**cookie, "Host": host})
            assert response.status_code == 421, host
            assert response.text == "Diese Adresse gehört nicht zu dieser Seite."
        # A foreign host cannot use a token.
        url = ui.new_url()
        assert (await client.get(url, headers={"Host": "attacker.example"})).status_code == 421
        assert (await client.get(url)).status_code == 303
    serve([], page, scenario)


def test_post_mcp_without_the_cookie_gets_403_with_a_short_body(server, testbuch, page):
    async def scenario(ui, client):
        response = await client.post("/mcp", json=call("book_version"), headers=MCP_HEADERS)
        assert response.status_code == 403
        assert response.headers["content-type"].startswith("text/plain")
        assert "structuredContent" not in response.text
    serve(server.HTTP_TOOLS, page, scenario)


def foreign_origins(ui: webui.WebUi) -> list[str]:
    """Origins that are near the origin of the endpoint, but not the same."""
    return [
        "http://attacker.example",
        "null",
        f"http://localhost:{ui.port}",  # the same computer, another host name
        f"http://127.0.0.1:{ui.port + 1}",  # another port
        f"https://{ui.host}",  # another scheme
        f"http://{ui.host}.attacker.example",  # a longer host name
        "http://127.0.0.1",  # no port
    ]


def test_post_mcp_with_a_foreign_origin_gets_403(server, testbuch, page):
    async def scenario(ui, client):
        cookie = await session_cookie(ui, client)
        headers = {**MCP_HEADERS, **cookie}
        for origin in foreign_origins(ui):
            foreign = await client.post(
                "/mcp", json=call("book_version"), headers={**headers, "Origin": origin})
            assert foreign.status_code == 403, origin
            assert "structuredContent" not in foreign.text
        own = await client.post(
            "/mcp", json=call("book_version"), headers={**headers, "Origin": ui.origin})
        assert own.status_code == 200
    serve(server.HTTP_TOOLS, page, scenario)


def test_a_cors_preflight_from_another_origin_is_refused(server, testbuch, page):
    """The endpoint allows no preflight, so a page of another site cannot send the XSRF header."""
    async def scenario(ui, client):
        preflight = {
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": f"content-type, {webui.XSRF_HEADER.lower()}",
        }
        # A browser sends a preflight without cookies. The test also sends it with the cookie.
        cookie = await session_cookie(ui, client)
        responses = []
        for origin in foreign_origins(ui):
            for path in ("/mcp", "/"):
                for headers in ({"Cookie": ""}, cookie):
                    response = await client.options(
                        path, headers={**preflight, **headers, "Origin": origin})
                    responses.append((origin, path, response))
        return responses
    for origin, path, response in serve(server.HTTP_TOOLS, page, scenario):
        assert response.status_code >= 400, (origin, path, response.status_code)
        allowed = [name for name in response.headers
                   if name.startswith("access-control-allow-")]
        assert allowed == [], (origin, path, allowed)


@pytest.mark.parametrize("path", [
    "/../secret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt", "/assets/../../secret.txt",
    "/link.txt",
])
def test_a_file_request_stays_in_the_folder_of_the_page(page, path):
    """A request with `..` or a link to a file outside the folder gets no file of the folder above."""
    (page.parent / "secret.txt").write_text("geheim", encoding="utf-8")
    (page / "assets").mkdir()
    (page / "link.txt").symlink_to(page.parent / "secret.txt")

    async def raw_get(ui, target: str, cookie: str) -> bytes:
        # httpx removes `..` from a path. The test writes the request line itself.
        reader, writer = await asyncio.open_connection(webui.HOST, ui.port)
        writer.write(f"GET {target} HTTP/1.1\r\nHost: {ui.host}\r\nCookie: {cookie}\r\n"
                     "Connection: close\r\n\r\n".encode())
        await writer.drain()
        answer = await reader.read()
        writer.close()
        await writer.wait_closed()
        return answer

    async def scenario(ui, client):
        response = await client.get(ui.new_url())
        cookie = f"{ui.cookie_name}={response.cookies[ui.cookie_name]}"
        page_answer = await raw_get(ui, "/index.html", cookie)
        return page_answer, await raw_get(ui, path, cookie)
    page_answer, answer = serve([], page, scenario)
    assert page_answer.startswith(b"HTTP/1.1 200") and b"Testseite" in page_answer
    assert answer.startswith(b"HTTP/1.1 404"), answer[:40]
    assert b"geheim" not in answer


def test_each_response_has_the_headers_that_stop_framing_and_type_guessing(server, testbuch, page):
    """The page, a file, a tool call, the redirect of a token, a 403, a 421, and a 404 (#433)."""
    (page / "assets").mkdir()
    (page / "assets" / "index.js").write_text("console.log(1)", encoding="utf-8")

    async def scenario(ui, client):
        answers = {"redirect": await client.get(ui.new_url())}
        cookie = {"Cookie": f"{ui.cookie_name}={answers['redirect'].cookies[ui.cookie_name]}",
                  webui.XSRF_HEADER: answers["redirect"].cookies[ui.xsrf_cookie_name]}
        answers["page"] = await client.get("/", headers=cookie)
        answers["file"] = await client.get("/assets/index.js", headers=cookie)
        answers["tool"] = await client.post(
            "/mcp", json=call("book_version"), headers={**MCP_HEADERS, **cookie})
        answers["missing file"] = await client.get("/assets/none.js", headers=cookie)
        answers["403 page"] = await client.get("/", headers={"Cookie": ""})
        answers["403 text"] = await client.post(
            "/mcp", json=call("book_version"), headers={**MCP_HEADERS, "Cookie": ""})
        answers["421"] = await client.get("/", headers={**cookie, "Host": "attacker.example"})
        return answers
    answers = serve(server.HTTP_TOOLS, page, scenario)
    codes = {name: response.status_code for name, response in answers.items()}
    assert codes == {"redirect": 303, "page": 200, "file": 200, "tool": 200, "missing file": 404,
                     "403 page": 403, "403 text": 403, "421": 421}
    for name, response in answers.items():
        policy = response.headers.get("content-security-policy", "")
        assert "frame-ancestors 'none'" in policy, name
        assert "default-src 'self'" in policy, name
        assert response.headers.get("x-frame-options") == "DENY", name
        assert response.headers.get("x-content-type-options") == "nosniff", name
        assert len(response.headers.get_list("content-security-policy")) == 1, name


def test_the_policy_allows_no_script_of_another_source():
    directives = dict(part.split(" ", 1) for part in webui.CONTENT_SECURITY_POLICY.split("; "))
    assert directives["script-src"] == "'self'"
    assert directives["connect-src"] == "'self'"
    assert directives["object-src"] == "'none'"
    assert directives["frame-ancestors"] == "'none'"


def test_the_endpoint_listens_only_on_127_0_0_1(page):
    async def scenario(ui, client):
        address = ui._socket.getsockname()[0]
        other = None
        if sys.platform.startswith("linux"):
            # Linux answers each address of 127.0.0.0/8. A socket on 0.0.0.0 accepts 127.0.0.2.
            try:
                _, writer = await asyncio.open_connection("127.0.0.2", ui.port)
                writer.close()
                other = "connected"
            except OSError:
                other = "refused"
        return address, other
    address, other = serve([], page, scenario)
    assert webui.HOST == "127.0.0.1"
    assert address == "127.0.0.1"
    assert other in (None, "refused")


# ------------------------------------------------------------------ tools over HTTP ---
def test_each_http_tool_has_arguments(server):
    names = [tool.__name__ for tool in server.HTTP_TOOLS]
    assert sorted(names) == sorted(HTTP_TOOL_ARGUMENTS), (
        "Add the arguments of each tool of HTTP_TOOLS to HTTP_TOOL_ARGUMENTS.")


def next_month(today: date) -> str:
    return f"{today.year + 1}-01" if today.month == 12 else f"{today.year}-{today.month + 1:02d}"


def proposal_draft(server) -> str:
    """A draft with a proposal on the Testbuch: the smallest expense of a usual month, next month."""
    usual = server.usual_month()
    category = min((c for c in usual.categories if c.kind == "expense"), key=lambda c: c.amount)
    month = next_month(date.today())
    server.save_plan_proposal({
        "goal_kind": "sparen", "goal_text": "Ich will weniger ausgeben.",
        "first_month": month, "goal_month": month, "reachable": True,
        "amounts": {category.account: {month: str(category.amount)}},
    }, "Der Vorschlag.", name="Weniger ausgeben")
    (draft,) = server.list_plan_drafts().drafts
    return draft.id


def approved_plan(server) -> str:
    """Approve a draft with the tools of the chat. Gives the commit of the approval."""
    draft_id = proposal_draft(server)
    preview = server.approve_plan(draft_id)
    return server.approve_plan(draft_id, preview.preview_id).commit


@pytest.mark.parametrize("name", sorted(HTTP_TOOL_ARGUMENTS))
def test_an_http_tool_gives_a_structured_result(server, testbuch, page, name):
    arguments = dict(HTTP_TOOL_ARGUMENTS[name])
    if name == "approve_plan":
        arguments["draft_id"] = proposal_draft(server)
    elif "draft_id" in arguments:  # the id of a draft is random: the test makes a draft
        arguments["draft_id"] = server.request_claude_task(
            "plan", "Ich will in 2 Jahren schuldenfrei sein.").draft_id
    if "commit" in arguments:
        arguments["commit"] = approved_plan(server)

    async def scenario(ui, client):
        cookie = await session_cookie(ui, client)
        response = await client.post(
            "/mcp", json=call(name, arguments), headers={**MCP_HEADERS, **cookie})
        assert response.status_code == 200
        assert response.headers["content-type"].startswith("application/json")
        return response.json()["result"]
    result = serve(server.HTTP_TOOLS, page, scenario)
    assert not result.get("isError"), result
    assert isinstance(result["structuredContent"], dict) and result["structuredContent"]


def test_only_the_tools_of_the_allowlist_are_on_http(server, testbuch, page):
    async def scenario(ui, client):
        headers = {**MCP_HEADERS, **await session_cookie(ui, client)}
        listed = await client.post(
            "/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"}, headers=headers)
        refused = await client.post(
            "/mcp", headers=headers,
            json=call("add_rule", {"kind": "payee", "pattern": "BILLA",
                                   "account": "Expenses:Wareneinkauf"}))
        return listed.json()["result"]["tools"], refused.json()
    before = gitbook.head(testbuch), server.list_rules()
    tools, refused = serve(server.HTTP_TOOLS, page, scenario)
    assert sorted(t["name"] for t in tools) == sorted(HTTP_TOOL_ARGUMENTS)
    assert "error" in refused or refused["result"]["isError"]
    assert "structuredContent" not in refused.get("result", {})
    assert (gitbook.head(testbuch), server.list_rules()) == before


def test_each_http_tool_reads_only_or_is_a_known_write_tool(server):
    """A tool of the allowlist reads only, or it is in HTTP_WRITE_TOOLS (ADR 0011, ADR 0013)."""
    registered = {tool.name: tool for tool in asyncio.run(server.mcp.list_tools())}
    writes = {tool.__name__ for tool in server.HTTP_TOOLS
              if not registered[tool.__name__].annotations.readOnlyHint}
    assert writes == HTTP_WRITE_TOOLS == {tool.__name__ for tool in server.HTTP_WRITE_TOOLS}
    destructive = {name for name in writes if registered[name].annotations.destructiveHint}
    # A new tool of the page that deletes or overwrites data needs a confirmation in the page.
    assert destructive == HTTP_DESTRUCTIVE_TOOLS


# ------------------------------------------------------------- XSRF and write tools ---
GOAL = "Ich will in 2 Jahren schuldenfrei sein."


def working_state(server) -> tuple:
    return server.list_plan_drafts().drafts, server.list_claude_tasks().tasks


def test_the_redirect_of_a_token_sets_the_xsrf_cookie_for_the_script_of_the_page(page):
    async def scenario(ui, client):
        first = await client.get(ui.new_url())
        cookies = {line.split("=", 1)[0]: line for line in first.headers.get_list("set-cookie")}
        assert sorted(cookies) == sorted([ui.cookie_name, ui.xsrf_cookie_name])
        xsrf = cookies[ui.xsrf_cookie_name]
        assert ui.xsrf_cookie_name == f"beancount_ui_xsrf_{ui.port}"
        assert "HttpOnly" not in xsrf and "SameSite=strict" in xsrf and "Path=/" in xsrf
        session = cookies[ui.cookie_name]
        assert "HttpOnly" in session and "SameSite=strict" in session and "Path=/" in session
        # The two values are different: the XSRF value does not give the session.
        assert first.cookies[ui.xsrf_cookie_name] != first.cookies[ui.cookie_name]
        again = await client.get(ui.new_url())  # a second tab gets the same value
        assert again.cookies[ui.xsrf_cookie_name] == first.cookies[ui.xsrf_cookie_name]
    serve([], page, scenario)


def test_a_write_without_the_xsrf_value_is_refused_and_stores_no_task(server, testbuch, page):
    write = call("request_claude_task", {"kind": "plan", "text": GOAL})

    async def scenario(ui, client):
        headers = {**MCP_HEADERS, **await session_cookie(ui, client)}
        cookie_only = {k: v for k, v in headers.items() if k != webui.XSRF_HEADER}
        answers = [
            await client.post("/mcp", json=write, headers=cookie_only),
            await client.post("/mcp", json=write, headers={**cookie_only, webui.XSRF_HEADER: ""}),
            await client.post("/mcp", json=write, headers={**headers, webui.XSRF_HEADER: "wrong"}),
            # The value of the session cookie is not the XSRF value.
            await client.post("/mcp", json=write, headers={
                **headers, webui.XSRF_HEADER: headers["Cookie"].partition("=")[2]}),
            # A cookie alone is not the header: a foreign site sends the cookies, not the header.
            await client.post("/mcp", json=write, headers={
                **cookie_only,
                "Cookie": f"{headers['Cookie']}; {ui.xsrf_cookie_name}={headers[webui.XSRF_HEADER]}"}),
        ]
        for answer in answers:
            assert answer.status_code == 403
            assert answer.headers["content-type"].startswith("text/plain")
            assert "structuredContent" not in answer.text
        # A read is a POST too: it needs the value. A GET of the page does not.
        read = await client.post("/mcp", json=call("book_version"), headers=cookie_only)
        assert read.status_code == 403
        assert (await client.get("/", headers=cookie_only)).status_code == 200
    before = working_state(server)
    serve(server.HTTP_TOOLS, page, scenario)
    assert working_state(server) == before == ([], [])


def test_a_write_with_a_foreign_origin_is_refused_and_stores_no_task(server, testbuch, page):
    write = call("request_claude_task", {"kind": "plan", "text": GOAL})

    async def scenario(ui, client):
        headers = {**MCP_HEADERS, **await session_cookie(ui, client)}
        # The page on a different port of 127.0.0.1 can read the XSRF cookie: browsers share the
        # cookies of a host between ports. It sends the right value, and its Origin refuses it.
        for origin in foreign_origins(ui):
            answer = await client.post("/mcp", json=write, headers={**headers, "Origin": origin})
            assert answer.status_code == 403, origin
            assert "structuredContent" not in answer.text
    serve(server.HTTP_TOOLS, page, scenario)
    assert working_state(server) == ([], [])


def test_a_write_of_the_page_stores_a_draft_that_waits_and_its_task(server, testbuch, page):
    """The first write over HTTP: a goal of the page is a new draft and a task (spec #134)."""
    async def scenario(ui, client):
        headers = {**MCP_HEADERS, **await session_cookie(ui, client), "Origin": ui.origin}
        first = await client.post(
            "/mcp", json=call("request_claude_task", {"kind": "plan", "text": GOAL}),
            headers=headers)
        assert first.status_code == 200
        task = first.json()["result"]["structuredContent"]
        answer = await client.post(
            "/mcp", headers=headers, json=call("request_claude_task", {
                "kind": "plan", "text": "Nur der Autokredit", "draft_id": task["draft_id"]}))
        tasks = await client.post("/mcp", json=call("list_claude_tasks"), headers=headers)
        return task, answer.json()["result"], tasks.json()["result"]["structuredContent"]["tasks"]
    task, answer, tasks = serve(server.HTTP_TOOLS, page, scenario)
    assert not answer.get("isError"), answer
    [draft] = server.list_plan_drafts().drafts
    assert draft.id == task["draft_id"] and draft.state == "wartet"
    assert [(m.author, m.text) for m in draft.messages] == [
        ("du", GOAL), ("du", "Nur der Autokredit")]
    assert task["state"] == "wartet" and task["text"] == GOAL
    # The page reads the prompt of the open task of a draft for "Chat öffnen".
    assert [t["draft_id"] for t in tasks] == [draft.id, draft.id]
    assert tasks[0]["prompt"] == task["prompt"] and "/beancount:inbox" in task["prompt"]


def test_the_page_approves_a_draft_undoes_the_approval_and_deletes_a_draft(server, testbuch, page):
    """The end of the flow of spec #134 over HTTP (ticket #192)."""
    draft_id = proposal_draft(server)
    head = gitbook.head(testbuch)

    async def scenario(ui, client):
        headers = {**MCP_HEADERS, **await session_cookie(ui, client), "Origin": ui.origin}

        async def tool(name, arguments):
            answer = await client.post("/mcp", json=call(name, arguments), headers=headers)
            assert answer.status_code == 200
            result = answer.json()["result"]
            assert not result.get("isError"), result
            return result["structuredContent"]

        preview = await tool("approve_plan", {"draft_id": draft_id})
        written = await tool("approve_plan", {"draft_id": draft_id, "preview_id": preview["preview_id"]})
        active = await tool("active_plan", {})
        drafts = await tool("list_plan_drafts", {})
        undone = await tool("revert", {"commit": active["plan"]["commit"]})
        # The toast of the undo has "Rückgängig machen": it reverts the revert (ticket #435).
        await tool("revert", {"commit": undone["commit"]})
        again = await tool("active_plan", {})
        assert again["plan"]["name"] == "Weniger ausgeben"
        await tool("revert", {"commit": again["plan"]["commit"]})
        after_undo = await tool("active_plan", {})
        other = server.request_claude_task("plan", GOAL).draft_id
        before_delete = gitbook.head(testbuch)
        await tool("delete_plan_draft", {"draft_id": other})
        return preview, written, active, drafts, after_undo, before_delete

    preview, written, active, drafts, after_undo, before_delete = serve(
        server.HTTP_TOOLS, page, scenario)
    assert preview["written"] is False and written["written"] is True
    assert active["plan"]["name"] == "Weniger ausgeben"
    assert active["plan"]["commit"] == written["commit"]
    assert drafts == {"drafts": []}
    assert after_undo["plan"] is None
    # The revert gives back the files of the book before the approval.
    assert gitbook.is_clean(testbuch) and gitbook.head(testbuch) != head
    # The delete of a draft changes only the working state: no new commit.
    assert gitbook.head(testbuch) == before_delete
    assert server.list_plan_drafts().drafts == []


def test_the_page_reverts_only_an_approval_and_the_chat_reverts_each_commit(
        server, testbuch, page):
    """Ticket #435: the call of `revert` from the page refuses a commit that is no approval."""
    server.open_accounts("2020-01-01 open Expenses:Probe")
    other = gitbook.head(testbuch)[:7]
    files = {p.name: p.read_text() for p in testbuch.glob("*.beancount")}

    async def scenario(ui, client):
        headers = {**MCP_HEADERS, **await session_cookie(ui, client), "Origin": ui.origin}
        answers = []
        for commit in (other, "HEAD", "nothere"):
            answer = await client.post(
                "/mcp", json=call("revert", {"commit": commit}), headers=headers)
            assert answer.status_code == 200
            answers.append(answer.json()["result"])
        return answers

    refused, head, unknown = serve(server.HTTP_TOOLS, page, scenario)
    for result in (refused, head, unknown):
        assert result["isError"] and "structuredContent" not in result
    text = refused["content"][0]["text"]
    assert text.endswith(
        f"Nicht rückgängig gemacht. Der gespeicherte Stand {other} ist keine Freigabe eines Plans. "
        "Hier machst du nur eine Freigabe rückgängig. "
        f"Andere Änderungen machst du im Chat mit /beancount:undo {other} rückgängig.")
    assert "Traceback" not in text
    assert unknown["content"][0]["text"].endswith(
        "Nicht rückgängig gemacht. Das Haushaltsbuch hat keinen gespeicherten Stand nothere. "
        "Lade die Seite neu und versuch es noch einmal.")
    # The book does not change.
    assert gitbook.head(testbuch)[:7] == other and gitbook.is_clean(testbuch)
    assert {p.name: p.read_text() for p in testbuch.glob("*.beancount")} == files
    # The tool `revert` of the chat keeps its behaviour.
    done = server.revert(other)
    assert done.reverted == other and gitbook.head(testbuch)[:7] == done.commit != other
    assert "Expenses:Probe" not in (testbuch / "accounts.beancount").read_text()


# --------------------------------------------------------------------- book_version ---
def test_book_version_changes_only_with_the_book(server, testbuch):
    first = server.book_version()
    assert first.has_book and first.version
    server.list_rules()  # a read can write the load cache of Beancount
    server.generate_report("xlsx")  # reports/ is not a part of the version
    assert server.book_version() == first
    server.open_accounts("2020-01-01 open Expenses:Probe")
    server.add_rule("payee", "BILLA", "Expenses:Probe")
    assert server.book_version().version != first.version


def test_book_version_without_a_book_is_data(server):
    result = server.book_version()
    assert result.has_book is False and result.version == ""


def test_build_changes_with_the_files_of_the_page(server, page, monkeypatch):
    monkeypatch.setattr(webui, "PACKAGE_PAGE", page)
    first = server.book_version().build
    assert first and server.book_version().build == first
    (page / "app.js").write_text("// new", encoding="utf-8")
    assert server.book_version().build != first


def test_page_dir_prefers_the_package_data(tmp_path, page, monkeypatch):
    clone = tmp_path / "dist"
    clone.mkdir()
    monkeypatch.setattr(webui, "PACKAGE_PAGE", tmp_path / "no-build")
    monkeypatch.setattr(webui, "CLONE_PAGE", clone)
    assert webui.page_dir() is None and webui.build_id() == ""
    (clone / "index.html").write_text(PAGE, encoding="utf-8")
    assert webui.page_dir() == clone
    monkeypatch.setattr(webui, "PACKAGE_PAGE", page)
    assert webui.page_dir() == page


# -------------------------------------------------------------------------- open_ui ---
def open_ui(server, scenario=None):
    """Call the tool open_ui in a new event loop and stop the endpoint at the end."""
    async def main():
        try:
            result = await server.open_ui()
            extra = await scenario(result) if scenario else None
            return result, extra
        finally:
            await webui.stop()
    return asyncio.run(main())


def test_open_ui_without_a_book_tells_to_run_onboarding(server, page, monkeypatch):
    monkeypatch.setattr(webui, "PACKAGE_PAGE", page)
    with pytest.raises(LedgerError, match=r"No book at .*/beancount:onboarding"):
        open_ui(server)


def test_open_ui_without_a_built_page_tells_the_cause(server, testbuch, tmp_path, monkeypatch):
    monkeypatch.setattr(webui, "PACKAGE_PAGE", tmp_path / "no-package-data")
    monkeypatch.setattr(webui, "CLONE_PAGE", tmp_path / "no-clone")
    with pytest.raises(LedgerError, match="The page is not built.*npm run build"):
        open_ui(server)


def test_open_ui_opens_the_browser_with_its_own_url(server, testbuch, page, monkeypatch):
    monkeypatch.setattr(webui, "PACKAGE_PAGE", page)
    opened: list[str] = []
    monkeypatch.setattr(server, "_open_in_browser", lambda url: opened.append(url) or True)

    async def scenario(result):
        async with httpx.AsyncClient(timeout=10) as client:
            again = await server.open_ui()  # a second call uses the running endpoint
            assert urlsplit(again.url).port == urlsplit(result.url).port
            return [(await client.get(url)).status_code
                    for url in (opened[0], result.url, result.url, again.url)]
    result, codes = open_ui(server, scenario)
    assert result.opened is True
    assert result.url.startswith("http://127.0.0.1:") and "/?token=" in result.url
    assert len(set(opened + [result.url])) == 3  # each URL has its own token
    assert codes == [303, 303, 403, 303]


def test_open_ui_does_not_open_the_browser_when_the_variable_is_set(
        server, testbuch, page, monkeypatch):
    monkeypatch.setattr(webui, "PACKAGE_PAGE", page)
    monkeypatch.setenv("BEANCOUNT_UI_NO_BROWSER", "1")
    monkeypatch.setattr(server, "_open_in_browser", lambda url: pytest.fail("browser opened"))
    result, _ = open_ui(server)
    assert result.opened is False and "/?token=" in result.url


def test_open_ui_reports_a_browser_that_did_not_open(server, testbuch, page, monkeypatch):
    monkeypatch.setattr(webui, "PACKAGE_PAGE", page)
    tried: list[str] = []
    monkeypatch.setattr(server, "_open_in_browser", lambda url: bool(tried.append(url)))

    async def scenario(result):
        async with httpx.AsyncClient(timeout=10) as client:
            return [(await client.get(url)).status_code for url in (tried[0], result.url)]
    result, codes = open_ui(server, scenario)
    assert result.opened is False
    assert codes == [403, 303]  # the URL that no browser opened does not work


def test_book_version_does_not_walk_the_history(server, testbuch, monkeypatch):
    walked: list[str] = []
    real = os.walk

    def walk(root):
        for folder, folders, files in real(root):
            walked.append(folder)
            yield folder, folders, files
    monkeypatch.setattr(webui.os, "walk", walk)
    server.book_version()
    assert str(testbuch) in walked
    assert not [folder for folder in walked if ".git" in Path(folder).parts]


# -------------------------------------------------------- one process: stdio and HTTP ---
# The server process, with the page of the test as the package data.
BOOTSTRAP = """
import sys
from pathlib import Path
from beancount_mcp import server, webui
webui.PACKAGE_PAGE = Path(sys.argv[1])
server.main()
"""


class Stdio:
    """A small MCP client over stdio. It keeps each line that the server writes to stdout."""

    def __init__(self, page: Path, env: dict[str, str] | None = None) -> None:
        env = {**os.environ, **(env or {"BEANCOUNT_UI_NO_BROWSER": "1"})}
        self.process = subprocess.Popen(
            [sys.executable, "-c", BOOTSTRAP, str(page)], env=env, text=True, encoding="utf-8",
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        self.lines: list[str] = []
        self._id = 0
        self.request("initialize", {
            "protocolVersion": "2025-06-18", "capabilities": {},
            "clientInfo": {"name": "test", "version": "0"}})
        self._send({"jsonrpc": "2.0", "method": "notifications/initialized"})

    def _send(self, message: dict) -> None:
        self.process.stdin.write(json.dumps(message) + "\n")
        self.process.stdin.flush()

    def request(self, method: str, params: dict) -> dict:
        self._id += 1
        self._send({"jsonrpc": "2.0", "id": self._id, "method": method, "params": params})
        while True:
            line = self.process.stdout.readline()
            assert line, "The server closed stdout: " + self.process.stderr.read()
            self.lines.append(line)
            message = json.loads(line)
            if message.get("id") == self._id:
                return message["result"]

    def tool(self, name: str, arguments: dict | None = None) -> dict:
        result = self.request("tools/call", {"name": name, "arguments": arguments or {}})
        assert not result.get("isError"), result
        return result

    def close(self, timeout: float = 5) -> tuple[int, str, str]:
        """Close stdin as a client that ends. Give the exit code, the rest of stdout, stderr."""
        self.process.stdin.close()
        try:
            code = self.process.wait(timeout)
        finally:
            self.process.kill()
        return code, self.process.stdout.read(), self.process.stderr.read()


@pytest.fixture
def stdio(page, isolated_home):
    client = Stdio(page)
    yield client
    client.process.kill()
    client.process.wait()


def make_testbuch(stdio: Stdio, home: Path) -> None:
    stdio.tool("create_demo_book", {"target_group": "small-business", "path": str(home / "book")})


def test_open_ui_over_stdio_serves_the_page(stdio, isolated_home):
    make_testbuch(stdio, isolated_home)
    result = stdio.tool("open_ui")["structuredContent"]
    assert result["opened"] is False
    url = urlsplit(result["url"])
    assert url.hostname == "127.0.0.1" and url.query.startswith("token=")
    with httpx.Client(timeout=10) as browser:  # it keeps the cookie, as a browser does
        first = browser.get(result["url"])
        assert first.status_code == 303 and first.headers["location"] == "/"
        assert f"beancount_ui_{url.port}" in browser.cookies
        home = browser.get(f"http://{url.netloc}/")
        assert home.status_code == 200 and home.text == PAGE
    assert httpx.get(f"http://{url.netloc}/", timeout=10).status_code == 403
    assert httpx.get(result["url"], timeout=10).status_code == 403  # the second use


def test_stdio_works_before_and_after_http_and_stdout_has_only_json_rpc(stdio, isolated_home):
    make_testbuch(stdio, isolated_home)
    before = stdio.tool("book_version")["structuredContent"]
    url = stdio.tool("open_ui")["structuredContent"]["url"]
    origin = url.partition("/?")[0]
    with httpx.Client(timeout=10) as browser:
        browser.get(url)
        assert browser.get(origin + "/").status_code == 200
        assert browser.get(origin + "/missing.js").status_code == 404
        headers = browser_headers(browser, urlsplit(url).port)
        over_http = browser.post(origin + "/mcp", json=call("book_version"), headers=headers)
        assert over_http.json()["result"]["structuredContent"] == before
        refused = browser.post(
            origin + "/mcp", headers=headers,
            json=call("add_rule", {"kind": "payee", "pattern": "BILLA",
                                   "account": "Expenses:Wareneinkauf"}))
        assert "error" in refused.json() or refused.json()["result"]["isError"]
        # A change over stdio shows in the next call over HTTP.
        stdio.tool("add_rule", {"kind": "payee", "pattern": "Lieferant",
                                "account": "Expenses:Wareneinkauf"})
        after_http = browser.post(origin + "/mcp", json=call("book_version"), headers=headers)
    after = stdio.tool("book_version")["structuredContent"]
    assert after == after_http.json()["result"]["structuredContent"]
    assert after["version"] != before["version"] and after["build"] == before["build"]
    code, rest, _ = stdio.close()
    assert code == 0
    for line in stdio.lines + rest.splitlines():
        assert json.loads(line)["jsonrpc"] == "2.0", line
    assert len(stdio.lines) >= 6


def test_the_process_ends_when_the_stdio_client_closes(stdio, isolated_home):
    make_testbuch(stdio, isolated_home)
    url = stdio.tool("open_ui")["structuredContent"]["url"]
    origin = url.partition("/?")[0]
    # An open connection of a browser must not keep the process alive.
    with httpx.Client(timeout=10) as browser:
        browser.get(url)
        assert browser.get(origin + "/").status_code == 200
        code, _, stderr = stdio.close(timeout=5)
    assert code == 0
    assert "Traceback" not in stderr and "Error" not in stderr, stderr
    with pytest.raises(httpx.TransportError):
        httpx.get(origin + "/", timeout=2)


def test_the_process_ends_without_a_call_of_open_ui(stdio):
    code, _, stderr = stdio.close(timeout=5)
    assert code == 0 and "Traceback" not in stderr, stderr


FAKE_BROWSER = """
import sys
from pathlib import Path
print("Opening in existing browser session.")
print("a warning of the browser", file=sys.stderr)
Path(sys.argv[1]).write_text(sys.argv[2], encoding="utf-8")
"""


def test_a_browser_that_prints_does_not_write_to_the_stdout_of_the_server(
        page, isolated_home, tmp_path):
    """The module webbrowser starts the browser command with the stdout of its process."""
    script, opened = tmp_path / "browser.py", tmp_path / "opened-url"
    script.write_text(FAKE_BROWSER, encoding="utf-8")
    stdio = Stdio(page, {"BROWSER": f"{sys.executable} {script} {opened} %s"})
    try:
        make_testbuch(stdio, isolated_home)
        result = stdio.tool("open_ui")["structuredContent"]
        assert result["opened"] is True
        browser_url = opened.read_text(encoding="utf-8")
        assert browser_url != result["url"]
        assert httpx.get(browser_url, timeout=10).status_code == 303
        stdio.tool("book_version")
        code, rest, stderr = stdio.close()
    finally:
        stdio.process.kill()
        stdio.process.wait()
    assert code == 0
    for line in stdio.lines + rest.splitlines():
        assert json.loads(line)["jsonrpc"] == "2.0", line
    assert "browser" not in stderr


def test_the_tokens_are_not_on_stdout_or_stderr(page, isolated_home, tmp_path):
    """stdout has only the URL of the result of open_ui.

    The URL that the browser opens is not on stdout or stderr.
    """
    script, opened = tmp_path / "browser.py", tmp_path / "opened-url"
    script.write_text(FAKE_BROWSER, encoding="utf-8")
    stdio = Stdio(page, {"BROWSER": f"{sys.executable} {script} {opened} %s"})
    try:
        make_testbuch(stdio, isolated_home)
        result = stdio.tool("open_ui")
        url = result["structuredContent"]["url"]
        browser_url = opened.read_text(encoding="utf-8")
        tokens = [urlsplit(u).query.partition("token=")[2] for u in (browser_url, url)]
        assert all(tokens) and tokens[0] != tokens[1]
        with httpx.Client(timeout=10) as browser:  # each token is used, as a browser does
            assert browser.get(browser_url).status_code == 303
            assert browser.get(url).status_code == 303
            assert browser.get(url).status_code == 403
        stdio.tool("book_version")
        code, rest, stderr = stdio.close()
    finally:
        stdio.process.kill()
        stdio.process.wait()
    assert code == 0
    stdout = stdio.lines + rest.splitlines()
    assert not [line for line in stdout if tokens[0] in line]
    # The token of the result is only in the answer to the call of open_ui.
    assert [json.loads(line)["result"] for line in stdout if tokens[1] in line] == [result]
    assert tokens[0] not in stderr and tokens[1] not in stderr
