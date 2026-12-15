// The end of the flow of spec #134 (ticket #192): approve a draft, undo the approval, delete a
// draft, and the page "Aktiver Plan".
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { App } from '../app/App';
import { UNDO_LABEL } from '../app/AppToast';
import { DEMO_PROPOSAL_ID, demoDrafts, demoProposal } from '../demo/plan';
import type { ActivePlan, DataSource, PlanDraft } from '../data/DataSource';
import { stubChartSize } from '../test/chartSize';
import { FakeSource, planDraft } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { stubTextMeasure } from '../test/textMeasure';

stubChartSize();
stubTextMeasure();

function renderApp(hash: string, source: DataSource) {
  window.location.hash = hash;
  return renderWithEui(<App source={source} onNewBuild={() => undefined} />);
}

/** A draft with the proposal of the demo household. */
function proposalDraft(): PlanDraft {
  const proposal = demoDrafts().find((draft) => draft.id === DEMO_PROPOSAL_ID)!.proposal!;
  return planDraft({ id: 'e1', name: 'Schuldenfrei in 24 Monaten', state: 'vorschlag', proposal });
}

function sourceWith(drafts: PlanDraft[]): FakeSource {
  const source = new FakeSource();
  source.draftsAnswer = { drafts };
  return source;
}

/** The hash changes with a click; jsdom sends no hashchange event at once. */
async function followHash() {
  await act(async () => {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

const title = (name: string | RegExp) => screen.findByRole('heading', { name, level: 1 });
const toast = () => document.querySelector('.euiGlobalToastList') as HTMLElement;
const nav = () => screen.getByRole('navigation', { name: 'Navigation' });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('"Plan freigeben" (FL-6, FL-1, ST-6)', () => {
  it('is the one primary action of a draft with a proposal, and a draft without a proposal has none (BU-4)', async () => {
    renderApp('#plan/entwurf/e1', sourceWith([proposalDraft(), planDraft({ id: 'e2', name: 'Urlaub' })]));
    await title(/^Schuldenfrei in 24 Monaten/);
    const header = document.querySelector('.euiPageHeader') as HTMLElement;
    expect(within(header).getByRole('button', { name: 'Plan freigeben' })).toHaveClass('euiButton');
    expect(header.querySelectorAll('.euiButton-fill, [class*="-fill"]').length).toBeGreaterThan(0);
    expect(within(header).getByRole('button', { name: 'Entwurf löschen' })).toBeInTheDocument();

    window.location.hash = '#plan/entwurf/e2';
    await followHash();
    await title(/^Urlaub/);
    const other = document.querySelector('.euiPageHeader') as HTMLElement;
    expect(within(other).queryByRole('button', { name: 'Plan freigeben' })).toBeNull();
    expect(within(other).getByRole('button', { name: 'Entwurf löschen' })).toBeInTheDocument();
  });

  it('writes the plan, opens "Aktiver Plan" without the draft in the menu, and shows the toast with "Rückgängig machen"', async () => {
    const source = sourceWith([proposalDraft()]);
    renderApp('#plan/entwurf/e1', source);
    fireEvent.click(await screen.findByRole('button', { name: 'Plan freigeben' }));
    await waitFor(() => expect(window.location.hash).toBe('#plan/aktiv'));
    await followHash();
    expect(source.writes).toEqual(['approve e1']);
    expect(await title('Aktiver Plan')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Schuldenfrei in 24 Monaten', level: 2 })).toBeInTheDocument();
    await waitFor(() => expect(within(nav()).queryByRole('link', { name: 'Schuldenfrei in 24 Monaten' })).toBeNull());
    expect(within(toast()).getByText('Plan freigegeben')).toBeInTheDocument();
    expect(within(toast()).getByRole('button', { name: UNDO_LABEL })).toBeInTheDocument();
  });

  it('reverts the commit of the approval from the toast: the book has no plan again', async () => {
    const source = sourceWith([proposalDraft()]);
    renderApp('#plan/entwurf/e1', source);
    fireEvent.click(await screen.findByRole('button', { name: 'Plan freigeben' }));
    await waitFor(() => expect(window.location.hash).toBe('#plan/aktiv'));
    await followHash();
    fireEvent.click(await within(toast()).findByRole('button', { name: UNDO_LABEL }));
    await waitFor(() => expect(source.writes).toEqual(['approve e1', 'revert c1']));
    expect(await screen.findByRole('heading', { name: 'Kein Plan aktiv' })).toBeInTheDocument();
    expect(within(toast()).getByText('Freigabe rückgängig gemacht')).toBeInTheDocument();
  });

  it('keeps the draft and shows an error banner when the book refuses the approval (E-16)', async () => {
    const source = sourceWith([proposalDraft()]);
    source.writeError = 'tool';
    renderApp('#plan/entwurf/e1', source);
    fireEvent.click(await screen.findByRole('button', { name: 'Plan freigeben' }));
    expect(await screen.findByText('Der Plan ist nicht freigegeben')).toBeInTheDocument();
    expect(screen.getByText(/Der Entwurf bleibt, und dein Budget ändert sich nicht/)).toBeInTheDocument();
    expect(window.location.hash).toBe('#plan/entwurf/e1');
    expect(within(nav()).getByRole('link', { name: 'Schuldenfrei in 24 Monaten' })).toBeInTheDocument();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
});

describe('"Plan freigeben" while Claude works or without a server', () => {
  it('has no "Plan freigeben" while Claude changes the proposal (FL-6)', async () => {
    const working = { ...proposalDraft(), state: 'rechnet' as const };
    renderApp('#plan/entwurf/e1', sourceWith([working]));
    await title(/^Schuldenfrei in 24 Monaten/);
    const header = document.querySelector('.euiPageHeader') as HTMLElement;
    expect(within(header).queryByRole('button', { name: 'Plan freigeben' })).toBeNull();
  });

  it('shows no second error banner when the server does not answer', async () => {
    const source = sourceWith([proposalDraft()]);
    source.writeError = 'noAnswer';
    renderApp('#plan/entwurf/e1', source);
    fireEvent.click(await screen.findByRole('button', { name: 'Plan freigeben' }));
    await waitFor(() => expect(source.writes).toContain('approve e1'));
    expect(screen.queryByText('Der Plan ist nicht freigegeben')).toBeNull();
    expect(window.location.hash).toBe('#plan/entwurf/e1');
  });
});

describe('"Entwurf löschen" (FL-1 to FL-3, PG-12)', () => {
  it('asks in a dialog with the name in the body, keeps the focus in it and gives it back on "Abbrechen"', async () => {
    const source = sourceWith([proposalDraft()]);
    renderApp('#plan/entwurf/e1', source);
    const button = await screen.findByRole('button', { name: 'Entwurf löschen' });
    button.focus();
    fireEvent.click(button);
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: 'Diesen Entwurf löschen?' })).toBeInTheDocument();
    expect(
      within(dialog).getByText('Du löschst den Entwurf „Schuldenfrei in 24 Monaten“ und seinen Chat. Dein Budget ändert sich nicht.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(button));
    expect(source.writes).toEqual([]);
  });

  it('deletes the draft after the confirmation, opens "Neuer Plan" and shows the toast "Entwurf gelöscht"', async () => {
    const source = sourceWith([proposalDraft()]);
    const book = source.version;
    renderApp('#plan/entwurf/e1', source);
    fireEvent.click(await screen.findByRole('button', { name: 'Entwurf löschen' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Entwurf löschen' }));
    await waitFor(() => expect(window.location.hash).toBe('#plan/neu'));
    await followHash();
    expect(source.writes).toEqual(['delete e1']);
    // The delete changes the working state, not the book: no new commit.
    expect(source.version).toEqual(book);
    expect(await title('Neuer Plan')).toBeInTheDocument();
    expect(within(toast()).getByText('Entwurf gelöscht')).toBeInTheDocument();
    await waitFor(() => expect(within(nav()).queryByRole('link', { name: 'Schuldenfrei in 24 Monaten' })).toBeNull());
  });
});

/** An active plan from the proposal of the demo household. */
function activePlan(changes: Partial<ActivePlan> = {}): ActivePlan {
  const proposal = demoProposal('Ich will in 24 Monaten schuldenfrei sein.', '2028-12');
  return { ...proposal, name: 'Schuldenfrei in 24 Monaten', approved: '2026-12-13', currency: 'EUR', commit: 'abc1234', ...changes };
}

describe('"Aktiver Plan" (#plan/aktiv)', () => {
  it('shows only the empty state without a plan, without a page header (ST-1 to ST-3, PG-1)', async () => {
    renderApp('#plan/aktiv', new FakeSource());
    expect(await screen.findByRole('heading', { name: 'Kein Plan aktiv' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(screen.getByRole('link', { name: 'Plan erstellen' })).toHaveAttribute('href', '#plan/neu');
  });

  it('shows the page header with the period, the panel with the facts, the chart and the tabs', async () => {
    const source = new FakeSource();
    source.activeAnswer = { plan: activePlan(), message: '' };
    renderApp('#plan/aktiv', source);
    // The panel shows when the plan loaded. The loading state has the same title.
    expect(await screen.findByRole('heading', { name: 'Schuldenfrei in 24 Monaten', level: 2 }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Aktiver Plan', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/^Dieser Plan ist dein Budget von /)).toBeInTheDocument();
    const header = document.querySelector('.euiPageHeader') as HTMLElement;
    expect(within(header).getByRole('button', { name: 'Freigabe rückgängig machen' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Schuldenfrei in 24 Monaten', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Freigegeben am')).toBeInTheDocument();
    expect(screen.getByText('13.12.2026')).toBeInTheDocument();
    expect(screen.getByText('Ich will in 24 Monaten schuldenfrei sein.')).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'Zahlen des Plans' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Kategorien und Monate' })).toHaveAttribute('href', '#plan/aktiv?ansicht=monate');
  });

  it('shows no toast after a reload (ST-7)', async () => {
    const source = new FakeSource();
    source.activeAnswer = { plan: activePlan(), message: '' };
    renderApp('#plan/aktiv', source);
    await title('Aktiver Plan');
    expect(toast()?.textContent ?? '').toBe('');
  });

  it('reverts the approval with "Freigabe rückgängig machen" and shows the empty state and a toast', async () => {
    const source = new FakeSource();
    source.activeAnswer = { plan: activePlan(), message: '' };
    renderApp('#plan/aktiv', source);
    fireEvent.click(await screen.findByRole('button', { name: 'Freigabe rückgängig machen' }));
    expect(await screen.findByRole('heading', { name: 'Kein Plan aktiv' })).toBeInTheDocument();
    expect(source.writes).toEqual(['revert abc1234']);
    expect(within(toast()).getByText('Freigabe rückgängig gemacht')).toBeInTheDocument();
  });

  it('keeps the plan and shows an error banner when the revert fails (E-16)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const source = new FakeSource();
    source.activeAnswer = { plan: activePlan(), message: '' };
    source.writeError = 'tool';
    renderApp('#plan/aktiv', source);
    fireEvent.click(await screen.findByRole('button', { name: 'Freigabe rückgängig machen' }));
    expect(await screen.findByText('Die Freigabe ist nicht rückgängig gemacht')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Aktiver Plan', level: 1 })).toBeInTheDocument();
  });

  it('has no undo without the commit of the approval', async () => {
    const source = new FakeSource();
    source.activeAnswer = { plan: activePlan({ commit: null }), message: '' };
    renderApp('#plan/aktiv', source);
    await title('Aktiver Plan');
    expect(screen.queryByRole('button', { name: 'Freigabe rückgängig machen' })).toBeNull();
  });

  it('marks the link "Aktiver Plan" of the menu', async () => {
    renderApp('#plan/aktiv', new FakeSource());
    await screen.findByRole('heading', { name: 'Kein Plan aktiv' });
    expect([...nav().querySelectorAll('[aria-current="page"]')].map((link) => link.textContent)).toEqual(['Aktiver Plan']);
  });
});
