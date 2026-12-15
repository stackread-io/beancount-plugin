// Client of the MCP tools for the browser page (ADR 0011, layer L4). No EUI component.
// One tool call is one POST /mcp with a JSON-RPC body and one JSON answer (Streamable HTTP of
// plugin/mcp/beancount_mcp/webui.py). The types come from types.gen.ts, which
// tools/gen_ui_types.py writes from the Pydantic models of the tools.
// Each call sends the XSRF value of the page as a header: the server refuses a POST without it.
// Only the data layer (src/data/) calls this file. A page has no fetch and no tool name:
// src/layers.test.ts checks it.
import type { ToolArguments, ToolResults } from './types.gen';

/**
 * Why a tool call failed:
 * - `noAnswer`: the server gave no answer. The Claude desktop app is closed, or it started the
 *   plugin again.
 * - `refused`: the server refused the request (403, or 421 for a different host). The session
 *   cookie or the XSRF value is missing or old.
 * - `tool`: the server gave an answer, and the answer is an error: the tool raised an error, or
 *   the answer is not a result of the tool. `message` has the text of the tool.
 */
export type ToolErrorKind = 'noAnswer' | 'refused' | 'tool';

export class ToolError extends Error {
  readonly kind: ToolErrorKind;

  constructor(kind: ToolErrorKind, message: string) {
    super(message);
    this.name = 'ToolError';
    this.kind = kind;
  }
}

/** The JSON-RPC answer of `tools/call`. */
interface ToolAnswer<T> {
  result?: { structuredContent?: T; isError?: boolean; content?: Array<{ text?: string }> };
  error?: { message?: string };
}

const ENDPOINT = '/mcp';
/**
 * The time after which a call without an answer counts as "no answer", in milliseconds. Without
 * it, a request that never ends stops the calls of `bookVersion` for the life of the page.
 */
export const TIMEOUT_MS = 20000;
const HEADERS = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };

/** The header with the XSRF value: `XSRF_HEADER` of webui.py. */
export const XSRF_HEADER = 'X-XSRF-Token';

/**
 * The XSRF value of this page, or "" without it. The server sets it as a cookie with the port in
 * its name (`xsrf_cookie_name` of webui.py). Only a script of this origin can read the cookie.
 */
export function xsrfValue(): string {
  const name = `beancount_ui_xsrf_${window.location.port}=`;
  const cookie = document.cookie.split('; ').find((part) => part.startsWith(name));
  return cookie ? cookie.slice(name.length) : '';
}

let nextId = 1;

/** Call one tool of the allowlist `HTTP_TOOLS` and give its typed result. Throws a `ToolError`. */
export async function callTool<N extends keyof ToolResults>(
  name: N,
  args: ToolArguments[N] = {} as ToolArguments[N],
): Promise<ToolResults[N]> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  let response: Response;
  let answer: ToolAnswer<ToolResults[N]>;
  const xsrf = xsrfValue();
  try {
    try {
      response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: xsrf ? { ...HEADERS, [XSRF_HEADER]: xsrf } : HEADERS,
        // The session cookie of the page goes with the request.
        credentials: 'same-origin',
        signal: abort.signal,
        body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method: 'tools/call', params: { name, arguments: args } }),
      });
    } catch {
      throw new ToolError('noAnswer', `No answer from the server for the tool ${name}.`);
    }
    if (response.status === 403 || response.status === 421) {
      throw new ToolError('refused', `The server refused the tool ${name}: HTTP ${response.status}.`);
    }
    try {
      answer = (await response.json()) as ToolAnswer<ToolResults[N]>;
    } catch {
      // The time limit also covers the body of the answer.
      if (abort.signal.aborted) throw new ToolError('noAnswer', `No answer from the server for the tool ${name}.`);
      throw new ToolError('tool', `The answer for the tool ${name} is not JSON: HTTP ${response.status}.`);
    }
  } finally {
    clearTimeout(timer);
  }
  const result = answer?.result;
  if (!response.ok || !result || result.isError || result.structuredContent === undefined) {
    const text = result?.content?.map((part) => part.text ?? '').join(' ') || answer?.error?.message;
    throw new ToolError('tool', text || `The tool ${name} gave no result: HTTP ${response.status}.`);
  }
  return result.structuredContent;
}
