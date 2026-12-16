// ChangeIndicator: the change of a group in percent, with an arrow icon and a text (pattern PT-7).
// EUI pages (read December 2026, CR-15, IM-1): components/display/icons/, components/display/text/,
// getting-started/theming/utilities/typography/ (eui-textNumber and eui-textNoWrap for the
// percentage, IM-2).
// Rules: F-2 (minus sign), F-4 (sign of a change), F-7 (no-break space before "%"), L-3 ("Neu"),
// CR-4 and AP-2 (the change is text and an icon, never color alone), F-13 (formatChangeOrNew).
// The change indicator has no rule of its own yet (spec #41, Q10). It has no color: the icon and
// the text give the direction.
import { EuiFlexGroup, EuiFlexItem, EuiIcon, EuiText } from '@elastic/eui';
import type { EuiIconType } from '@elastic/eui/src/components/icon/icon';
import { formatChangeOrNew } from '../format';

/** The icon of each direction. EUI 124 has no "arrowUp"; "sortUp" and "sortDown" are arrows. */
export function changeIcon(percent: number | null): EuiIconType {
  if (percent === null) return 'sparkles';
  const rounded = Math.round(Math.abs(percent));
  if (rounded === 0) return 'minus';
  return percent > 0 ? 'sortUp' : 'sortDown';
}

export interface ChangeIndicatorProps {
  /** The change in percent against the last period, or `null` for a new group ("Neu"). */
  percent: number | null;
}

export function ChangeIndicator({ percent }: ChangeIndicatorProps) {
  return (
    <EuiFlexGroup gutterSize="xs" alignItems="center" justifyContent="flexEnd" responsive={false} wrap={false}>
      <EuiFlexItem grow={false}>
        <EuiIcon type={changeIcon(percent)} size="s" aria-hidden />
      </EuiFlexItem>
      <EuiFlexItem grow={false}>
        <EuiText size="s">
          <span className="eui-textNumber eui-textNoWrap">{formatChangeOrNew(percent)}</span>
        </EuiText>
      </EuiFlexItem>
    </EuiFlexGroup>
  );
}
