import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithEui } from '../test/renderWithEui';
import { Catalog } from './Catalog';

function openCatalog(hash: string) {
  window.location.hash = hash;
  return renderWithEui(<Catalog />);
}

const bodyRows = () => screen.getAllByRole('row').filter((row) => within(row).queryAllByRole('columnheader').length === 0);

beforeEach(() => {
  window.localStorage.clear();
});

describe('Catalog page #buchungen', () => {
  it('shows the list "Buchungen" with 25 rows, the newest first, and no metric row', () => {
    openCatalog('#buchungen');
    expect(screen.getByRole('heading', { name: 'Buchungen', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('1–25 von 60 Buchungen')).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(25);
    expect(within(bodyRows()[0]).getByText('07.12.2026')).toBeInTheDocument();
    expect(document.querySelector('.euiStat')).toBeNull();
    expect(screen.getByRole('button', { name: 'Buchung anlegen' })).toBeInTheDocument();
  });

  it('shows the empty state of the first use and imports the demo data again', async () => {
    openCatalog('#buchungen');
    fireEvent.click(screen.getByRole('button', { name: 'Ohne Daten' }));
    expect(screen.getByRole('heading', { name: 'Noch keine Buchungen' })).toBeInTheDocument();
    const importButtons = screen.getAllByRole('button', { name: 'Kontoauszug importieren' });
    fireEvent.click(importButtons[importButtons.length - 1]);
    expect(screen.getByText('1–25 von 60 Buchungen')).toBeInTheDocument();
    expect(await screen.findByText('60 Buchungen importiert')).toBeInTheDocument();
  });

  it('shows the skeleton "Buchungen werden geladen"', () => {
    openCatalog('#buchungen');
    fireEvent.click(screen.getByRole('button', { name: 'Wird geladen' }));
    expect(screen.getByRole('progressbar', { name: 'Buchungen werden geladen' })).toBeInTheDocument();
  });
});

describe('Catalog page #regeln', () => {
  it('deletes a rule at once and restores it with "Rückgängig machen"', async () => {
    openCatalog('#regeln');
    expect(screen.getByText('1–12 von 12 Regeln')).toBeInTheDocument();
    const first = bodyRows()[0];
    expect(within(first).getByText('Apotheke')).toBeInTheDocument();
    fireEvent.click(within(first).getByRole('button', { name: 'Regel löschen' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByText('1–11 von 11 Regeln')).toBeInTheDocument();
    expect(screen.queryByText('Apotheke')).not.toBeInTheDocument();
    expect(await screen.findByText('Regel gelöscht')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig machen' }));
    await waitFor(() => expect(screen.getByText('1–12 von 12 Regeln')).toBeInTheDocument());
    expect(screen.getByText('Apotheke')).toBeInTheDocument();
  });

  it('gives the empty state of the first use the action "Regel anlegen"', async () => {
    openCatalog('#regeln');
    fireEvent.click(screen.getByRole('button', { name: 'Ohne Daten' }));
    expect(screen.getByRole('heading', { name: 'Noch keine Regeln' })).toBeInTheDocument();
    const create = screen.getAllByRole('button', { name: 'Regel anlegen' });
    expect(create).toHaveLength(2);
    expect(create.filter((button) => /fill/.test(button.className))).toHaveLength(1);
    fireEvent.click(create[create.length - 1]);
    expect(await screen.findByText('Regel angelegt')).toBeInTheDocument();
    expect(screen.getByText('1 von 1 Regel')).toBeInTheDocument();
  });

  it('shows the status as a badge with a text', () => {
    openCatalog('#regeln');
    expect(screen.getAllByText('Aktiv').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Pausiert').length).toBeGreaterThan(0);
  });
});
