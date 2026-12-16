// The token of an account type in a tree of accounts (PT-17): one mapping for the icon, the shape
// and the color of each type (spec #133, Q11 and Q18; ADR 0017).
// EUI page (read December 2026, CR-15, IM-1): components/display/icons/, sections "Tokens" and
//   "Custom tokens" (EuiToken takes each icon as `iconType`; `shape`, `size`, `color` and `fill`
//   can be set; an icon without a title is decoration).
// Rules: CR-4 and A-10 (the icon and the shape tell the type, not only the color), HS-7 (recorded
// exception: the colors of the chart palette next to a status badge), PG-12 and PG-14 (3:1 for the
// icon against its fill and for the token against the row, in each display mode: the test is
// accountToken.test.tsx), AP-15 (only named colors of the theme).
import { EuiToken, useEuiTheme, type EuiTokenProps } from '@elastic/eui';

/** The type of an account of the book. Equity has no token: the tree hides it (spec #133, Q2). */
export type AccountType = 'asset' | 'liability' | 'income' | 'expense';

interface AccountTokenStyle {
  iconType: string;
  color: NonNullable<EuiTokenProps['color']>;
  shape: 'square' | 'circle';
  /** The German name of the type: the accessible name and the title of the token (A-2). */
  label: string;
}

/** The token of each type. An account is a square, a category is a circle. */
export const ACCOUNT_TOKEN: Record<AccountType, AccountTokenStyle> = {
  asset: { iconType: 'money', color: 'euiColorVis0', shape: 'square', label: 'Vermögen' },
  liability: { iconType: 'payment', color: 'euiColorVis6', shape: 'square', label: 'Schulden' },
  income: { iconType: 'sortUp', color: 'euiColorVis2', shape: 'circle', label: 'Einnahmen' },
  expense: { iconType: 'sortDown', color: 'euiColorVis8', shape: 'circle', label: 'Ausgaben' },
};

/** The icon of an asset account that holds units, not euro, for example the shares of a fund. */
export const UNITS_ICON = 'chartLine';
/** The color of a closed account. The token keeps the icon and the shape of its type. */
export const CLOSED_COLOR = 'gray';

export interface AccountTokenProps {
  type: AccountType;
  /** An asset account in units: the icon `chartLine`. */
  inUnits?: boolean;
  /** A closed account: gray. The row also needs the badge "Geschlossen" (PG-11). */
  closed?: boolean;
}

/**
 * The fill of the token for a color mode. In the light mode, the light fill gives a dark icon on
 * a pale area: 3:1 against the fill and the row. In the dark mode, the light fill gives an icon
 * below 3:1 against the row, so the token has the full color of its type as its fill (PG-12).
 */
export function accountTokenFill(colorMode: 'LIGHT' | 'DARK'): 'light' | 'dark' {
  return colorMode === 'DARK' ? 'dark' : 'light';
}

/** The props of `EuiToken` for an account: the single place that maps a type to its look. */
export function accountTokenProps({ type, inUnits = false, closed = false }: AccountTokenProps) {
  const token = ACCOUNT_TOKEN[type];
  return {
    iconType: inUnits && type === 'asset' ? UNITS_ICON : token.iconType,
    color: closed ? CLOSED_COLOR : token.color,
    shape: token.shape,
    label: token.label,
  };
}

export function AccountToken(props: AccountTokenProps) {
  const { colorMode } = useEuiTheme();
  const { label, ...token } = accountTokenProps(props);
  // The type is the accessible name of the token and the tooltip of the browser (PT-17, A-2).
  return <EuiToken {...token} size="s" fill={accountTokenFill(colorMode)} title={label} aria-label={label} />;
}
