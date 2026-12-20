// PROTOTYPE of spec #454 (branch proto/2026-12-20-overview-month-tabs). Throwaway code: the build
// of phase B writes it again with tests. Do not copy it into main.
// The tab "Monate" of the page "Budget > Übersicht": one table of categories × the months of the
// period (PG-13), with group rows that collapse (PT-16) and a last column "Summe".
// Variant A: one value in each cell, selected by a button group. Variant B: the booked amount and
// the budget in each cell.
// EUI pages (read December 2026, CR-15, IM-1): components/containers/tabs/ (EuiTabs with EuiTab
// children, the medium size, `href` for primary page content), components/tables/custom/ and
// components/tables/layout-guidelines/ (see GroupedPeriodTable.tsx), components/navigation/buttons/
// group/ (the children API, see src/report/YearGridTab.tsx).
import { useState, type CSSProperties } from 'react';
import {
  EuiBottomBar,
  EuiButton,
  EuiButtonGroup,
  EuiButtonIcon,
  EuiFlexGroup,
  EuiFlexItem,
  EuiScreenReaderOnly,
  EuiSpacer,
  EuiTable,
  EuiTableBody,
  EuiTableFooter,
  EuiTableFooterCell,
  EuiTableHeader,
  EuiTableHeaderCell,
  EuiTableRow,
  EuiTableRowCell,
  EuiText,
  EuiToolTip,
  useEuiTheme,
} from '@elastic/eui';
import { formatCount, formatShortMonth, formatSignedAmount, formatWholeAmount, NBSP } from '../format';
import { euros, monthsOf, periodGroups, type IsoMonth, type MonthAmount, type Period, type PeriodRow } from './model';
import { periodText } from './overview';

export type PrototypeVariant = 'A' | 'B';
export type PrototypeTab = 'monate' | 'zeitraum';

export const PROTOTYPE_TABS: ReadonlyArray<{ id: PrototypeTab; label: string }> = [
  { id: 'monate', label: 'Monate' },
  { id: 'zeitraum', label: 'Zeitraum' },
];

/** The variant of the address: "/?variant=B#budget/uebersicht". Default: A. */
export function prototypeVariant(): PrototypeVariant {
  return new URLSearchParams(window.location.search).get('variant') === 'B' ? 'B' : 'A';
}

/** The tab of the query of the hash: "?tab=zeitraum". Default: the first tab. */
export function prototypeTab(query: string): PrototypeTab {
  return new URLSearchParams(query.replace(/^\?/, '')).get('tab') === 'zeitraum' ? 'zeitraum' : 'monate';
}

/** The query of the hash with a tab. The first tab has no part in the hash (PG-3). */
export function prototypeTabQuery(query: string, tab: PrototypeTab): string {
  const params = new URLSearchParams(query.replace(/^\?/, ''));
  if (tab === 'monate') params.delete('tab');
  else params.set('tab', tab);
  const text = params.toString().replace(/%2C/g, ',');
  return text === '' ? '' : `?${text}`;
}

/** The switch between the variants. The production build does not show it. */
export function PrototypeVariantBar() {
  if (!import.meta.env.DEV) return null;
  const current = prototypeVariant();
  return (
    <EuiBottomBar paddingSize="s">
      <EuiFlexGroup gutterSize="s" alignItems="center" responsive={false}>
        <EuiFlexItem grow={false}>
          <EuiText size="xs">Prototyp Spec #454, Variante:</EuiText>
        </EuiFlexItem>
        {(['A', 'B'] as const).map((variant) => (
          <EuiFlexItem grow={false} key={variant}>
            <EuiButton size="s" fill={variant === current} href={`${window.location.pathname}?variant=${variant}${window.location.hash}`}>
              Variante {variant} anzeigen
            </EuiButton>
          </EuiFlexItem>
        ))}
      </EuiFlexGroup>
    </EuiBottomBar>
  );
}

type ValueView = 'booked' | 'budget' | 'difference';

const VIEWS: ReadonlyArray<{ id: ValueView; label: string }> = [
  { id: 'booked', label: 'Gebucht' },
  { id: 'budget', label: 'Budget' },
  { id: 'difference', label: 'Unterschied zum Budget' },
];

const CAPTION: Record<ValueView, string> = {
  booked: 'Gebuchte Beträge',
  budget: 'Budget',
  difference: 'Unterschied zum Budget',
};

// Widths in em (PG-6), as MonthGrid and GroupedPeriodTable.
const NAME_MIN_WIDTH = '14em';
const MONTH_WIDTH = '5.5em';
const SUM_WIDTH = '8em';

/** The value of one month in whole euros (F-5). `null`: the month has no value (PG-23). */
function cellValue(cell: MonthAmount, view: ValueView): number | null {
  if (view === 'booked') return cell.booked === 0 ? null : euros(cell.booked);
  if (view === 'budget') return cell.budget === 0 ? null : euros(cell.budget);
  return cell.booked === 0 && cell.budget === 0 ? null : euros(cell.booked) - euros(cell.budget);
}

/** The sum of the rounded cells of some rows in one month. `null` when no row has a value. */
function monthSum(rows: PeriodRow[], index: number, view: ValueView): number | null {
  const values = rows.map((row) => cellValue(row.months[index], view)).filter((value) => value !== null);
  return values.length === 0 ? null : values.reduce((total, value) => total + value, 0);
}

/** The value of the column "Summe" of a row: the value of the tab "Zeitraum" (V-11). */
function rowSum(row: PeriodRow, view: ValueView): number {
  if (view === 'booked') return row.booked;
  if (view === 'budget') return row.budget;
  return row.booked - row.budget;
}

function formatValue(value: number | null, view: ValueView): string {
  if (value === null) return '';
  return view === 'difference' ? formatSignedAmount(value) : formatWholeAmount(value);
}

/** "Jän." in a period of one year, "Jän. 26" in a period across years (F-9, PG-5). */
function monthTitle(month: IsoMonth, withYear: boolean): string {
  return withYear ? `${formatShortMonth(month)}${NBSP}${month.slice(2, 4)}` : formatShortMonth(month);
}

export interface MonthTablePrototypeProps {
  /** The rows of the period after the search. */
  rows: PeriodRow[];
  period: Period;
  /** False: no month of the period has budget entries (V5). The table shows only "Gebucht". */
  withBudget: boolean;
  /** The collapsed groups. The two tabs share them. */
  collapsed: ReadonlySet<string>;
  onToggleGroup: (id: string) => void;
  variant: PrototypeVariant;
}

export function MonthTablePrototype({ rows, period, withBudget, collapsed, onToggleGroup, variant }: MonthTablePrototypeProps) {
  const { euiTheme } = useEuiTheme();
  const [selected, setSelected] = useState<ValueView>('booked');
  const both = variant === 'B' && withBudget;
  const view: ValueView = withBudget && !both ? selected : 'booked';
  const months = monthsOf(period);
  const withYear = period.from.slice(0, 4) !== period.to.slice(0, 4);
  const groups = [...periodGroups(rows, 'income'), ...periodGroups(rows, 'expense')];
  const expenseRows = rows.filter((row) => row.kind === 'expense');

  const stickyStyle: CSSProperties = { zIndex: 1, borderInlineEnd: euiTheme.border.thin };
  const sticky = { side: 'start' } as const;

  /** One amount, and in variant B the budget under it. */
  const amount = (value: number | null, budget: number | null, bold: boolean) => {
    const Amount = bold ? 'strong' : 'span';
    return (
      <>
        {/* Variant B: a cell with a budget and no booked amount keeps its first line. */}
        <Amount className="eui-textNumber eui-textNoWrap">{both && value === null && budget !== null ? NBSP : formatValue(value, view)}</Amount>
        {both && (
          <EuiText size="xs" color="subdued" textAlign="right" className="eui-textNumber eui-textNoWrap">
            {/* A no-break space keeps the height of the line in a cell without a budget. */}
            {budget === null ? NBSP : formatWholeAmount(budget)}
          </EuiText>
        )}
      </>
    );
  };

  /** The cells of some rows after the name: the sum of each month, then the column "Summe". */
  const sumCells = (sumOf: PeriodRow[], Cell: typeof EuiTableRowCell | typeof EuiTableFooterCell) => (
    <>
      {months.map((month, index) => (
        <Cell key={month} align="right" {...(Cell === EuiTableRowCell ? { mobileOptions: { header: monthTitle(month, withYear) } } : {})}>
          {amount(monthSum(sumOf, index, view), monthSum(sumOf, index, 'budget'), true)}
        </Cell>
      ))}
      <Cell align="right" {...(Cell === EuiTableRowCell ? { mobileOptions: { header: 'Summe' } } : {})}>
        {amount(
          sumOf.reduce((total, row) => total + rowSum(row, view), 0),
          sumOf.reduce((total, row) => total + row.budget, 0),
          true,
        )}
      </Cell>
    </>
  );

  return (
    <>
      {withBudget && !both && (
        <>
          <EuiButtonGroup
            legend="Werte der Tabelle"
            variant="selection"
            type="single"
            idSelected={`overviewMonthView-${view}`}
            onChange={(id) => setSelected(id.slice('overviewMonthView-'.length) as ValueView)}
          >
            {VIEWS.map((item) => (
              <EuiButton key={item.id} id={`overviewMonthView-${item.id}`}>
                {item.label}
              </EuiButton>
            ))}
          </EuiButtonGroup>
          <EuiSpacer size="m" />
        </>
      )}
      <EuiTable tableLayout="auto" scrollableInline compressed responsiveBreakpoint={false} /* ui-standard-ignore: TB-13 pending: #454 prototype; the page has its own toolbar (OverviewPage.tsx) */>
        <EuiScreenReaderOnly>
          <caption>
            {both ? 'Gebuchte Beträge und Budget' : CAPTION[view]} nach Kategorie und Monat, {periodText(period)}
          </caption>
        </EuiScreenReaderOnly>
        <EuiTableHeader>
          <EuiTableHeaderCell
            scope="col"
            minWidth={NAME_MIN_WIDTH}
            sticky={sticky}
            style={stickyStyle} // ui-standard-ignore: IM-2 b: EUI 124 sticky cells have no z-index and no edge at their end (PT-16)
          >
            Kategorie
          </EuiTableHeaderCell>
          {months.map((month) => (
            <EuiTableHeaderCell key={month} scope="col" align="right" minWidth={MONTH_WIDTH}>
              <span className="eui-textNoWrap">{monthTitle(month, withYear)}</span>
            </EuiTableHeaderCell>
          ))}
          <EuiTableHeaderCell scope="col" align="right" minWidth={SUM_WIDTH}>
            Summe
          </EuiTableHeaderCell>
        </EuiTableHeader>
        <EuiTableBody>
          {groups.map((group) => {
            const isCollapsed = collapsed.has(group.group);
            const action = `Gruppe ${group.group} ${isCollapsed ? 'ausklappen' : 'einklappen'}`;
            return [
              <EuiTableRow key={`group-${group.group}`}>
                <EuiTableRowCell
                  setScopeRow
                  sticky={sticky}
                  style={stickyStyle} // ui-standard-ignore: IM-2 b: EUI 124 sticky cells have no z-index and no edge at their end (PT-16)
                  mobileOptions={{ header: 'Kategorie' }}
                >
                  <EuiToolTip content={action} disableScreenReaderOutput>
                    <EuiButtonIcon
                      iconType={isCollapsed ? 'chevronSingleRight' : 'chevronSingleDown'}
                      color="text"
                      aria-label={action}
                      aria-expanded={!isCollapsed}
                      onClick={() => onToggleGroup(group.group)}
                    />
                  </EuiToolTip>{' '}
                  <strong>{group.group}</strong>{' '}
                  <EuiText component="span" size="xs" color="subdued">
                    ({formatCount(group.rows.length)})
                  </EuiText>
                </EuiTableRowCell>
                {sumCells(group.rows, EuiTableRowCell)}
              </EuiTableRow>,
              ...(isCollapsed
                ? []
                : group.rows.map((row) => (
                    <EuiTableRow key={`row-${row.account}`}>
                      <EuiTableRowCell
                        setScopeRow
                        sticky={sticky}
                        style={stickyStyle} // ui-standard-ignore: IM-2 b: EUI 124 sticky cells have no z-index and no edge at their end (PT-16)
                        mobileOptions={{ header: 'Kategorie' }}
                      >
                        <span style={{ paddingInlineStart: euiTheme.size.xl }} /* ui-standard-ignore: IM-2 e: PT-16 indents a category under the button of its group row */>
                          <EuiToolTip content={row.account}>
                            <span tabIndex={0}>{row.label}</span>
                          </EuiToolTip>
                        </span>
                      </EuiTableRowCell>
                      {months.map((month, index) => (
                        <EuiTableRowCell key={month} align="right" mobileOptions={{ header: monthTitle(month, withYear) }}>
                          {amount(cellValue(row.months[index], view), cellValue(row.months[index], 'budget'), false)}
                        </EuiTableRowCell>
                      ))}
                      <EuiTableRowCell align="right" mobileOptions={{ header: 'Summe' }}>
                        {amount(rowSum(row, view), row.budget, false)}
                      </EuiTableRowCell>
                    </EuiTableRow>
                  ))),
            ];
          })}
        </EuiTableBody>
        {expenseRows.length > 0 && (
          <EuiTableFooter>
            <EuiTableFooterCell
              role="rowheader"
              sticky={sticky}
              style={ // ui-standard-ignore: IM-2 d: --euiTableCellStickyBackgroundColor of the sticky prop, components/tables/custom/
                { ...stickyStyle, '--euiTableCellStickyBackgroundColor': euiTheme.components.tableFooterBackground } as CSSProperties
              }
            >
              <strong>Summe Ausgaben</strong>
            </EuiTableFooterCell>
            {sumCells(expenseRows, EuiTableFooterCell)}
          </EuiTableFooter>
        )}
      </EuiTable>
      {both && (
        <>
          <EuiSpacer size="s" />
          <EuiText size="xs" color="subdued">
            <p>Jede Zelle zeigt zwei Beträge: zuerst gebucht, darunter das Budget.</p>
          </EuiText>
        </>
      )}
    </>
  );
}
