// `PeriodControl` (FL-8, PT-16, ADR 0014: V2): the control of a period of whole months. A button
// shows the period as text. It opens a popover with the ranges of the page and the fields "Erster
// Monat" and "Letzter Monat". A page puts it into its page header (PG-1) and gives it its ranges
// and its limits: "Budget > Übersicht" uses `actualRanges()` (period.ts).
// EUI pages (read December 2026, CR-15, IM-1 row "Period (FL-8)"):
// - components/containers/popover/: a popover holds a short task behind a button; `ownFocus`
//   (default) keeps the Tab focus inside; `aria-labelledby` takes the id of the `EuiPopoverTitle`;
//   `panelPaddingSize` also sets the padding of the title; work in a popover is saved at once.
// - components/display/list-group/: `EuiListGroupItem` with `label` and `onClick` renders a
//   button; `isActive` and `iconType` mark an item; `maxWidth={false}` uses the width of the parent.
// - components/forms/selection/basic-select/: `EuiSelect` with `options`, `value`, `onChange`,
//   `compressed`, `fullWidth`, `inputRef`. The page recommends 7 to 12 options, and `EuiSelect` has
//   no groups of options. So months of more than 12 options have two fields: the month and the year.
// - components/forms/layouts/row/: `EuiFormRow` gives its `label` to one control and sets the `id`
//   of that control. `labelType="legend"` makes a fieldset for a row of two controls; each of the
//   two controls then has an `aria-label` (EUI 124 puts the legend into a div, so the legend does
//   not name the fieldset). `display="rowCompressed"` is deprecated.
// - components/navigation/buttons/button/: `EuiButtonEmpty` is the button of a low-prominence
//   action; `iconType`, `iconSide`, `buttonRef`.
// Rules: FL-8 (one control, the period as text, the ranges, the two month fields that offer only
// the months that the page can show), CR-4 and A-10 (the selected range has a check icon and
// `aria-current`, not only a color), F-9 and F-10 (month names and the period through format.ts),
// CR-1 and CR-2 (German text; the name of the button is a verb and a noun), PG-12 (Tab, Enter,
// Space and Escape; after the selection of a range the focus is on the button; after a change of a
// month field the focus stays in that field).
import { useEffect, useRef, useState } from 'react';
import {
  EuiButtonEmpty,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFormRow,
  EuiHorizontalRule,
  EuiListGroup,
  EuiListGroupItem,
  EuiPopover,
  EuiPopoverTitle,
  EuiSelect,
  useGeneratedHtmlId,
} from '@elastic/eui';
import { formatMonth, formatMonthName } from '../format';
import type { IsoMonth, Period } from './model';
import { periodText } from './overview';
import {
  clampMonth,
  fieldMonths,
  samePeriod,
  withFirstMonth,
  withLastMonth,
  type PeriodLimits,
  type PeriodRange,
} from './period';

/** The title of the popover, and the first part of the accessible name of the button (CR-2). */
export const PERIOD_TITLE = 'Zeitraum auswählen';
export const FIRST_MONTH_LABEL = 'Erster Monat';
export const LAST_MONTH_LABEL = 'Letzter Monat';
/** The names of the two fields of one month, when the months have more than 12 options. */
export const MONTH_PART_LABEL = 'Monat';
export const YEAR_PART_LABEL = 'Jahr';
/** "Erster Monat: Jahr". The legend of `EuiFormRow` does not name its fieldset, so each field has the full name. */
const partLabel = (label: string, part: string) => `${label}: ${part}`;

/** The closing transition of EuiPopover in EUI 124 (250 ms), and a margin. */
const POPOVER_CLOSE_MS = 300;

/** The basic select has 12 options at maximum (EUI page of the basic select). */
const MAX_OPTIONS = 12;

export interface PeriodControlProps extends PeriodLimits {
  /** The selected period. */
  period: Period;
  /** The ranges of the popover, in their order. */
  ranges: PeriodRange[];
  /** Called with the new period after the selection of a range or a change of a month field. */
  onChange: (period: Period) => void;
}

type End = 'from' | 'to';
/** A control that can get the focus after a change: the button, or a field of one end. */
type FocusTarget = 'button' | `${End}` | `${End}-month` | `${End}-year`;

interface MonthFieldProps {
  end: End;
  label: string;
  value: IsoMonth;
  months: IsoMonth[];
  onChange: (month: IsoMonth, target: FocusTarget) => void;
  fieldRef: (target: FocusTarget) => (node: HTMLSelectElement | null) => void;
}

/**
 * One month field. With 12 months or fewer: one select with "Jänner 2026". With more months: a
 * select for the month and a select for the year. The month select offers the months of the
 * selected year.
 */
function MonthField({ end, label, value, months, onChange, fieldRef }: MonthFieldProps) {
  if (months.length <= MAX_OPTIONS) {
    return (
      <EuiFormRow label={label} fullWidth>
        <EuiSelect
          compressed
          fullWidth
          inputRef={fieldRef(end)}
          options={months.map((month) => ({ value: month, text: formatMonth(month) }))}
          value={value}
          onChange={(event) => onChange(event.target.value, end)}
        />
      </EuiFormRow>
    );
  }
  const year = value.slice(0, 4);
  const years = [...new Set(months.map((month) => month.slice(0, 4)))];
  const monthsOfYear = months.filter((month) => month.startsWith(year));
  return (
    <EuiFormRow label={label} labelType="legend" fullWidth>
      <EuiFlexGroup gutterSize="s" responsive={false}>
        <EuiFlexItem grow={3}>
          <EuiSelect
            compressed
            fullWidth
            aria-label={partLabel(label, MONTH_PART_LABEL)}
            inputRef={fieldRef(`${end}-month`)}
            options={monthsOfYear.map((month) => ({ value: month, text: formatMonthName(month) }))}
            value={value}
            onChange={(event) => onChange(event.target.value, `${end}-month`)}
          />
        </EuiFlexItem>
        <EuiFlexItem grow={2}>
          <EuiSelect
            compressed
            fullWidth
            aria-label={partLabel(label, YEAR_PART_LABEL)}
            inputRef={fieldRef(`${end}-year`)}
            options={years.map((item) => ({ value: item, text: item }))}
            value={year}
            // The same month of the new year, or the nearest month that the field offers.
            onChange={(event) => onChange(clampMonth(`${event.target.value}${value.slice(4)}`, months), `${end}-year`)}
          />
        </EuiFlexItem>
      </EuiFlexGroup>
    </EuiFormRow>
  );
}

/** The control of a period of whole months (FL-8). Put it into `rightSideItems` of the page header. */
export function PeriodControl({ period, ranges, first, last, onChange }: PeriodControlProps) {
  const [isOpen, setIsOpen] = useState(false);
  const titleId = useGeneratedHtmlId({ prefix: 'periodControlTitle' });
  const button = useRef<HTMLButtonElement | null>(null);
  // EuiFormRow replaces the `id` of its control, so each field has a ref (PG-12).
  const fields = useRef<Partial<Record<FocusTarget, HTMLSelectElement | null>>>({});
  const fieldRef = (target: FocusTarget) => (node: HTMLSelectElement | null) => {
    fields.current[target] = node;
  };
  /** The control that gets the focus after the next render. */
  const pendingFocus = useRef<FocusTarget | null>(null);
  const focusTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(focusTimer.current), []);

  // PG-12: a change renders the page again. Then the focus goes to the button (after a range) or
  // stays in the changed field. A change can replace the one field of a month by its two fields
  // (and back): then the focus goes to the first field of that month.
  useEffect(() => {
    const target = pendingFocus.current;
    if (target === null) return;
    pendingFocus.current = null;
    if (target === 'button') {
      // EuiPopover keeps its focus trap during its closing transition of 250 ms: the trap takes
      // back a focus that moves earlier. After the transition, the panel is gone.
      // The new period renders the control again before the timer ends: keep the timer.
      window.clearTimeout(focusTimer.current);
      focusTimer.current = window.setTimeout(() => button.current?.focus(), POPOVER_CLOSE_MS);
      return;
    }
    const end = target.slice(0, target.indexOf('-') < 0 ? undefined : target.indexOf('-')) as End;
    (fields.current[target] ?? fields.current[end] ?? fields.current[`${end}-month`])?.focus();
  }, [period, isOpen]);

  const months = fieldMonths(period, { first, last });
  const text = periodText(period);

  return (
    <EuiPopover
      isOpen={isOpen}
      closePopover={() => setIsOpen(false)}
      anchorPosition="downRight"
      panelPaddingSize="s"
      aria-labelledby={titleId}
      button={
        <EuiButtonEmpty
          buttonRef={button}
          iconType="calendar"
          iconSide="left"
          onClick={() => setIsOpen((open) => !open)}
          aria-label={`${PERIOD_TITLE}, ${text}`}
          data-test-subj="periodControlButton"
        >
          {text}
        </EuiButtonEmpty>
      }
    >
      <EuiPopoverTitle id={titleId}>{PERIOD_TITLE}</EuiPopoverTitle>
      <div style={{ width: '18em' }} /* ui-standard-ignore: IM-2 c: the ranges and the two month fields of the period need 18em */>
        <EuiListGroup maxWidth={false}>
          {ranges.map((range) => {
            const isSelected = samePeriod(range.period, period);
            return (
              <EuiListGroupItem
                key={range.id}
                label={range.label}
                isActive={isSelected}
                // CR-4: a check icon marks the selected range, not only the color. "empty" keeps
                // the labels of the other ranges in one line with it.
                iconType={isSelected ? 'check' : 'empty'}
                aria-current={isSelected ? 'true' : undefined}
                onClick={() => {
                  pendingFocus.current = 'button';
                  setIsOpen(false);
                  onChange(range.period);
                }}
              />
            );
          })}
        </EuiListGroup>
        <EuiHorizontalRule margin="s" />
        <MonthField
          end="from"
          label={FIRST_MONTH_LABEL}
          value={period.from}
          months={months}
          fieldRef={fieldRef}
          onChange={(month, target) => {
            pendingFocus.current = target;
            onChange(withFirstMonth(period, month));
          }}
        />
        <MonthField
          end="to"
          label={LAST_MONTH_LABEL}
          value={period.to}
          months={months}
          fieldRef={fieldRef}
          onChange={(month, target) => {
            pendingFocus.current = target;
            onChange(withLastMonth(period, month));
          }}
        />
      </div>
    </EuiPopover>
  );
}
