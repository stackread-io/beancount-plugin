import { describe, expect, it } from 'vitest';
import { SPARKLINE_COLUMN_WIDTH_PX, TEXT_LINES, toEuiColumn, type SeverityColors } from './columns';
import type { ColumnType, ListColumn } from './types';

interface Row {
  id: string;
  value: unknown;
}

const COLORS: SeverityColors = {
  textSubdued: 'gray',
  textSuccess: 'green',
  textNeutral: 'blue',
  textWarning: 'yellow',
  textRisk: 'orange',
  textDanger: 'red',
};

function column(type: ColumnType, extra: Partial<ListColumn<Row>> = {}) {
  const sparkline =
    type === 'sparkline' ? { ariaLabel: () => 'Verlauf', ariaDescription: () => 'Höchster Monat 412 €.' } : {};
  // The test reads the width props and truncateText of the EUI column: an object with these keys.
  return toEuiColumn<Row>({ field: 'value', name: 'Wert', type, ...sparkline, ...extra }, undefined, COLORS) as unknown as {
    width?: string;
    minWidth?: string;
    maxWidth?: string;
    truncateText?: unknown;
  };
}

describe('toEuiColumn width and cut (PG-5, PG-6)', () => {
  it.each<ColumnType>(['text', 'tags'])('limits a %s column to 2 × its width and cuts it after 4 lines', (type) => {
    expect(column(type)).toMatchObject({ width: '12em', minWidth: '12em', maxWidth: '24em', truncateText: { lines: 4 } });
    expect(column(type, { widthEm: 14 })).toMatchObject({ width: '14em', minWidth: '14em', maxWidth: '28em' });
    expect(TEXT_LINES).toBe(4);
  });

  it('takes maxWidthEm instead of 2 × the width', () => {
    expect(column('text', { widthEm: 10, maxWidthEm: 15 })).toMatchObject({ width: '10em', minWidth: '10em', maxWidth: '15em' });
  });

  it.each<ColumnType>(['amount', 'wholeAmount', 'signedAmount', 'number', 'date', 'month', 'status', 'change'])(
    'does not cut a %s column and gives it no maximum width',
    (type) => {
      const euiColumn = column(type);
      expect(euiColumn.truncateText).toBe(false);
      expect(euiColumn.maxWidth).toBeUndefined();
      expect(euiColumn.width).toMatch(/^\d+em$/);
    },
  );

  it('gives the sparkline column a fixed width of 144 px', () => {
    expect(SPARKLINE_COLUMN_WIDTH_PX).toBe(144);
    expect(column('sparkline')).toMatchObject({ width: '144px', minWidth: '144px', maxWidth: '144px', truncateText: false });
  });
});
