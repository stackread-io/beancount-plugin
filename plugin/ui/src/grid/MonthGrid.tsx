// MonthGrid: a grid of rows × the 12 months of one year, with year columns, group rows with sums
// and a footer row (pattern PT-13). One configuration object sets the content.
// EUI pages (read December 2026, CR-15, IM-1):
//   components/tables/custom/ (EuiTable from the low-level parts; `mobileOptions.header` on each
//     EuiTableRowCell; EuiTableFooter),
//   components/tables/layout-guidelines/ (`scrollableInline` with `tableLayout="auto"`,
//     `responsiveBreakpoint={false}`, widths in em, numbers right, no wrap of amounts),
//   components/display/tooltip/ (EuiIconTip: a focusable icon with plain text; the tooltip adds to
//     the accessible name of the icon; `repositionOnScroll` in a container that scrolls),
//   components/containers/popover/ (opened by a click on a focusable element, EuiPopoverTitle),
//   components/display/description-list/ (`listItems` with title and description),
//   components/display/empty-prompt/, components/navigation/buttons/button/ (EuiButtonEmpty),
//   utilities/css-utility-classes/ and getting-started/theming/utilities/typography/
//     (eui-textNumber: tabular numerals, eui-textNoWrap: no line break).
// Rules: PG-13 and CR-9 (all rows on one page, a count line, group rows with sums, a footer row,
// a first column that stays visible on horizontal scroll), PG-4 to PG-8 (amounts right, not cut,
// widths in em, tabular numerals, footer "Summe"), TB-2 (the count above the table on the left),
// CR-4, A-2 and A-10 (each icon has a text; the running month has a text in its column title and
// a text line under the grid), H-25 to H-27 (one link with a list icon at the upper right opens
// one popover with a definition list), BU-9 (a note is a tooltip), ST-1 (empty state), F-1, F-2,
// F-4, F-5, F-9 and F-13 (each value through src/format.ts).
import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  EuiButtonEmpty,
  EuiDescriptionList,
  EuiEmptyPrompt,
  EuiFlexGroup,
  EuiFlexItem,
  EuiIconTip,
  EuiPopover,
  EuiPopoverTitle,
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
  useEuiTheme,
} from '@elastic/eui';
import { formatCount, formatShortMonth, formatSignedAmount, formatWholeAmount } from '../format';

/** `amount`: "1.012 €". `signed`: a difference with its sign, "+120 €" (F-4). Whole euros (F-5). */
export type GridValueFormat = 'amount' | 'signed';

/** One cell of a month. */
export interface MonthGridCell {
  /** The value in euro. `null` gives an empty cell, for example a month without a booked amount. */
  value: number | null;
  /** Shows the arrow icon with the text `texts.overBudget`. */
  overBudget?: boolean;
  /** Shows the comment icon with the text `texts.withNote`; the note is its tooltip. */
  note?: string;
}

/** One row: a category. */
export interface MonthGridRow {
  id: string;
  /** The short name of the row (F-12). */
  name: string;
  /** 12 cells, Jänner to Dezember. */
  months: MonthGridCell[];
  /** One value for each year column, in the order of `yearColumns`. */
  years: number[];
}

/** A group of rows. A group with a name shows a group row with the sums of its rows. */
export interface MonthGridGroup {
  id: string;
  name?: string;
  rows: MonthGridRow[];
}

export interface MonthGridYearColumn {
  id: string;
  /** The column title (L-3, PG-5). */
  name: string;
  format: GridValueFormat;
}

/** One term of the popover (H-26). */
export interface MonthGridTerm {
  term: string;
  definition: string;
}

/** The configuration of a grid. All text is German (Austria) (CR-1). */
export interface MonthGridConfig {
  /** The caption of the table for a screen reader: the measure, the unit and the period. */
  title: string;
  /** The title of the first column: "Kategorie". */
  rowColumnName: string;
  year: number;
  /** The running month, 1 to 12: its column has a subdued background. `null`: no running month. */
  runningMonth?: number | null;
  /** The format of each month cell. */
  monthFormat: GridValueFormat;
  yearColumns: MonthGridYearColumn[];
  /** The groups in their order. The grid shows the rows in the order of the configuration. */
  groups: MonthGridGroup[];
  texts: {
    /** The noun of the count line: "1 Kategorie", "24 Kategorien" (TB-2). */
    count: { one: string; other: string };
    /** The name of the footer row: "Summe" (PG-8). */
    sum: string;
    /** The text of the arrow icon: "Über Budget" (A-2). */
    overBudget: string;
    /** The text of the comment icon: "Mit Notiz" (A-2). */
    withNote: string;
    /** The text after the title of the running month for a screen reader: "laufender Monat". */
    runningMonth: string;
    /** A text line under the grid, for example what the subdued column means (CR-4). */
    explanation?: string;
    /** The link and the popover with the terms of the grid (H-25 to H-27). */
    terms?: { label: string; items: MonthGridTerm[] };
    /** The empty state of a grid without rows (ST-1). */
    empty: { title: string; body: string };
  };
}

export interface MonthGridProps {
  config: MonthGridConfig;
  /** Controls at the upper left of the grid, for example a button group that selects the values. */
  controls?: ReactNode;
  /**
   * The heading level of the title of the empty state, one level under the heading above the grid
   * (PG-18, PG-21). Default: 2, the first heading in a tab (PG-20). Under a panel title: 3.
   */
  emptyTitleLevel?: 2 | 3 | 4;
}

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);
// Widths in em (PG-6): the row name (a longer name wraps and does not widen its column), a month ("−12.345 €" with two icons) and a year column.
const NAME_WIDTH = '14em';
const MONTH_WIDTH = '6.5em';
const YEAR_MIN_WIDTH = '8em';
// The first column stays visible on horizontal scroll. An icon of EUI makes its own stacking
// context, so the sticky cells need a level above the icons that scroll under them.
const ABOVE_ICONS = { zIndex: 1 } as const; // ui-standard-ignore: IM-2 b: EUI 124 icons make their own stacking context and show above the sticky cells

/** The sums of some rows: one value for each month and for each year column. */
export interface MonthGridSums {
  /** 12 sums. `null` when no row has a value in the month. */
  months: Array<number | null>;
  years: number[];
}

const cents = (value: number): number => Math.round(value * 100) / 100;

/** The sums of the rows for a group row or the footer row. */
export function sumRows(rows: MonthGridRow[], yearColumns: number): MonthGridSums {
  return {
    months: MONTHS.map((month) => {
      const values = rows.map((row) => row.months[month - 1]?.value ?? null).filter((value) => value !== null);
      return values.length === 0 ? null : cents(values.reduce((total, value) => total + value, 0));
    }),
    years: Array.from({ length: yearColumns }, (_, index) =>
      cents(rows.reduce((total, row) => total + (row.years[index] ?? 0), 0)),
    ),
  };
}

function formatValue(value: number | null, format: GridValueFormat): string {
  if (value === null) return '';
  return format === 'signed' ? formatSignedAmount(value) : formatWholeAmount(value);
}

/**
 * The link "Begriffe" with its popover: one definition list for all terms of a grid or a table
 * (H-25 to H-27). The popover title is the text of the link (H-26).
 */
export function TermsPopover({ label, items }: { label: string; items: MonthGridTerm[] }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <EuiPopover
      isOpen={isOpen}
      closePopover={() => setIsOpen(false)}
      anchorPosition="downRight"
      button={
        <EuiButtonEmpty size="xs" iconType="list" onClick={() => setIsOpen((open) => !open)}>
          {label}
        </EuiButtonEmpty>
      }
    >
      <EuiPopoverTitle>{label}</EuiPopoverTitle>
      <div style={{ maxWidth: '28em' }} /* ui-standard-ignore: IM-2 c: the definitions of the terms wrap at 28em */>
        <EuiDescriptionList
          compressed
          listItems={items.map((item) => ({ title: item.term, description: item.definition }))}
        />
      </div>
    </EuiPopover>
  );
}

export function MonthGrid({ config, controls, emptyTitleLevel = 2 }: MonthGridProps) {
  const { euiTheme } = useEuiTheme();
  const EmptyHeading = `h${emptyTitleLevel}` as const;
  const { texts, yearColumns, runningMonth = null } = config;
  const rows = config.groups.flatMap((group) => group.rows);
  const monthName = (month: number): string => formatShortMonth(`${config.year}-${String(month).padStart(2, '0')}`);
  const runningStyle = { backgroundColor: euiTheme.colors.backgroundBaseSubdued }; // ui-standard-ignore: IM-2 e: PG-13 marks the current month, EuiTable marks only a row
  const styleOfMonth = (month: number) => (month === runningMonth ? runningStyle : undefined);

  /** The cells of a row after its name: 12 months, then the year columns. */
  const valueCells = (
    months: Array<MonthGridCell>,
    years: number[],
    Cell: typeof EuiTableRowCell | typeof EuiTableFooterCell,
    bold: boolean,
  ) => {
    // PG-5 and PG-7: an amount stays on one line, with digits of equal width (EUI utility classes).
    // A sum is bold: <strong> has the bold weight of the EUI theme.
    const Amount = bold ? 'strong' : 'span';
    // EuiTableFooterCell has no mobile header: the grid never collapses to cards.
    const mobile = (header: string) => (Cell === EuiTableRowCell ? { mobileOptions: { header } } : {});
    return (
      <>
        {MONTHS.map((month) => {
          const cell = months[month - 1] ?? { value: null };
          return (
            <Cell
              key={month}
              align="right"
              // The footer row has its own background, so only the body marks the running month.
              style={Cell === EuiTableRowCell ? styleOfMonth(month) : undefined} // ui-standard-ignore: IM-2 e: PG-13 marks the current month, EuiTable marks only a row
              {...mobile(monthName(month))}
            >
              <Amount className="eui-textNumber eui-textNoWrap">
                {cell.note !== undefined && (
                  <>
                    <EuiIconTip type="comment" size="s" color="subdued" aria-label={texts.withNote} content={cell.note} repositionOnScroll />{' '}
                  </>
                )}
                {cell.overBudget && (
                  <>
                    {/* The tooltip repeats the name of the icon, so a screen reader reads it once. */}
                    <EuiIconTip
                      type="sortUp"
                      size="s"
                      color="subdued"
                      aria-label={texts.overBudget}
                      content={texts.overBudget}
                      disableScreenReaderOutput
                      repositionOnScroll
                    />{' '}
                  </>
                )}
                {formatValue(cell.value, config.monthFormat)}
              </Amount>
            </Cell>
          );
        })}
        {yearColumns.map((column, index) => (
          <Cell key={column.id} align="right" {...mobile(column.name)}>
            <Amount className="eui-textNumber eui-textNoWrap">{formatValue(years[index] ?? 0, column.format)}</Amount>
          </Cell>
        ))}
      </>
    );
  };

  const sumCells = (sums: MonthGridSums, Cell: typeof EuiTableRowCell | typeof EuiTableFooterCell) =>
    valueCells(
      sums.months.map((value) => ({ value })),
      sums.years,
      Cell,
      true,
    );

  const count = `${formatCount(rows.length)} ${rows.length === 1 ? texts.count.one : texts.count.other}`;

  return (
    <>
      {(controls || texts.terms) && (
        <>
          {/* H-25: the link to the terms is at the upper right of the section. */}
          <EuiFlexGroup gutterSize="m" alignItems="center" justifyContent="spaceBetween" responsive={false} wrap>
            <EuiFlexItem grow={false}>{controls}</EuiFlexItem>
            {texts.terms && (
              <EuiFlexItem grow={false}>
                <TermsPopover label={texts.terms.label} items={texts.terms.items} />
              </EuiFlexItem>
            )}
          </EuiFlexGroup>
          <EuiSpacer size="m" />
        </>
      )}
      {rows.length === 0 ? (
        // PG-17: the empty state in a grid is not larger than the panel title (16 px).
        <EuiEmptyPrompt
          hasBorder={false}
          titleSize="xs"
          title={<EmptyHeading>{texts.empty.title}</EmptyHeading>}
          body={<p>{texts.empty.body}</p>}
        />
      ) : (
        <>
          {/* TB-2, PG-13: only the count, above the grid on the left. */}
          <EuiText size="xs" data-test-subj="monthGridCount">
            {count}
          </EuiText>
          <EuiSpacer size="s" />
          <EuiTable tableLayout="auto" scrollableInline compressed responsiveBreakpoint={false}>
            <EuiScreenReaderOnly>
              <caption>{config.title}</caption>
            </EuiScreenReaderOnly>
            <EuiTableHeader>
              <EuiTableHeaderCell
                scope="col"
                width={NAME_WIDTH}
                minWidth={NAME_WIDTH}
                maxWidth={NAME_WIDTH}
                sticky={{ side: 'start' }}
                style={ABOVE_ICONS} // ui-standard-ignore: IM-2 b: EUI 124 icons make their own stacking context and show above the sticky cells
              >
                {config.rowColumnName}
              </EuiTableHeaderCell>
              {MONTHS.map((month) => (
                <EuiTableHeaderCell
                  key={month}
                  scope="col"
                  align="right"
                  minWidth={MONTH_WIDTH}
                  style={styleOfMonth(month)} // ui-standard-ignore: IM-2 e: PG-13 marks the current month, EuiTable marks only a row
                  append={
                    month === runningMonth ? (
                      <EuiScreenReaderOnly>
                        <span>, {texts.runningMonth}</span>
                      </EuiScreenReaderOnly>
                    ) : undefined
                  }
                >
                  {monthName(month)}
                </EuiTableHeaderCell>
              ))}
              {yearColumns.map((column) => (
                <EuiTableHeaderCell key={column.id} scope="col" align="right" minWidth={YEAR_MIN_WIDTH}>
                  <span className="eui-textNoWrap">{column.name}</span>
                </EuiTableHeaderCell>
              ))}
            </EuiTableHeader>
            <EuiTableBody>
              {config.groups.map((group) => [
                group.name !== undefined && (
                  <EuiTableRow key={`group-${group.id}`} data-test-subj="monthGridGroupRow">
                    <EuiTableRowCell
                      setScopeRow
                      sticky={{ side: 'start' }}
                      style={ABOVE_ICONS} // ui-standard-ignore: IM-2 b: EUI 124 icons make their own stacking context and show above the sticky cells
                      mobileOptions={{ header: config.rowColumnName }}
                    >
                      <strong>{group.name}</strong>
                    </EuiTableRowCell>
                    {sumCells(sumRows(group.rows, yearColumns.length), EuiTableRowCell)}
                  </EuiTableRow>
                ),
                ...group.rows.map((row) => (
                  <EuiTableRow key={`row-${group.id}-${row.id}`}>
                    <EuiTableRowCell
                      setScopeRow
                      sticky={{ side: 'start' }}
                      style={ABOVE_ICONS} // ui-standard-ignore: IM-2 b: EUI 124 icons make their own stacking context and show above the sticky cells
                      mobileOptions={{ header: config.rowColumnName }}
                    >
                      {/* A row of a group with a name is indented under its group row. */}
                      <span style={group.name !== undefined ? { paddingInlineStart: euiTheme.size.m } : undefined} /* ui-standard-ignore: IM-2 e: PT-13 indents a member row, EuiTableRowCell has no indent prop */>
                        {row.name}
                      </span>
                    </EuiTableRowCell>
                    {valueCells(row.months, row.years, EuiTableRowCell, false)}
                  </EuiTableRow>
                )),
              ])}
            </EuiTableBody>
            <EuiTableFooter>
              {/* The sticky cell gets the background of the footer row (custom tables page). */}
              <EuiTableFooterCell
                sticky={{ side: 'start' }}
                style={ // ui-standard-ignore: IM-2 d: --euiTableCellStickyBackgroundColor of the sticky prop, components/tables/custom/
                  {
                    ...ABOVE_ICONS, // ui-standard-ignore: IM-2 b: EUI 124 icons make their own stacking context and show above the sticky cells
                    '--euiTableCellStickyBackgroundColor': euiTheme.components.tableFooterBackground,
                  } as CSSProperties
                }
              >
                <strong>{texts.sum}</strong>
              </EuiTableFooterCell>
              {sumCells(sumRows(rows, yearColumns.length), EuiTableFooterCell)}
            </EuiTableFooter>
          </EuiTable>
          {texts.explanation && (
            <>
              <EuiSpacer size="s" />
              <EuiText size="xs" color="subdued">
                {texts.explanation}
              </EuiText>
            </>
          )}
        </>
      )}
    </>
  );
}
