// PROTOTYPE of spec #451 (branch proto/2026-12-20-table-date-range). Do not copy into main.
// Three variants of the date control beside the search field of a table. `?variant=A|B|C` before
// the hash selects the variant; A is the default.
//   A: a filter button "Datum" with a popover: the ranges of FL-8 and two day fields.
//   B: EuiDatePickerRange inline in the toolbar, without ranges.
//   C: EuiSuperDatePicker with German texts and the ranges of FL-8.
// EUI pages (read 2026-12-20, CR-15, IM-1):
//   components/forms/date-and-time/date-picker-range/ (startDateControl, endDateControl; set
//     minDate and maxDate from the two dates)
//   components/forms/date-and-time/date-picker/ (selected and onChange with moment objects,
//     dateFormat, locale; date only is the default)
//   components/forms/date-and-time/super-date-picker/ (start and end as strings, onTimeChange,
//     showUpdateButton, commonlyUsedRanges, dateFormat, locale, width; no refresh UI without
//     onRefreshChange)
//   components/forms/search-and-filter/filter-group/ (EuiFilterButton with hasActiveFilters and
//     isSelected as the button of a popover)
//   components/containers/popover/, components/display/list-group/ (as PeriodControl.tsx)
// Rules: H-34 and FL-9 (the control changes only the date condition of the search text; a typed
// condition marks the control), F-8 and F-10 (dates and the range as text), FL-8 (the words of the
// ranges), CR-4 (check icon at the selected range), CR-1 and F-9 (German text, "Jänner").
import { useMemo, useState } from 'react';
import dateMath from '@elastic/datemath';
import {
  EuiBottomBar,
  EuiButtonEmpty,
  EuiContext,
  EuiDatePicker,
  EuiDatePickerRange,
  EuiFilterButton,
  EuiFilterGroup,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFormRow,
  EuiHorizontalRule,
  EuiLink,
  EuiListGroup,
  EuiListGroupItem,
  EuiPopover,
  EuiPopoverTitle,
  EuiSuperDatePicker,
  EuiText,
  useGeneratedHtmlId,
} from '@elastic/eui';
import moment, { type Moment } from 'moment';
// The ESM file of the locale: it registers "de-at" on the moment instance that Vite gives EUI.
// The file `moment/locale/de-at` registers it on a second instance, and the calendar stays English.
import 'moment/dist/locale/de-at';
import { euiI18nMapping } from '../i18n';
import {
  dayRanges,
  formatDayRange,
  readDateRange,
  sameRange,
  writeDateRange,
  type DayRange,
} from './dateRange';
import type { QueryField } from './querySyntax';

const LOCALE = 'de-at';
const DAY_FORMAT = 'DD.MM.YYYY';
const ISO = 'YYYY-MM-DD';

export const DATE_LABEL = 'Datum';
export const DATE_TITLE = 'Datum auswählen';
export const FIRST_DAY_LABEL = 'Erster Tag';
export const LAST_DAY_LABEL = 'Letzter Tag';
export const RESET_DATE_LABEL = 'Datum zurücksetzen';

export type ProtoVariant = 'A' | 'B' | 'C';

/** The variant of the address: `/?variant=B#konten/journal`. */
export function protoVariant(): ProtoVariant {
  const value = new URLSearchParams(window.location.search).get('variant')?.toUpperCase();
  return value === 'B' || value === 'C' ? value : 'A';
}

export interface DateRangeControlProps<T> {
  /** The search text of the table. */
  search: string;
  fields: Array<QueryField<T>>;
  /** The date field of the table, for example `datum`. */
  field: QueryField<T>;
  /** All rows of the table: the first and the last day of the fields. */
  items: T[];
  changeSearch: (text: string) => void;
}

interface Limits {
  first: string;
  last: string;
}

/** The first and the last day of the rows. Without a row: today. */
function useLimits<T>(items: T[], field: QueryField<T>): Limits {
  return useMemo(() => {
    const days = items.map((item) => String(field.valueOf(item) ?? '')).filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day));
    const today = moment().format(ISO);
    if (days.length === 0) return { first: today, last: today };
    return { first: days.reduce((a, b) => (a < b ? a : b)), last: days.reduce((a, b) => (a > b ? a : b)) };
  }, [items, field]);
}

const toMoment = (day: string | null): Moment | null => (day === null ? null : moment(day, ISO));
const toDay = (value: Moment | null): string | null => (value && value.isValid() ? value.format(ISO) : null);

/** The two day fields (EuiDatePickerRange). A first day after the last day moves the other end. */
function DayFields({ range, limits, onChange, compressed }: { range: DayRange; limits: Limits; onChange: (range: DayRange) => void; compressed?: boolean }) {
  const start = toMoment(range.from);
  const end = toMoment(range.to);
  return (
    <EuiDatePickerRange
      compressed={compressed}
      startDateControl={
        <EuiDatePicker
          selected={start}
          onChange={(value) => {
            const from = toDay(value);
            onChange({ from, to: from !== null && range.to !== null && from > range.to ? from : range.to });
          }}
          startDate={start}
          endDate={end}
          minDate={moment(limits.first, ISO)}
          maxDate={moment(limits.last, ISO)}
          dateFormat={DAY_FORMAT}
          locale={LOCALE}
          placeholder="01.01.2026"
          aria-label={FIRST_DAY_LABEL}
        />
      }
      endDateControl={
        <EuiDatePicker
          selected={end}
          onChange={(value) => {
            const to = toDay(value);
            onChange({ from: to !== null && range.from !== null && to < range.from ? to : range.from, to });
          }}
          startDate={start}
          endDate={end}
          minDate={moment(limits.first, ISO)}
          maxDate={moment(limits.last, ISO)}
          dateFormat={DAY_FORMAT}
          locale={LOCALE}
          placeholder="31.12.2026"
          aria-label={LAST_DAY_LABEL}
        />
      }
    />
  );
}

/** Variant A: a filter button with a popover, in the shape of the period control (FL-8). */
function VariantA<T>({ search, fields, field, items, changeSearch }: DateRangeControlProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const titleId = useGeneratedHtmlId({ prefix: 'dateRangeTitle' });
  const limits = useLimits(items, field);
  const range = readDateRange(search, fields, field);
  const text = formatDayRange(range);
  const change = (next: DayRange) => changeSearch(writeDateRange(search, fields, field, next));
  return (
    <EuiFilterGroup>
      <EuiPopover
        isOpen={isOpen}
        closePopover={() => setIsOpen(false)}
        panelPaddingSize="s"
        aria-labelledby={titleId}
        button={
          <EuiFilterButton
            iconType="calendar"
            iconSide="left"
            onClick={() => setIsOpen((open) => !open)}
            isSelected={isOpen}
            hasActiveFilters={text !== null}
            aria-label={text === null ? DATE_TITLE : `${DATE_TITLE}, ${text}`}
          >
            {text ?? DATE_LABEL}
          </EuiFilterButton>
        }
      >
        <EuiPopoverTitle id={titleId}>{DATE_TITLE}</EuiPopoverTitle>
        <div style={{ width: '22em' }} /* ui-standard-ignore: IM-2 c: the ranges and the two day fields need 22em */>
          <EuiListGroup maxWidth={false}>
            {dayRanges(limits.last).map((named) => {
              const isSelected = sameRange(named.range, range);
              return (
                <EuiListGroupItem
                  key={named.id}
                  label={named.label}
                  isActive={isSelected}
                  iconType={isSelected ? 'check' : 'empty'}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => {
                    setIsOpen(false);
                    change(named.range);
                  }}
                />
              );
            })}
          </EuiListGroup>
          <EuiHorizontalRule margin="s" />
          <EuiFormRow label="Erster und letzter Tag" fullWidth>
            <DayFields range={range} limits={limits} onChange={change} compressed />
          </EuiFormRow>
          <EuiHorizontalRule margin="s" />
          <EuiFlexGroup justifyContent="flexEnd" gutterSize="none" responsive={false}>
            <EuiFlexItem grow={false}>
              <EuiButtonEmpty
                size="s"
                isDisabled={text === null}
                onClick={() => {
                  setIsOpen(false);
                  change({ from: null, to: null });
                }}
              >
                {RESET_DATE_LABEL}
              </EuiButtonEmpty>
            </EuiFlexItem>
          </EuiFlexGroup>
        </div>
      </EuiPopover>
    </EuiFilterGroup>
  );
}

/** Variant B: the two day fields inline in the toolbar. No ranges. */
function VariantB<T>({ search, fields, field, items, changeSearch }: DateRangeControlProps<T>) {
  const limits = useLimits(items, field);
  const range = readDateRange(search, fields, field);
  return <DayFields range={range} limits={limits} onChange={(next) => changeSearch(writeDateRange(search, fields, field, next))} />;
}

// German texts of the super date picker for the prototype. EUI 124 has about 120 tokens for it;
// this list has the texts that show in the usual path. Each other text stays English.
const SUPER_TOKENS = {
  ...euiI18nMapping,
  'euiQuickSelectPopover.buttonLabel': 'Datum schnell auswählen',
  'euiQuickSelect.quickSelectTitle': 'Schnellauswahl',
  'euiQuickSelect.applyButton': 'Anwenden',
  'euiQuickSelect.tenseLabel': 'Zeitform',
  'euiQuickSelect.valueLabel': 'Wert',
  'euiQuickSelect.unitLabel': 'Einheit',
  'euiQuickSelect.previousLabel': 'Vorheriger Zeitraum',
  'euiQuickSelect.nextLabel': 'Nächster Zeitraum',
  'euiCommonlyUsedTimeRanges.legend': 'Häufig verwendet',
  'euiRecentlyUsed.legend': 'Zuletzt verwendet',
  'euiDatePopoverContent.startDateLabel': 'Erster Tag',
  'euiDatePopoverContent.endDateLabel': 'Letzter Tag',
  'euiDatePopoverContent.absoluteTabLabel': 'Fester Tag',
  'euiDatePopoverContent.relativeTabLabel': 'Relativ',
  'euiDatePopoverContent.nowTabLabel': 'Jetzt',
  'euiDatePopoverContent.nowTabContent': 'Mit „Jetzt“ ist der Tag bei jedem Öffnen der Seite der heutige Tag.',
  'euiDatePopoverContent.nowTabButtonStart': 'Ersten Tag auf jetzt setzen',
  'euiDatePopoverContent.nowTabButtonEnd': 'Letzten Tag auf jetzt setzen',
  'euiTimeOptions.last': 'Letzte',
  'euiTimeOptions.next': 'Nächste',
  'euiTimeOptions.days': 'Tage',
  'euiTimeOptions.weeks': 'Wochen',
  'euiTimeOptions.months': 'Monate',
  'euiTimeOptions.years': 'Jahre',
  'euiTimeOptions.daysAgo': 'Tage zuvor',
  'euiTimeOptions.weeksAgo': 'Wochen zuvor',
  'euiTimeOptions.monthsAgo': 'Monate zuvor',
  'euiTimeOptions.yearsAgo': 'Jahre zuvor',
  'euiFormControlLayoutDelimited.delimiterLabel': 'bis',
};

/** Variant C: EuiSuperDatePicker. Without a range in the search text it shows the days of all rows. */
function VariantC<T>({ search, fields, field, items, changeSearch }: DateRangeControlProps<T>) {
  const limits = useLimits(items, field);
  const range = readDateRange(search, fields, field);
  return (
    <EuiContext i18n={{ mapping: SUPER_TOKENS }}>
      <EuiSuperDatePicker
        start={moment(range.from ?? limits.first, ISO).startOf('day').toISOString()}
        end={moment(range.to ?? limits.last, ISO).endOf('day').toISOString()}
        onTimeChange={({ start, end }) => {
          const from = dateMath.parse(start);
          const to = dateMath.parse(end, { roundUp: true });
          if (!from?.isValid() || !to?.isValid()) return;
          changeSearch(writeDateRange(search, fields, field, { from: from.format(ISO), to: to.format(ISO) }));
        }}
        showUpdateButton={false}
        dateFormat={DAY_FORMAT}
        locale={LOCALE}
        width="auto"
        commonlyUsedRanges={[
          { start: 'now/M', end: 'now/M', label: 'Dieser Monat' },
          { start: 'now-1M/M', end: 'now-1M/M', label: 'Letzter Monat' },
          { start: 'now/y', end: 'now/M', label: 'Dieses Jahr' },
          { start: 'now-1y/y', end: 'now-1y/y', label: 'Letztes Jahr' },
          { start: 'now-11M/M', end: 'now/M', label: 'Letzte 12\u00a0Monate' },
        ]}
      />
    </EuiContext>
  );
}

/** The date control of the selected variant. */
export function DateRangeControl<T>(props: DateRangeControlProps<T>) {
  const variant = protoVariant();
  if (variant === 'B') return <VariantB {...props} />;
  if (variant === 'C') return <VariantC {...props} />;
  return <VariantA {...props} />;
}

const VARIANT_TEXT: Record<ProtoVariant, string> = {
  A: 'A: Filterknopf mit Zeiträumen und zwei Tagesfeldern',
  B: 'B: zwei Tagesfelder in der Leiste',
  C: 'C: EuiSuperDatePicker',
};

/** The switch bar of the prototype at the lower edge. The production build does not show it. */
export function ProtoVariantBar() {
  if (!import.meta.env.DEV) return null;
  const current = protoVariant();
  return (
    <EuiBottomBar paddingSize="s" position="fixed">
      <EuiFlexGroup gutterSize="l" alignItems="center" responsive={false} wrap>
        <EuiFlexItem grow={false}>
          <EuiText size="s">
            <strong>Prototyp #451</strong>
          </EuiText>
        </EuiFlexItem>
        {(Object.keys(VARIANT_TEXT) as ProtoVariant[]).map((variant) => (
          <EuiFlexItem grow={false} key={variant}>
            {variant === current ? (
              <EuiText size="s">
                <strong>{VARIANT_TEXT[variant]}</strong>
              </EuiText>
            ) : (
              <EuiLink color="ghost" href={`${window.location.pathname}?variant=${variant}${window.location.hash}`}>
                {VARIANT_TEXT[variant]}
              </EuiLink>
            )}
          </EuiFlexItem>
        ))}
      </EuiFlexGroup>
    </EuiBottomBar>
  );
}
