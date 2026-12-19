import { describe, expect, it } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiProvider } from '@elastic/eui';
import { Catalog } from './Catalog';

function renderCatalog(hash: string) {
  window.location.hash = hash;
  return render(
    <EuiProvider colorMode="light">
      <Catalog />
    </EuiProvider>,
  );
}

const comments = () => [...screen.getByRole('log').querySelectorAll('.euiComment')];

describe('Catalog page #chat (PT-14)', () => {
  it('shows the chat with 6 messages and a question, and the link in the menu', () => {
    renderCatalog('#chat');
    expect(screen.getByRole('link', { name: 'Chat' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: 'Chat', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Chat mit Claude', level: 2 })).toBeInTheDocument();
    expect(comments()).toHaveLength(6);
    expect(screen.getByRole('button', { name: 'Claude fragt' })).toHaveAttribute('aria-pressed', 'true');
  });

  it.each([
    ['wartet', 'Wartet auf Claude', 8],
    ['antwortet', 'Claude antwortet', 8],
    ['frage', 'Claude fragt', 6],
    ['vorschlag', 'Vorschlag liegt vor', 8],
  ])('shows the state of #chat/%s: "%s"', (path, label, count) => {
    renderCatalog(`#chat/${path}`);
    expect(screen.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByText(label).some((item) => item.closest('.euiBadge'))).toBe(true);
    expect(comments()).toHaveLength(count);
  });

  it('keeps the selected state in the hash (PG-3)', async () => {
    renderCatalog('#chat');
    // Async: EUI updates the side menu of the catalog in a MutationObserver after the change.
    await act(async () => {
      screen.getByRole('button', { name: 'Claude antwortet' }).click();
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(window.location.hash).toBe('#chat/antwortet');
    expect(screen.getByText('antwortet…')).toBeInTheDocument();
  });

  it('selects a state with the keyboard and keeps it in the hash (PG-3)', async () => {
    renderCatalog('#chat');
    within(screen.getByRole('group', { name: 'Zustand der Aufgabe' })).getByRole('button', { name: 'Vorschlag liegt vor' }).focus();
    await userEvent.keyboard('{Enter}');
    act(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(window.location.hash).toBe('#chat/vorschlag');
    expect(screen.getByRole('button', { name: 'Vorschlag liegt vor' })).toHaveAttribute('aria-pressed', 'true');
  });
});
