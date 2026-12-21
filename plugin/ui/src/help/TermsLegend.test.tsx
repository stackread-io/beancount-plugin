import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithEui } from '../test/renderWithEui';
import { TermsLegend, TERMS_LINK_TEXT, TERMS_TITLE } from './TermsLegend';
import { TERMS } from './terms';

describe('TermsLegend', () => {
  it('has one link text and one popover title for each page (V-11, Q12b)', () => {
    expect(TERMS_LINK_TEXT).toBe('Begriffe anzeigen');
    expect(TERMS_TITLE).toBe('Begriffe');
  });

  it('opens a popover with the title "Begriffe" and one definition for each term (H-25, H-26)', async () => {
    const user = userEvent.setup();
    renderWithEui(<TermsLegend items={[TERMS.savingsRate, TERMS.fixedCosts]} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Begriffe anzeigen' }));
    const popover = await screen.findByRole('dialog');
    expect(within(popover).getByText('Begriffe')).toBeInTheDocument();
    expect(within(popover).getAllByRole('term').map((term) => term.textContent)).toEqual(['Sparquote', 'Fixkosten']);
    expect(within(popover).getAllByRole('definition').map((definition) => definition.textContent)).toEqual([
      'Der Anteil des Überschusses an den Einnahmen.',
      'Der Anteil der Gruppe Fixkosten an den Ausgaben.',
    ]);
  });

  it('opens with the keyboard and closes with Escape; the focus goes back to the link (PG-12)', async () => {
    const user = userEvent.setup();
    renderWithEui(<TermsLegend items={[TERMS.savingsRate]} />);
    await user.tab();
    const link = screen.getByRole('button', { name: 'Begriffe anzeigen' });
    expect(link).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(link).toHaveFocus());
  });
});
