import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithEui } from '../test/renderWithEui';
import type { Period } from './model';
import { actualRanges } from './period';
import { PeriodControl } from './PeriodControl';

const RANGES = actualRanges('2026-12');

/** The control with its own state, as a page that keeps the period. */
function Controlled({
  start,
  first = '2026-01',
  onChange,
  late = false,
}: {
  start: Period;
  first?: string;
  onChange?: (period: Period) => void;
  /** True: the new period arrives after a pause, as the period of the hash after "hashchange". */
  late?: boolean;
}) {
  const [period, setPeriod] = useState(start);
  return (
    <PeriodControl
      period={period}
      ranges={RANGES}
      first={first}
      last="2026-12"
      onChange={(next) => {
        onChange?.(next);
        if (late) window.setTimeout(() => setPeriod(next), 20);
        else setPeriod(next);
      }}
    />
  );
}

const periodButton = () => screen.getByRole('button', { name: /^Zeitraum auswählen, / });
const dialog = () => screen.getByRole('dialog');

describe('PeriodControl (FL-8, V2)', () => {
  it('shows the period as the text of the button', () => {
    renderWithEui(<Controlled start={{ from: '2026-01', to: '2026-12' }} />);
    expect(periodButton()).toHaveTextContent('Jänner–Dezember 2026');
    expect(periodButton()).toHaveAccessibleName('Zeitraum auswählen, Jänner–Dezember 2026');
  });

  it('shows one month as "Dezember 2026" (F-10)', () => {
    renderWithEui(<Controlled start={{ from: '2026-12', to: '2026-12' }} />);
    expect(periodButton()).toHaveTextContent(/^Dezember 2026$/);
  });

  it('opens a popover with the title, the 5 ranges and the two month fields', async () => {
    const user = userEvent.setup();
    renderWithEui(<Controlled start={{ from: '2026-01', to: '2026-12' }} />);
    await user.click(periodButton());
    expect(dialog()).toHaveAccessibleName('Zeitraum auswählen');
    expect(within(dialog()).getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Dieser Monat',
      'Letzter Monat',
      'Dieses Jahr',
      'Letztes Jahr',
      'Letzte 12 Monate',
    ]);
    expect(within(dialog()).getByLabelText('Erster Monat')).toHaveValue('2026-01');
    expect(within(dialog()).getByLabelText('Letzter Monat')).toHaveValue('2026-12');
    expect(within(dialog()).getAllByRole('option', { name: 'Jänner 2026' })).toHaveLength(2);
  });

  it('marks the selected range with a check icon and aria-current (CR-4)', async () => {
    const user = userEvent.setup();
    renderWithEui(<Controlled start={{ from: '2026-01', to: '2026-12' }} />);
    await user.click(periodButton());
    const current = within(dialog())
      .getAllByRole('button')
      .filter((button) => button.getAttribute('aria-current') === 'true')
      .map((button) => button.textContent);
    // "Dieses Jahr" and "Letzte 12 Monate" are the same period in Dezember.
    expect(current).toEqual(['Dieses Jahr', 'Letzte 12 Monate']);
    // The check icon draws a path. The icon "empty" of the other ranges draws nothing. EUI loads an
    // icon after the first render, and it writes `data-icon-type` only on the first load.
    const drawsIcon = (name: string) =>
      within(dialog()).getByRole('button', { name }).querySelector('svg.euiIcon path') !== null;
    await waitFor(() => expect(drawsIcon('Dieses Jahr')).toBe(true), { timeout: 3000 });
    expect(drawsIcon('Letzter Monat')).toBe(false);
  });

  it('selects a range, closes the popover and puts the focus on the button (PG-12)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithEui(<Controlled start={{ from: '2026-01', to: '2026-12' }} onChange={onChange} />);
    await user.click(periodButton());
    await user.click(within(dialog()).getByRole('button', { name: 'Letzter Monat' }));
    expect(onChange).toHaveBeenCalledWith({ from: '2026-11', to: '2026-11' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(periodButton()).toHaveTextContent('November 2026');
    await waitFor(() => expect(periodButton()).toHaveFocus());
  });

  it('puts the focus on the button also when the new period arrives later (the hash of the app)', async () => {
    const user = userEvent.setup();
    renderWithEui(<Controlled start={{ from: '2026-01', to: '2026-12' }} late />);
    await user.click(periodButton());
    await user.click(within(dialog()).getByRole('button', { name: 'Letzter Monat' }));
    await waitFor(() => expect(periodButton()).toHaveTextContent('November 2026'));
    await waitFor(() => expect(periodButton()).toHaveFocus());
  });

  it('gives a period of one month when "Erster Monat" is after "Letzter Monat", and keeps the focus in the field', async () => {
    const user = userEvent.setup();
    renderWithEui(<Controlled start={{ from: '2026-01', to: '2026-03' }} />);
    await user.click(periodButton());
    const field = within(dialog()).getByLabelText('Erster Monat');
    await user.selectOptions(field, '2026-06');
    expect(periodButton()).toHaveTextContent(/^Juni 2026$/);
    expect(within(dialog()).getByLabelText('Letzter Monat')).toHaveValue('2026-06');
    await waitFor(() => expect(within(dialog()).getByLabelText('Erster Monat')).toHaveFocus());
  });

  it('gives a period of one month when "Letzter Monat" is before "Erster Monat"', async () => {
    const user = userEvent.setup();
    renderWithEui(<Controlled start={{ from: '2026-05', to: '2026-08' }} />);
    await user.click(periodButton());
    await user.selectOptions(within(dialog()).getByLabelText('Letzter Monat'), '2026-02');
    expect(periodButton()).toHaveTextContent(/^Februar 2026$/);
    await waitFor(() => expect(within(dialog()).getByLabelText('Letzter Monat')).toHaveFocus());
  });

  it('works with the keyboard: Enter opens, Space selects a range, Escape closes (PG-12)', async () => {
    const user = userEvent.setup();
    renderWithEui(<Controlled start={{ from: '2026-01', to: '2026-12' }} />);
    periodButton().focus();
    await user.keyboard('{Enter}');
    expect(dialog()).toBeInTheDocument();
    within(dialog()).getByRole('button', { name: 'Letztes Jahr' }).focus();
    await user.keyboard(' ');
    expect(periodButton()).toHaveTextContent('Jänner–Dezember 2025');
    await waitFor(() => expect(periodButton()).toHaveFocus());
    await user.keyboard('{Enter}');
    // The popover keeps the focus inside it (ownFocus).
    await waitFor(() => expect(dialog().contains(document.activeElement)).toBe(true));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(periodButton()).toHaveFocus());
  });

  it('keeps a period before the first month of the books in the fields (R22)', async () => {
    const user = userEvent.setup();
    renderWithEui(<Controlled start={{ from: '2025-01', to: '2025-12' }} first="2026-01" />);
    await user.click(periodButton());
    expect(within(dialog()).getByLabelText('Erster Monat: Monat')).toHaveValue('2025-01');
  });

  it('splits a field into "Monat" and "Jahr" for more than 12 months (EUI basic select)', async () => {
    const user = userEvent.setup();
    renderWithEui(<Controlled start={{ from: '2026-03', to: '2026-12' }} first="2025-01" />);
    await user.click(periodButton());
    const month = within(dialog()).getByLabelText('Erster Monat: Monat');
    const year = within(dialog()).getByLabelText('Erster Monat: Jahr');
    expect(month).toHaveValue('2026-03');
    expect(within(month).getAllByRole('option')).toHaveLength(12);
    expect(within(month).getAllByRole('option')[0]).toHaveTextContent('Jänner');
    expect(within(year).getAllByRole('option').map((option) => option.textContent)).toEqual(['2025', '2026']);
    await user.selectOptions(year, '2025');
    expect(periodButton()).toHaveTextContent('März 2025–Dezember 2026');
    await waitFor(() => expect(within(dialog()).getByLabelText('Erster Monat: Jahr')).toHaveFocus());
  });
});
