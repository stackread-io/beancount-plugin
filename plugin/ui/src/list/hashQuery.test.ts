import { afterEach, describe, expect, it, vi } from 'vitest';
import { joinHashQuery, keepHashQuery, readHashQuery, splitHashQuery, writeHashQuery } from './hashQuery';

afterEach(() => {
  window.history.replaceState(null, '', window.location.pathname);
});

describe('hashQuery (spec #81 Q7, PG-3)', () => {
  it('splits the hash into the path and the search text', () => {
    expect(splitHashQuery('#buchungen?q=betrag%3E100')).toEqual({ path: '#buchungen', query: 'betrag>100' });
    expect(splitHashQuery('#buchungen/b-60/verlauf?q=status%3Aoffen')).toEqual({ path: '#buchungen/b-60/verlauf', query: 'status:offen' });
    expect(splitHashQuery('#buchungen')).toEqual({ path: '#buchungen', query: '' });
    expect(splitHashQuery('#buchungen?x=1')).toEqual({ path: '#buchungen', query: '' });
    expect(splitHashQuery('')).toEqual({ path: '', query: '' });
  });

  it('reads a text with a space, an umlaut, a quote and a plus sign as the page wrote it', () => {
    const text = 'empfänger:"Bäckerei am Platz" betrag<-50 a+b';
    expect(splitHashQuery(joinHashQuery('#buchungen', text))).toEqual({ path: '#buchungen', query: text });
    expect(joinHashQuery('#buchungen', 'betrag<-50')).toBe('#buchungen?q=betrag%3C-50');
  });

  it('reads the search text of the current hash', () => {
    window.location.hash = '#buchungen?q=betrag%3E100';
    expect(readHashQuery()).toBe('betrag>100');
    window.location.hash = '#buchungen';
    expect(readHashQuery()).toBe('');
  });

  it('writes the search text with history.replaceState and keeps the path', () => {
    window.location.hash = '#buchungen/b-60';
    const replaceState = vi.spyOn(window.history, 'replaceState');
    const onHashChange = vi.fn();
    window.addEventListener('hashchange', onHashChange);
    const entries = window.history.length;
    writeHashQuery('status:offen');
    expect(window.location.hash).toBe('#buchungen/b-60?q=status%3Aoffen');
    writeHashQuery('status:neu');
    expect(window.location.hash).toBe('#buchungen/b-60?q=status%3Aneu');
    expect(replaceState).toHaveBeenCalledTimes(2);
    expect(window.history.length).toBe(entries);
    expect(onHashChange).not.toHaveBeenCalled();
    window.removeEventListener('hashchange', onHashChange);
    replaceState.mockRestore();
  });

  it('removes "?q=" for an empty search text', () => {
    window.location.hash = '#buchungen?q=status%3Aoffen';
    writeHashQuery('');
    expect(window.location.hash).toBe('#buchungen');
    writeHashQuery('a');
    writeHashQuery('   ');
    expect(window.location.hash).toBe('#buchungen');
  });

  it('writes the search text also without a page in the hash', () => {
    writeHashQuery('a');
    expect(window.location.hash).toBe('#?q=a');
    expect(window.location.search).toBe('');
    writeHashQuery('');
    expect(window.location.hash).toBe('');
  });

  it('keeps the search text for a new path', () => {
    window.location.hash = '#buchungen?q=status%3Aoffen';
    expect(keepHashQuery('#buchungen/b-60')).toBe('#buchungen/b-60?q=status%3Aoffen');
    window.location.hash = '#buchungen';
    expect(keepHashQuery('#buchungen/b-60')).toBe('#buchungen/b-60');
  });
});
