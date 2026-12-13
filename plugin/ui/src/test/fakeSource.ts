// A fake DataSource for the unit tests: each answer is a field that a test can change.
import { ToolError, type ToolErrorKind } from '../api/client';
import type { BookVersion, DataSource, RuleList } from '../data/DataSource';

export function ruleList(patterns: string[], skipped: RuleList['skipped'] = []): RuleList {
  return {
    rules_file: { exists: true, included: true },
    rules: patterns.map((pattern, index) => ({
      kind: 'payee',
      pattern,
      account: 'Expenses:Lebensmittel',
      date: '2026-01-01',
      where: `rules.beancount:${index + 1}`,
    })),
    problems: skipped.map((rule) => `Rule at ${rule.where} skipped.`),
    skipped,
  };
}

export class FakeSource implements DataSource {
  /** The answer of `bookVersion`, or the kind of its error. */
  version: BookVersion | ToolErrorKind = { has_book: true, version: 'v1', build: 'b1' };
  /** The answer of `rules`, or the kind of its error. */
  rulesAnswer: RuleList | ToolErrorKind = ruleList(['BILLA', 'HOFER']);
  calls = { bookVersion: 0, rules: 0 };

  private static answer<T extends object>(value: T | ToolErrorKind): Promise<T> {
    return typeof value === 'string'
      ? Promise.reject(new ToolError(value, `The fake source gives the error ${value}.`))
      : Promise.resolve(value);
  }

  bookVersion(): Promise<BookVersion> {
    this.calls.bookVersion++;
    return FakeSource.answer(this.version);
  }

  rules(): Promise<RuleList> {
    this.calls.rules++;
    return FakeSource.answer(this.rulesAnswer);
  }

  /** Set the version of the book: a change of the book. */
  setVersion(version: string, build = 'b1'): void {
    this.version = { has_book: true, version, build };
  }
}

/** Make the tab visible or hidden, and tell the page. */
export function setTabVisible(visible: boolean): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (visible ? 'visible' : 'hidden') });
  document.dispatchEvent(new Event('visibilitychange'));
}
