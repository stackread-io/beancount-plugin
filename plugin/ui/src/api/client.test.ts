import { afterEach, describe, expect, it, vi } from 'vitest';
import { callTool, TIMEOUT_MS, ToolError } from './client';

function answer(body: unknown, status = 200): Response {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
}

function stubFetch(result: Response | Error) {
  const fetchMock = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => {
    if (result instanceof Error) throw result;
    return result;
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function errorOf(call: Promise<unknown>): Promise<ToolError> {
  const error = await call.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ToolError);
  return error as ToolError;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('callTool (ADR 0011, layer L4)', () => {
  it('sends one POST /mcp with the tool and gives the typed structured content', async () => {
    const version = { has_book: true, version: 'v1', build: 'b1' };
    const fetchMock = stubFetch(answer({ jsonrpc: '2.0', id: 1, result: { structuredContent: version } }));
    await expect(callTool('book_version')).resolves.toEqual(version);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/mcp');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toMatchObject({
      jsonrpc: '2.0',
      method: 'tools/call',
      params: { name: 'book_version', arguments: {} },
    });
    expect(new Headers(init?.headers).get('Accept')).toBe('application/json, text/event-stream');
  });

  it('gives the kind "noAnswer" when the request gets no answer', async () => {
    stubFetch(new TypeError('Failed to fetch'));
    expect((await errorOf(callTool('list_rules'))).kind).toBe('noAnswer');
  });

  it(`gives the kind "noAnswer" when the request does not end within ${TIMEOUT_MS} ms`, async () => {
    vi.useFakeTimers();
    // A request that ends only when its signal aborts it.
    const fetchMock = vi.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const call = errorOf(callTool('book_version'));
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    expect((await call).kind).toBe('noAnswer');
  });

  it.each([403, 421])('gives the kind "refused" for the status %i', async (status) => {
    stubFetch(answer('Diese Adresse gilt nicht mehr.', status));
    expect((await errorOf(callTool('list_rules'))).kind).toBe('refused');
  });

  it('gives the kind "tool" and the text of the tool for an error of the tool', async () => {
    stubFetch(answer({ result: { isError: true, content: [{ type: 'text', text: 'No book at /tmp/x.' }] } }));
    const error = await errorOf(callTool('list_rules'));
    expect(error.kind).toBe('tool');
    expect(error.message).toBe('No book at /tmp/x.');
  });

  it('gives the kind "tool" for a JSON-RPC error, for example a tool that is not in the allowlist', async () => {
    stubFetch(answer({ error: { code: -32602, message: 'Unknown tool: add_rule' } }));
    const error = await errorOf(callTool('list_rules'));
    expect(error.kind).toBe('tool');
    expect(error.message).toBe('Unknown tool: add_rule');
  });

  it('gives the kind "tool" for an answer that is not a result: a server error, text, no structured content', async () => {
    stubFetch(answer('Internal Server Error', 500));
    expect((await errorOf(callTool('list_rules'))).kind).toBe('tool');
    stubFetch(answer('<html>', 200));
    expect((await errorOf(callTool('list_rules'))).kind).toBe('tool');
    stubFetch(answer({ result: { content: [{ type: 'text', text: 'text only' }] } }));
    expect((await errorOf(callTool('list_rules'))).kind).toBe('tool');
  });
});
