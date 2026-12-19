import { expect } from 'vitest';
import { commandTextString, type CommandText } from '../app/PageState';

/**
 * Checks that the page shows the text with its slash command in a `code` element inside the
 * sentence (L-22). The words of the sentence are the same as in `text`.
 */
export function expectCommandText(text: CommandText, container: ParentNode = document) {
  const full = commandTextString(text);
  const codes = Array.from(container.querySelectorAll('code')).filter((code) => code.textContent === text.command);
  const sentences = codes.map((code) => {
    // The smallest element around the code with the whole sentence.
    let node: HTMLElement | null = code;
    while (node && (node.textContent ?? '').length < full.length) node = node.parentElement;
    return node?.textContent;
  });
  expect(sentences).toContain(full);
}
