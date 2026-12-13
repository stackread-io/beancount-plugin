// Contrast of the tokens of the account types, computed from the styles that EuiToken renders
// (PG-12, PG-14, HS-7: the recorded exception of ADR 0011). A token is a mark that carries a
// meaning: its icon needs 3:1 against the fill of the token, and the token needs 3:1 against the
// row. Both in each of the four display modes, in the way of src/list/statusContrast.test.tsx.
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { EuiProvider, useEuiTheme, type EuiThemeComputed } from '@elastic/eui';
import { contrastRatio } from '../test/contrast';
import { iconTypes } from '../test/iconTypes';
import { ACCOUNT_TOKEN, AccountToken, UNITS_ICON, accountTokenFill, accountTokenProps, type AccountTokenProps, type AccountType } from './accountToken';

const TYPES: AccountType[] = ['asset', 'liability', 'income', 'expense'];
// The 5 tokens of spec #133 (Q11), and each of them for a closed account.
const OPEN_TOKENS: Array<AccountTokenProps & { name: string }> = [
  { name: 'Vermögen', type: 'asset' },
  { name: 'Vermögen in Einheiten', type: 'asset', inUnits: true },
  { name: 'Schulden', type: 'liability' },
  { name: 'Einnahmen', type: 'income' },
  { name: 'Ausgaben', type: 'expense' },
];
const TOKENS = [...OPEN_TOKENS, ...OPEN_TOKENS.map((token) => ({ ...token, name: `${token.name}, geschlossen`, closed: true }))];
const MODES = [
  { name: 'light', colorMode: 'light', highContrast: false },
  { name: 'dark', colorMode: 'dark', highContrast: false },
  { name: 'light high contrast', colorMode: 'light', highContrast: true },
  { name: 'dark high contrast', colorMode: 'dark', highContrast: true },
] as const;

function renderInMode(mode: (typeof MODES)[number]) {
  let theme: EuiThemeComputed | undefined;
  function Probe() {
    theme = useEuiTheme().euiTheme;
    return (
      <>
        {TOKENS.map((token) => (
          <AccountToken key={token.name} type={token.type} inUnits={token.inUnits} closed={token.closed} />
        ))}
      </>
    );
  }
  const result = render(
    <EuiProvider colorMode={mode.colorMode} highContrastMode={mode.highContrast}>
      <Probe />
    </EuiProvider>,
  );
  return { ...result, theme: theme! };
}

describe.each(MODES)('tokens of the account types in the $name mode (PG-12, PG-14)', (mode) => {
  it('gives each icon 3:1 against its fill, and each token 3:1 against the row, also when selected or hovered', () => {
    const { container, theme } = renderInMode(mode);
    const plain = theme.colors.backgroundBasePlain;
    const rows = {
      plain,
      hover: theme.components.tableRowBackgroundHover,
      clickable: theme.components.tableRowInteractiveBackgroundHover,
      focus: theme.components.tableRowInteractiveBackgroundFocus,
      selected: theme.components.tableRowBackgroundSelected,
      'selected and hovered': theme.components.tableRowBackgroundSelectedHover,
    };
    const tokens = container.querySelectorAll('.euiToken');
    expect(tokens).toHaveLength(TOKENS.length);
    tokens.forEach((token, index) => {
      const { name } = TOKENS[index];
      const style = getComputedStyle(token);
      const icon = style.color;
      const fill = style.backgroundColor;
      expect(fill, `${name}: the token has a fill`).toMatch(/^rgb\(/);
      expect(contrastRatio(icon, fill), `${name}: icon on fill`).toBeGreaterThanOrEqual(3);
      for (const [row, background] of Object.entries(rows)) {
        // The light fill is a pale area, so the icon is the mark on the row. The dark fill is the
        // mark itself: a filled shape on the row. One of the two must reach 3:1.
        const mark = Math.max(contrastRatio(icon, background, plain), contrastRatio(fill, background, plain));
        expect(mark, `${name}: token on ${row} row`).toBeGreaterThanOrEqual(3);
      }
    });
  });

  it('uses the light fill in the light mode and the dark fill in the dark mode', () => {
    const { container } = renderInMode(mode);
    const fill = mode.colorMode === 'dark' ? 'dark' : 'light';
    expect(accountTokenFill(mode.colorMode === 'dark' ? 'DARK' : 'LIGHT')).toBe(fill);
    container.querySelectorAll('.euiToken').forEach((token) => expect(token.className).toContain(`-${fill}-`));
  });
});

describe('one mapping for the tokens of the account types (spec #133, Q11 and Q18)', () => {
  it('has the icon, the shape and the color of the spec for each type', () => {
    expect(ACCOUNT_TOKEN).toEqual({
      asset: { iconType: 'money', color: 'euiColorVis0', shape: 'square', label: 'Vermögen' },
      liability: { iconType: 'payment', color: 'euiColorVis6', shape: 'square', label: 'Schulden' },
      income: { iconType: 'sortUp', color: 'euiColorVis2', shape: 'circle', label: 'Einnahmen' },
      expense: { iconType: 'sortDown', color: 'euiColorVis8', shape: 'circle', label: 'Ausgaben' },
    });
    expect(UNITS_ICON).toBe('chartLine');
  });

  it('names only icons of EUI, and a color of the theme, not a color value (AP-15)', () => {
    for (const type of TYPES) {
      expect(iconTypes).toContain(ACCOUNT_TOKEN[type].iconType);
      expect(ACCOUNT_TOKEN[type].color).toMatch(/^euiColorVis\d$/);
    }
    expect(iconTypes).toContain(UNITS_ICON);
  });

  it('gives each type a different icon (CR-4, A-10)', () => {
    const icons = [...TYPES.map((type) => ACCOUNT_TOKEN[type].iconType), UNITS_ICON];
    expect(new Set(icons).size).toBe(icons.length);
  });

  it('gives an asset account in units the icon `chartLine`', () => {
    expect(accountTokenProps({ type: 'asset', inUnits: true }).iconType).toBe('chartLine');
    expect(accountTokenProps({ type: 'expense', inUnits: true }).iconType).toBe('sortDown');
  });

  it('makes a closed account gray and keeps the icon and the shape of its type', () => {
    for (const type of TYPES) {
      const open = accountTokenProps({ type });
      const closed = accountTokenProps({ type, closed: true });
      expect(closed.color).toBe('gray');
      expect(closed.iconType).toBe(open.iconType);
      expect(closed.shape).toBe(open.shape);
    }
  });

  it('renders a token of size s with the type as its accessible name and its title', () => {
    const { container } = render(
      <EuiProvider colorMode="light">
        <AccountToken type="liability" />
      </EuiProvider>,
    );
    const token = container.querySelector('.euiToken')!;
    expect(token.className).toMatch(/-square-/);
    expect(token.className).toMatch(/-s-/);
    expect(container.querySelector('[aria-label="Schulden"]')).not.toBeNull();
    expect(container.querySelector('svg title')).toHaveTextContent('Schulden');
  });
});
