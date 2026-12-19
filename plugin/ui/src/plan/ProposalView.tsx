// The results below the chat of a draft with a proposal (spec #134, R6 and Q22, ADR 0013, PT-14):
// the panel "Vorschlag" with the facts, the line chart of the debts (PT-12) and 3 tabs with the
// numbers of today next to the proposal. src/plan/proposal.ts has the model.
// EUI pages (read December 2026, CR-15, IM-1): components/containers/tabs/ (EuiTabs with EuiTab
// children; the medium size; `href` for primary page content, so the selected tab follows the URL
// hash and the browser history), components/display/description-list/ (`listItems`,
// `type="column"`, `compressed`, `columnWidths`), components/display/callout/ (a title always;
// `title` and `text`; `color="warning"` and `color="danger"` with `iconType="warning"`),
// components/tables/basic/ (`tableCaption`, `footer` of a column, `responsiveBreakpoint`),
// components/tables/custom/ (EuiTable from EuiTableHeader, EuiTableBody, EuiTableFooter;
// `mobileOptions.header` on each EuiTableRowCell; `setScopeRow`), components/tables/layout-guidelines/
// (`scrollableInline` with `tableLayout="auto"`, `responsiveBreakpoint={false}`, numbers right,
// no wrap of an amount, the tooltip of a column title through its tooltip prop with
// `icon: 'question'`, not an EuiToolTip in the name), components/navigation/buttons/group/ (children API
// of EUI 124.0.0: `variant="selection"`, `type="single"`, `legend`, one EuiButton child with an id
// that is unique on the page for each year, `idSelected`, `onChange(id)`; no deprecated `options`,
// `color` or `name`), components/display/skeleton/,
// components/layout/panel/, components/display/title/, components/display/text/; see
// src/chart/TimeChart.tsx for the chart and src/grid/MonthGrid.tsx for the grid.
// Rules: AP-1 and BU-5 (no row of metric tiles: 4 facts in a description list), B-3 (the chart
// before the tables), CR-4 (a change has a sign, not only a color), CR-7, D-7, D-12, D-17, D-31,
// D-33 and D-37 (through TimeChart), CR-9, TB-2 and PG-13 (a count line above each table; all
// rows of the grid), PG-3 and BU-6 (3 tabs of the medium size; the tab and the year of the grid
// in the URL hash), PG-4 to PG-8 (amounts right, not cut, digits of equal width, a footer "Summe"
// where the sum has a meaning: not for the balances of asset accounts next to debts), F-3 (2
// tables, "Einnahmen" and "Ausgaben"; "Einnahmen minus Ausgaben" with a sign), F-4, F-5 (whole
// euros on each component of the page), F-11 (the period of each column in the subtitle), F-13
// (each value through src/format.ts), H-4 and H-5 (the tooltip of "Änderung"), ST-4 (a skeleton
// while the numbers of today load), E-2 and E-16 (the numbers of today do not load: an error
// banner in the tab, and the chart and the facts stay), HS-10 (the numbers load again after a
// change of the book), AP-15 (only tokens of the theme), IM-2 (EUI utility classes
// eui-textNumber and eui-textNoWrap, getting-started/theming/utilities/typography/), V-11 and the
// glossary.
import { useId, type ReactNode } from 'react';
import {
  EuiBasicTable,
  EuiButton,
  EuiButtonGroup,
  EuiCallOut,
  EuiDescriptionList,
  EuiPanel,
  EuiScreenReaderOnly,
  EuiSkeletonText,
  EuiSpacer,
  EuiTab,
  EuiTable,
  EuiTableBody,
  EuiTableFooter,
  EuiTableFooterCell,
  EuiTableHeader,
  EuiTableHeaderCell,
  EuiTableRow,
  EuiTableRowCell,
  EuiTabs,
  EuiText,
  EuiTitle,
  useEuiTheme,
} from '@elastic/eui';
import { CommandTextView, ERROR_STATES, hasNoData } from '../app/PageState';
import { TimeChart } from '../chart/TimeChart';
import { useBookData, type BookData } from '../data/BookData';
import type { DataSource, PlanProposal } from '../data/DataSource';
import { formatCount, formatLongDate, formatSignedAmount, formatWholeAmount } from '../format';
import { MonthGrid } from '../grid/MonthGrid';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import {
  accountRows,
  debtChart,
  debtRows,
  overview,
  planGrid,
  planYears,
  proposalFacts,
  savingAccounts,
  type AccountRow,
  type Fact,
  type DebtPlanRow,
  type OverviewRow,
  type OverviewSums,
} from './proposal';

/** The tabs below the chart, in their order (Q22). The first one is the default. */
export const PROPOSAL_TABS = [
  { id: 'uebersicht', label: 'Übersicht' },
  { id: 'monate', label: 'Kategorien und Monate' },
  { id: 'konten', label: 'Konten und Schulden' },
] as const;
export type ProposalTabId = (typeof PROPOSAL_TABS)[number]['id'];

/**
 * The word for the amounts of the view: "Vorschlag" on the page of a draft, "Plan" on the page
 * "Aktiver Plan" (V-11, glossary: an approved draft is the plan).
 */
export type PlanNoun = 'Vorschlag' | 'Plan';

const changeTooltip = (noun: PlanNoun) =>
  `Änderung: der ${noun} minus der Durchschnitt. Ein Pluszeichen bedeutet: Der ${noun} ist höher.`;
const COLUMNS = { category: 'Kategorie', average: 'Durchschnitt', budget: 'Budget', change: 'Änderung' } as const;
// Widths in em (PG-6): the name of a category, and an amount ("−12.345 €").
const NAME_MIN_WIDTH = '14em';
const AMOUNT_MIN_WIDTH = '8em';

/** The keys of the debts and of the usual month in the provider. The page "Kennzahlen" uses them too. */
export const DEBTS_KEY = 'debts';
export const loadDebts = (source: DataSource) => source.debts();
/** The key of the usual month with the saving accounts `saving`. */
export const usualMonthKey = (saving: string[]) => `usualMonth:${saving.join(',')}`;
export const USUAL_MONTH_KEY = usualMonthKey([]);
/** The key of the balances of the accounts in the provider. The page "Kennzahlen" uses it too. */
export const BALANCES_KEY = 'accountBalances';
export const loadBalances = (source: DataSource) => source.accountBalances();

function Amount({ value, signed = false, bold = false }: { value: number; signed?: boolean; bold?: boolean }) {
  // PG-5 and PG-7: an amount stays on one line, with digits of equal width (EUI utility classes,
  // IM-2). A sum is bold: <strong> has the bold weight of the EUI theme.
  const Element = bold ? 'strong' : 'span';
  return <Element className="eui-textNumber eui-textNoWrap">{signed ? formatSignedAmount(value) : formatWholeAmount(value)}</Element>;
}

/** "1 Kategorie", "15 Kategorien" (TB-2). */
function Count({ count, one, other }: { count: number; one: string; other: string }) {
  return (
    <EuiText size="xs">
      <p>
        {formatCount(count)} {count === 1 ? one : other}
      </p>
    </EuiText>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <EuiPanel hasBorder>
      {/* PG-20: the tabs are not inside a section, so the first heading in a tab is h2. */}
      <EuiTitle size="xs">
        <h2>{title}</h2>
      </EuiTitle>
      {subtitle && (
        <EuiText size="s">
          <p>{subtitle}</p>
        </EuiText>
      )}
      <EuiSpacer size="m" />
      {children}
    </EuiPanel>
  );
}

/** The 4 amounts of a row of the overview, after its name. */
function overviewCells(values: OverviewSums, Cell: typeof EuiTableRowCell | typeof EuiTableFooterCell, bold: boolean, noun: PlanNoun) {
  // EuiTableFooterCell has no mobile header: the table never collapses to cards.
  const mobile = (header: string) => (Cell === EuiTableRowCell ? { mobileOptions: { header } } : {});
  return (
    <>
      <Cell align="right" {...mobile(COLUMNS.average)}>
        <Amount value={values.average} bold={bold} />
      </Cell>
      <Cell align="right" {...mobile(COLUMNS.budget)}>
        <Amount value={values.budget} bold={bold} />
      </Cell>
      <Cell align="right" {...mobile(noun)}>
        <Amount value={values.proposal} bold={bold} />
      </Cell>
      <Cell align="right" {...mobile(COLUMNS.change)}>
        <Amount value={values.change} signed bold={bold} />
      </Cell>
    </>
  );
}

interface OverviewTableProps {
  noun: PlanNoun;
  /** The caption of the table for a screen reader. */
  caption: string;
  /** The groups of the rows. A group with a name shows a group row with its sums. */
  groups: Array<{ name?: string; rows: OverviewRow[] } & OverviewSums>;
  sums: OverviewSums;
}

/** One table of the overview: income or expenses, never both (F-3). */
function OverviewTable({ noun, caption, groups, sums }: OverviewTableProps) {
  const { euiTheme } = useEuiTheme();
  return (
    <EuiTable tableLayout="auto" scrollableInline compressed responsiveBreakpoint={false} /* ui-standard-ignore: TB-13 pending: #247 a table of a draft from spec #134, before TB-13; a follow-up ticket of spec #247 adds the toolbar */>
      <EuiScreenReaderOnly>
        <caption>{caption}</caption>
      </EuiScreenReaderOnly>
      <EuiTableHeader>
        <EuiTableHeaderCell scope="col" minWidth={NAME_MIN_WIDTH}>
          {COLUMNS.category}
        </EuiTableHeaderCell>
        {[COLUMNS.average, COLUMNS.budget, noun].map((name) => (
          <EuiTableHeaderCell key={name} scope="col" align="right" minWidth={AMOUNT_MIN_WIDTH}>
            {name}
          </EuiTableHeaderCell>
        ))}
        <EuiTableHeaderCell
          scope="col"
          align="right"
          minWidth={AMOUNT_MIN_WIDTH}
          // H-4, PG-5: the explanation of the column is a question-mark icon with a tooltip.
          tooltipProps={{ content: changeTooltip(noun), icon: 'question' }}
        >
          {COLUMNS.change}
        </EuiTableHeaderCell>
      </EuiTableHeader>
      <EuiTableBody>
        {groups.map((group) => [
          group.name !== undefined && (
            <EuiTableRow key={`group-${group.name}`} data-test-subj="overviewGroupRow">
              <EuiTableRowCell setScopeRow mobileOptions={{ header: COLUMNS.category }}>
                <strong>{group.name}</strong>
              </EuiTableRowCell>
              {overviewCells(group, EuiTableRowCell, true, noun)}
            </EuiTableRow>
          ),
          ...group.rows.map((row) => (
            <EuiTableRow key={row.account}>
              <EuiTableRowCell setScopeRow mobileOptions={{ header: COLUMNS.category }}>
                {/* A row of a group with a name is indented under its group row. F-12: the full account is the tooltip. */}
                <span title={row.account} style={group.name !== undefined ? { paddingInlineStart: euiTheme.size.m } : undefined} /* ui-standard-ignore: IM-2 e: PT-13 indents a member row, EuiTableRowCell has no indent prop */>
                  {row.label}
                </span>
              </EuiTableRowCell>
              {overviewCells(row, EuiTableRowCell, false, noun)}
            </EuiTableRow>
          )),
        ])}
      </EuiTableBody>
      <EuiTableFooter>
        <EuiTableFooterCell>
          <strong>Summe</strong>
        </EuiTableFooterCell>
        {overviewCells(sums, EuiTableFooterCell, true, noun)}
      </EuiTableFooter>
    </EuiTable>
  );
}

function OverviewTab({ proposal, source, noun }: { proposal: PlanProposal; source: TodayData; noun: PlanNoun }) {
  const data = overview(proposal, source.usual, source.book, noun);
  const note = (text: string | null) =>
    text && (
      <>
        <EuiSpacer size="s" />
        <EuiText size="s" color="subdued">
          <p>{text}</p>
        </EuiText>
      </>
    );
  return (
    <Section title="Einnahmen und Ausgaben pro Monat" subtitle={data.period}>
      <EuiTitle size="xxs">
        <h3>Einnahmen</h3>
      </EuiTitle>
      <Count count={data.income.rows.length} one="Kategorie" other="Kategorien" />
      <EuiSpacer size="s" />
      <OverviewTable
        noun={noun}
        caption={`Einnahmen pro Monat in €: Durchschnitt, Budget und ${noun}, nach Kategorie`}
        groups={[{ rows: data.income.rows, ...data.income.sums }]}
        sums={data.income.sums}
      />
      {note(data.income.notEachMonth)}
      <EuiSpacer size="l" />
      <EuiTitle size="xxs">
        <h3>Ausgaben</h3>
      </EuiTitle>
      <Count count={data.expenses.count} one="Kategorie" other="Kategorien" />
      <EuiSpacer size="s" />
      <OverviewTable
        noun={noun}
        caption={`Ausgaben pro Monat in €: Durchschnitt, Budget und ${noun}, nach Gruppe und Kategorie`}
        groups={data.expenses.groups}
        sums={data.expenses.sums}
      />
      {note(data.expenses.notEachMonth)}
      <EuiSpacer size="l" />
      <EuiDescriptionList
        type="column"
        compressed
        columnWidths={[1, 2]}
        listItems={[
          { title: 'Einnahmen minus Ausgaben, Durchschnitt', description: <Amount value={data.balance.average} signed /> },
          { title: `Einnahmen minus Ausgaben, ${noun}`, description: <Amount value={data.balance.proposal} signed /> },
        ]}
      />
    </Section>
  );
}

interface MonthsTabProps {
  proposal: PlanProposal;
  noun: PlanNoun;
  source: TodayData;
  year: number;
  years: number[];
  onSelectYear: (year: number) => void;
}

function MonthsTab({ proposal, noun, source, year, years, onSelectYear }: MonthsTabProps) {
  // Each button needs an id that is unique on the page: the id goes into the DOM.
  const prefix = `${useId()}-`;
  return (
    <Section title="Ausgaben nach Kategorie und Monat">
      <MonthGrid
        config={planGrid(proposal, source.book, year, noun)}
        controls={
          // PG-3: a button group for the year when the plan covers more than one year.
          years.length > 1 ? (
            <EuiButtonGroup
              legend="Jahr des Plans"
              variant="selection"
              type="single"
              idSelected={`${prefix}${year}`}
              onChange={(id) => onSelectYear(Number(id.slice(prefix.length)))}
            >
              {years.map((value) => (
                <EuiButton key={value} id={`${prefix}${value}`}>
                  {String(value)}
                </EuiButton>
              ))}
            </EuiButtonGroup>
          ) : undefined
        }
      />
    </Section>
  );
}

function AccountsTab({ proposal, source }: { proposal: PlanProposal; source: TodayData }) {
  const accounts = accountRows(source.balances, source.debts);
  const debts = debtRows(proposal, source.debts);
  const total = (pick: (row: DebtPlanRow) => number) => debts.reduce((sum, row) => sum + pick(row), 0);
  return (
    <>
      <Section title="Konten" subtitle={`Stand ${formatLongDate(source.balances.as_of)}.`}>
        <Count count={accounts.length} one="Konto" other="Konten" />
        <EuiSpacer size="s" />
        <EuiBasicTable<AccountRow> /* ui-standard-ignore: TB-13 pending: #247 a table of a draft from spec #134, before TB-13; a follow-up ticket of spec #247 adds the toolbar */
          tableCaption="Konten mit Saldo in €, Zinssatz und Mindestrate"
          items={accounts}
          itemId="account"
          tableLayout="auto"
          scrollableInline
          responsiveBreakpoint={false}
          noItemsMessage="Das Haushaltsbuch hat kein Konto mit einem Saldo."
          columns={[
            { name: 'Konto', minWidth: NAME_MIN_WIDTH, render: (row: AccountRow) => <span title={row.account}>{row.name}</span> },
            // F-3: a view with assets and debts shows a debt with "−".
            { name: 'Saldo', align: 'right', minWidth: AMOUNT_MIN_WIDTH, render: (row: AccountRow) => <Amount value={row.balance} /> },
            { name: 'Zinssatz', align: 'right', minWidth: AMOUNT_MIN_WIDTH, render: (row: AccountRow) => <span className="eui-textNumber eui-textNoWrap">{row.rate}</span> },
            { name: 'Mindestrate', align: 'right', minWidth: AMOUNT_MIN_WIDTH, render: (row: AccountRow) => <span className="eui-textNumber eui-textNoWrap">{row.minimum}</span> },
          ]}
        />
      </Section>
      {debts.length > 0 && (
        <>
          <EuiSpacer size="l" />
          <Section title="Schulden im Plan">
            <Count count={debts.length} one="Schuld" other="Schulden" />
            <EuiSpacer size="s" />
            <EuiBasicTable<DebtPlanRow> /* ui-standard-ignore: TB-13 pending: #247 a table of a draft from spec #134, before TB-13; a follow-up ticket of spec #247 adds the toolbar */
              tableCaption="Schulden im Plan: Schuld heute, Zinssatz, Zinsen im Plan und Monat der letzten Zahlung"
              items={debts}
              itemId="account"
              tableLayout="auto"
              scrollableInline
              responsiveBreakpoint={false}
              columns={[
                {
                  name: 'Konto',
                  minWidth: NAME_MIN_WIDTH,
                  render: (row: DebtPlanRow) => <span title={row.account}>{row.name}</span>,
                  footer: <strong>Summe</strong>,
                },
                {
                  name: 'Schuld heute',
                  align: 'right',
                  minWidth: AMOUNT_MIN_WIDTH,
                  render: (row: DebtPlanRow) => <Amount value={row.balance} />,
                  footer: <Amount value={total((row) => row.balance)} bold />,
                },
                { name: 'Zinssatz', align: 'right', minWidth: AMOUNT_MIN_WIDTH, render: (row: DebtPlanRow) => <span className="eui-textNumber eui-textNoWrap">{row.rate}</span> },
                {
                  name: 'Zinsen im Plan',
                  align: 'right',
                  minWidth: AMOUNT_MIN_WIDTH,
                  render: (row: DebtPlanRow) => <Amount value={row.interest} />,
                  footer: <Amount value={total((row) => row.interest)} bold />,
                },
                { name: 'Letzte Zahlung', minWidth: '10em', render: (row: DebtPlanRow) => <span className="eui-textNoWrap">{row.lastPayment}</span> },
              ]}
            />
          </Section>
        </>
      )}
    </>
  );
}

/** The numbers of today that the tabs show next to the proposal. */
interface TodayData {
  usual: Awaited<ReturnType<DataSource['usualMonth']>>;
  debts: Awaited<ReturnType<DataSource['debts']>>;
  balances: Awaited<ReturnType<DataSource['accountBalances']>>;
  book: Awaited<ReturnType<typeof loadReportData>>['books'][number];
}

/** The numbers of today, or the first state of a load that has no data. */
function useTodayData(proposal: PlanProposal): BookData<TodayData> {
  const saving = savingAccounts(proposal);
  // The key has the saving accounts: 2 drafts with different saving accounts have 2 usual months.
  const usual = useBookData(usualMonthKey(saving), (source) => source.usualMonth(saving));
  const debts = useBookData(DEBTS_KEY, loadDebts);
  const balances = useBookData(BALANCES_KEY, loadBalances);
  const report = useBookData(REPORT_KEY, loadReportData);
  for (const state of [usual, debts, balances, report] as Array<BookData<unknown>>) {
    if (hasNoData(state)) return state;
  }
  if (usual.status !== 'ready' || debts.status !== 'ready' || balances.status !== 'ready' || report.status !== 'ready') {
    return { status: 'loading' };
  }
  return { status: 'ready', data: { usual: usual.data, debts: debts.data, balances: balances.data, book: report.data.books[0] } };
}

export interface ProposalViewProps {
  proposal: PlanProposal;
  /** The word for the amounts. The default: "Vorschlag". */
  noun?: PlanNoun;
  /** The title of the first panel. The default: the noun. */
  title?: string;
  /** The facts of the first panel. The default: the facts of the proposal. */
  facts?: Fact[];
  /** The selected tab. The page reads it from the URL hash (PG-3). */
  tab: ProposalTabId;
  /** The selected year of the tab "Kategorien und Monate". Not a year of the plan: the first year. */
  year?: number;
  /** The hash of the page with a tab and a year. */
  hashOf: (tab: ProposalTabId, year?: number) => string;
  /** Called with the new hash when the user selects a year. */
  onNavigate: (hash: string) => void;
}

export function ProposalView({ proposal, noun = 'Vorschlag', title = noun, facts, tab, year, hashOf, onNavigate }: ProposalViewProps) {
  const today = useTodayData(proposal);
  const chart = debtChart(proposal);
  const years = planYears(proposal);
  const shownYear = year !== undefined && years.includes(year) ? year : years[0];
  // The first year is the default and has no part in the hash.
  const hashYear = (value: number) => (value === years[0] ? undefined : value);

  let content: ReactNode;
  if (today.status === 'loading') {
    content = <EuiSkeletonText lines={8} isLoading contentAriaLabel="Zahlen des Haushaltsbuchs werden geladen" />;
  } else if (today.status !== 'ready') {
    const state = today.status === 'noBook' ? ERROR_STATES.tool : ERROR_STATES[today.kind];
    content = (
      <EuiCallOut
        color="danger"
        iconType="warning"
        title="Die Seite kann die Zahlen des Haushaltsbuchs nicht lesen"
        text={
          <p>
            Der {noun} und das Diagramm sind vollständig. <CommandTextView text={state.body} />
          </p>
        }
      />
    );
  } else if (tab === 'monate') {
    content = (
      <MonthsTab
        proposal={proposal}
        noun={noun}
        source={today.data}
        year={shownYear}
        years={years}
        onSelectYear={(value) => onNavigate(hashOf('monate', hashYear(value)))}
      />
    );
  } else if (tab === 'konten') {
    content = <AccountsTab proposal={proposal} source={today.data} />;
  } else {
    content = <OverviewTab proposal={proposal} source={today.data} noun={noun} />;
  }

  return (
    <>
      {/* V-18: the panel tells that the result of Claude is a proposal. */}
      <EuiPanel hasBorder>
        <EuiTitle size="xs">
          <h2>{title}</h2>
        </EuiTitle>
        <EuiSpacer size="s" />
        <EuiDescriptionList type="column" compressed columnWidths={[1, 2]} listItems={facts ?? proposalFacts(proposal)} />
      </EuiPanel>
      {chart && (
        <>
          <EuiSpacer size="l" />
          <TimeChart {...chart} />
        </>
      )}
      <EuiSpacer size="l" />
      <EuiTabs size="m" aria-label={`Zahlen des ${noun}s`}>
        {PROPOSAL_TABS.map((item) => (
          <EuiTab
            key={item.id}
            // The year stays in the hash while the user changes the tab.
            href={hashOf(item.id, hashYear(shownYear))}
            isSelected={item.id === tab}
          >
            {item.label}
          </EuiTab>
        ))}
      </EuiTabs>
      <EuiSpacer size="l" />
      {content}
    </>
  );
}
