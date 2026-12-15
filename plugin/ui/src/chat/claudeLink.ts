// The link that opens the Claude desktop app with a prepared message (PT-14, REF-M3 of
// dev/design/references.md). No EUI component.
// The page has no model: Claude runs a task of the page only after the end user sends this
// message in the chat of the Claude desktop app (ADR 0013).

/** The app cuts the text of a link at about this number of characters (REF-M3). */
export const CLAUDE_LINK_LIMIT = 14000;

/** The link that opens a new chat of the Claude desktop app with `prompt` in its field. */
export function claudeChatLink(prompt: string): string {
  return `claude://claude.ai/new?q=${encodeURIComponent(prompt)}`;
}

/**
 * Open the Claude desktop app with `prompt`. The link has no page: the browser hands it to the
 * app, and this page stays.
 */
export function openClaudeChat(prompt: string): void {
  window.location.assign(claudeChatLink(prompt));
}
