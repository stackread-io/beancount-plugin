import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import { renderWithEui } from '../test/renderWithEui';
import { expectCommandText } from '../test/commandText';
import { ERROR_STATES, NO_BOOK, PageState, commandTextString } from './PageState';

afterEach(cleanup);

describe('PageState', () => {
  it('shows the empty state without a book with /beancount:onboarding in code format (ST-2, L-22)', () => {
    renderWithEui(<PageState state={{ status: 'noBook' }} />);
    expect(screen.getByRole('heading', { name: NO_BOOK.title, level: 2 })).toBeInTheDocument();
    expect(commandTextString(NO_BOOK.body)).toBe('Lege ein Buch im Chat mit /beancount:onboarding an.');
    expectCommandText(NO_BOOK.body);
    expect(screen.getByText('/beancount:onboarding').tagName).toBe('CODE');
  });

  it.each(['noAnswer', 'refused', 'tool'] as const)(
    'shows the command of the error state "%s" in code format (E-15, L-22)',
    (kind) => {
      renderWithEui(<PageState state={{ status: 'error', kind }} />);
      const text = ERROR_STATES[kind];
      expect(screen.getByRole('heading', { name: text.title, level: 2 })).toBeInTheDocument();
      expectCommandText(text.body);
    },
  );
});
