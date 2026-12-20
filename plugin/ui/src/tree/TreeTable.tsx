// TreeTable: a tree of rows with one amount for each row (pattern PT-17), for example the chart
// of accounts with balances. It shows all rows on one page (PG-13).
// EUI pages (read December 2026, CR-15, IM-1):
//   components/tables/custom/ (EuiTable from the low-level parts; `mobileOptions.header` on each
//     EuiTableRowCell; `textOnly={false}` for a cell with a button or a token; `setScopeRow`),
//   components/tables/layout-guidelines/ (`scrollableInline` with `tableLayout="auto"`,
//     `responsiveBreakpoint={false}`, numbers right, no wrap of amounts: `eui-textNoWrap`),
//   components/navigation/buttons/button/ (EuiButtonIcon: `aria-label` is necessary, the default
//     size `xs`, wrap each icon button in EuiToolTip),
//   components/display/tooltip/ (EuiToolTip with `disableScreenReaderOutput` when the content
//     repeats the accessible name; plain text only),
//   components/display/badge/ (one line of text, the non-filled `default` color),
//   components/display/empty-prompt/, components/navigation/link/,
//   components/navigation/tree-view/ (only for the look of a compressed tree: small icons, an
//     arrow before each parent, a blank slot before a row without children).
// Not EuiTreeView: a node has one label, so the amounts do not align, and a click always toggles
// the node (ADR 0019).
// Rules: N-5 (roles of a tree grid, one tab stop, arrow keys, only a row gets the focus), PG-4 to
// PG-7 (amounts right, not cut, tabular numerals), PG-12 (the focus is visible on the row), PG-13
// and TB-2 (all rows, a count line), PG-23 (an empty amount cell), A-11 (the arrow button has a
// tooltip with its accessible name), CR-4 and A-10 (the selected row has a line at its start and
// `aria-current`, not only a color), AP-15 (spacing and colors from the theme), ST-1 (empty
// state), F-1, F-2 and F-13 (each amount through src/format.ts).
import { useEffect, useId, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import {
  EuiBadge,
  EuiButtonIcon,
  EuiEmptyPrompt,
  EuiFlexGroup,
  EuiFlexItem,
  EuiLink,
  EuiSpacer,
  EuiTable,
  EuiTableBody,
  EuiTableHeader,
  EuiTableHeaderCell,
  EuiTableRow,
  EuiTableRowCell,
  EuiText,
  EuiTextColor,
  EuiToolTip,
  useEuiTheme,
} from '@elastic/eui';
import { formatAmount } from '../format';
import { protoVariant } from './protoVariant';

/** One row of the tree. */
export interface TreeTableRow {
  /** Unique in the tree. */
  id: string;
  /** The short name of the row (F-12). */
  name: string;
  /** The rows below this row. A row with children is a parent: it has an arrow button. */
  children?: TreeTableRow[];
  /** The amount in euro. Not set or `null`: an empty cell (PG-23), for example a group without a sum. */
  amount?: number | null;
  /** A second line under the amount, already formatted: the units of an account, "12 FONDS" (F-6). */
  amountNote?: string;
  /** A token before the name, for example `<AccountToken type="asset" />`. */
  token?: ReactNode;
  /** The text of a badge after the name, for example "Geschlossen" (PG-11). */
  badge?: string;
}

export interface TreeTableTexts {
  /** The accessible name of the tree: "Kontenplan" (N-5). */
  label: string;
  /** The title of the name column: "Konto". */
  nameColumn: string;
  /** The title of the amount column: "Saldo" (PG-5). */
  amountColumn: string;
  /** The count line above the tree: "15 Konten und Kategorien" (TB-2). */
  count: string;
  /** The name and the tooltip of the arrow button of an open parent: "Bank zuklappen" (A-11). */
  collapse: (name: string) => string;
  /** The name and the tooltip of the arrow button of a closed parent: "Bank aufklappen" (A-11). */
  expand: (name: string) => string;
  /** A text line under the tree that tells which amount a row shows (F-11). */
  explanation?: string;
  /** The empty state of a tree without rows (ST-1). */
  empty: { title: string; body: string };
}

export interface TreeTableProps {
  /** The rows of the first level, in their order. The tree keeps the order. */
  rows: TreeTableRow[];
  texts: TreeTableTexts;
  /** The id of the selected row. It gets `aria-current` and a line at its start. */
  selectedId?: string;
  /** The address that selects a row. The name of the row is a link to it, so the address keeps the selection. */
  rowHref?: (row: TreeTableRow) => string | undefined;
  /** Runs when the user selects a row with a click or with Enter. */
  onSelect?: (row: TreeTableRow) => void;
}

/** One row with its place in the tree. */
export interface FlatTreeRow {
  row: TreeTableRow;
  /** The level of the row, from 1 (`aria-level`). */
  level: number;
  /** The id of the parent row. Not set on the first level. */
  parentId?: string;
  isParent: boolean;
}

/** The rows from top to bottom, without the rows below a closed parent. */
export function visibleRows(rows: TreeTableRow[], collapsed: ReadonlySet<string>, level = 1, parentId?: string): FlatTreeRow[] {
  return rows.flatMap((row) => {
    const isParent = (row.children?.length ?? 0) > 0;
    const below = isParent && !collapsed.has(row.id) ? visibleRows(row.children!, collapsed, level + 1, row.id) : [];
    return [{ row, level, parentId, isParent }, ...below];
  });
}

/** The ids of the rows above the row `id`, from the first level down. Empty for an unknown id. */
export function ancestorIds(rows: TreeTableRow[], id: string, path: string[] = []): string[] {
  for (const row of rows) {
    if (row.id === id) return path;
    const found = row.children ? ancestorIds(row.children, id, [...path, row.id]) : [];
    if (found.length > 0) return found;
  }
  return [];
}

// PG-5 and PG-7: an amount stays on one line, with digits of equal width.

export function TreeTable({ rows, texts, selectedId, rowHref, onSelect }: TreeTableProps) {
  const { euiTheme } = useEuiTheme();
  const variant = protoVariant();
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [focusedId, setFocusedId] = useState<string | undefined>(undefined);
  const [focusRingId, setFocusRingId] = useState<string | undefined>(undefined);
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());

  // A new selection is never hidden: open each row above it. The effect runs only when the
  // selection changes, so the user can close a row above the selected row afterwards.
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  useEffect(() => {
    if (selectedId === undefined) return;
    const above = ancestorIds(rowsRef.current, selectedId);
    setCollapsed((current) => (above.some((id) => current.has(id)) ? new Set([...current].filter((id) => !above.includes(id))) : current));
  }, [selectedId]);
  const idPrefix = useId();

  const visible = useMemo(() => visibleRows(rows, collapsed), [rows, collapsed]);
  const has = (id: string | undefined) => id !== undefined && visible.some((item) => item.row.id === id);
  // CR-4: the line of the selection stays visible. When the user closes a row above the selected
  // row, the closed row that hides it gets the line.
  const lineId =
    selectedId === undefined || has(selectedId)
      ? selectedId
      : [...ancestorIds(rows, selectedId)].reverse().find((id) => has(id));
  // N-5: one tab stop: the row that had the focus last, or the selected row, or the first row.
  const tabStopId = has(focusedId) ? focusedId : has(selectedId) ? selectedId : visible[0]?.row.id;

  if (rows.length === 0) {
    return <EuiEmptyPrompt hasBorder={false} titleSize="xs" title={<h3>{texts.empty.title}</h3>} body={<p>{texts.empty.body}</p>} />;
  }

  const setOpen = (id: string, open: boolean) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (open) next.delete(id);
      else next.add(id);
      return next;
    });
  const focusRow = (id: string | undefined) => {
    if (id === undefined) return;
    setFocusedId(id);
    rowRefs.current.get(id)?.focus();
  };
  const selectable = rowHref !== undefined || onSelect !== undefined;
  const select = (row: TreeTableRow) => {
    const href = rowHref?.(row);
    if (href !== undefined) window.location.assign(href);
    onSelect?.(row);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, index: number) => {
    // A key on a control inside the row belongs to that control.
    if (event.target !== event.currentTarget) return;
    const { row, isParent, parentId } = visible[index];
    const open = isParent && !collapsed.has(row.id);
    const actions: Record<string, () => void> = {
      ArrowDown: () => focusRow(visible[index + 1]?.row.id),
      ArrowUp: () => focusRow(visible[index - 1]?.row.id),
      Home: () => focusRow(visible[0].row.id),
      End: () => focusRow(visible[visible.length - 1].row.id),
      ArrowRight: () => {
        if (isParent && !open) setOpen(row.id, true);
        else if (open) focusRow(visible[index + 1]?.row.id);
      },
      ArrowLeft: () => {
        if (open) setOpen(row.id, false);
        else focusRow(parentId);
      },
      Enter: () => select(row),
      // Space selects the row as Enter does, and it does not scroll the page.
      ' ': () => select(row),
    };
    const action = actions[event.key];
    if (!action || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    action();
  };

  const onRowClick = (event: MouseEvent<HTMLTableRowElement> | KeyboardEvent<HTMLTableRowElement>, row: TreeTableRow) => {
    // EuiTableRow also calls onClick on the key-up of Enter and Space. The key-down handler of the
    // tree does the keys (N-5), so only a click of the mouse counts here.
    if (event.type !== 'click') return;
    // The arrow button and the link of the name do their own action.
    if ((event.target as HTMLElement).closest('button, a')) return;
    setFocusedId(row.id);
    select(row);
  };

  // PG-12: the focus shows on the row, with the focus tokens of the theme. A css prop on
  // EuiTableRow replaces the styles of EUI, so the row gets an inline style while it has the
  // focus of the keyboard.
  const focusStyle = {
    outline: `${euiTheme.focus.width} solid ${euiTheme.focus.color}`,
    outlineOffset: `-${euiTheme.focus.width}`,
  };
  const onRowFocus = (event: FocusEvent<HTMLTableRowElement>, id: string) => {
    setFocusedId(id);
    if (event.target !== event.currentTarget) return;
    let visibleFocus = true;
    try {
      visibleFocus = event.currentTarget.matches(':focus-visible');
    } catch {
      // A browser without :focus-visible: show the focus always.
    }
    setFocusRingId(visibleFocus ? id : undefined);
  };

  return (
    <>
      {/* TB-2, PG-13: only the count, above the tree on the left. */}
      <EuiText size="xs" data-test-subj="treeTableCount">
        {texts.count}
      </EuiText>
      <EuiSpacer size="s" />
      <EuiTable /* ui-standard-ignore: TB-13 pending: #247 the tree of spec #133 came to main before TB-13; a follow-up ticket of spec #247 adds the toolbar */
        role="treegrid"
        aria-label={texts.label}
        tableLayout="auto"
        scrollableInline
        compressed
        responsiveBreakpoint={false}
      >
        <EuiTableHeader>
          <EuiTableHeaderCell scope="col">{texts.nameColumn}</EuiTableHeaderCell>
          <EuiTableHeaderCell scope="col" align="right">
            <span className="eui-textNoWrap">{texts.amountColumn}</span>
          </EuiTableHeaderCell>
        </EuiTableHeader>
        <EuiTableBody>
          {visible.map(({ row, level, isParent }, index) => {
            const open = isParent && !collapsed.has(row.id);
            const selected = row.id === selectedId;
            const bold = level === 1 ? { fontWeight: euiTheme.font.weight.bold } : undefined;
            const href = rowHref?.(row);
            const toggleLabel = open ? texts.collapse(row.name) : texts.expand(row.name);
            // PROTOTYPE #452: the positions of the note. A decimal comma has no space after it.
            const positions = row.amountNote?.split(', ') ?? [];
            return (
              <EuiTableRow
                key={row.id}
                role="row"
                aria-level={level}
                aria-expanded={isParent ? open : undefined}
                aria-current={selected ? 'true' : undefined}
                isSelected={selected}
                tabIndex={row.id === tabStopId ? 0 : -1}
                // Without an address and without onSelect, a click does nothing: the row is not clickable.
                onClick={selectable ? (event: MouseEvent<HTMLTableRowElement> | KeyboardEvent<HTMLTableRowElement>) => onRowClick(event, row) : undefined}
                onKeyDown={(event: KeyboardEvent<HTMLTableRowElement>) => onKeyDown(event, index)}
                onFocus={(event: FocusEvent<HTMLTableRowElement>) => onRowFocus(event, row.id)}
                onBlur={() => setFocusRingId(undefined)}
                style={row.id === focusRingId ? focusStyle : undefined} // ui-standard-ignore: IM-2 e: PG-12 shows the focus of the keyboard on the row with the focus tokens of the theme, EuiTableRow has no prop for it
              >
                <EuiTableRowCell
                  setScopeRow
                  textOnly={false}
                  // The name of the row header: the token, the name and the badge, without the
                  // arrow button. The row has `aria-expanded` (PT-17).
                  aria-labelledby={`${idPrefix}${row.id}`}
                  mobileOptions={{ header: texts.nameColumn }}
                  style={{ position: 'relative' }} // ui-standard-ignore: IM-2 e: CR-4 and PT-17, the cell holds the line of the selection
                >
                  {/* CR-4: a line at the start of the selected row, or of the closed row above it. A
                      border also shows when the system forces its colors; a background does not. */}
                  {row.id === lineId && (
                    <span
                      aria-hidden="true"
                      data-test-subj="treeTableSelectedLine"
                      style={{ // ui-standard-ignore: IM-2 e: CR-4 and PT-17, the line of the selection with the border and the primary color of the theme
                        position: 'absolute',
                        insetBlock: 0,
                        insetInlineStart: 0,
                        borderInlineStart: `${euiTheme.border.width.thick} solid ${euiTheme.colors.primary}`,
                      }}
                    />
                  )}
                  <EuiFlexGroup
                    gutterSize="s"
                    alignItems="center"
                    responsive={false}
                    style={{ minBlockSize: euiTheme.size.l }} // ui-standard-ignore: IM-2 e: PT-17, each row has the height of the arrow button, with or without the button; EuiFlexGroup has no prop for a height
                  >
                    {/* The indent of the level and a slot of a fixed width for the arrow (AP-15). */}
                    <span
                      data-tree-indent=""
                      aria-hidden={isParent ? undefined : 'true'}
                      // EuiTableRow passes no ref: the content of the first cell finds its row.
                      ref={(element) => {
                        const tr = element?.closest('tr');
                        if (tr) rowRefs.current.set(row.id, tr);
                        else rowRefs.current.delete(row.id);
                      }}
                      style={{ // ui-standard-ignore: IM-2 e: PT-17 indents each level by euiTheme.size.base and keeps a slot for the arrow button, EuiTableRowCell has no indent prop
                        flexShrink: 0,
                        display: 'inline-flex',
                        justifyContent: 'flex-end',
                        inlineSize: `calc(${euiTheme.size.l} + ${level - 1} * ${euiTheme.size.base})`,
                      }}
                    >
                      {isParent && (
                        <EuiToolTip content={toggleLabel} disableScreenReaderOutput>
                          <EuiButtonIcon
                            size="xs"
                            color="text"
                            iconType={open ? 'chevronSingleDown' : 'chevronSingleRight'}
                            aria-label={toggleLabel}
                            // N-5: the tree has one tab stop. The arrow keys open and close a row.
                            tabIndex={-1}
                            onClick={() => {
                              setOpen(row.id, !open);
                              // N-5: only a row has the focus, so the keys work after a click.
                              focusRow(row.id);
                            }}
                          />
                        </EuiToolTip>
                      )}
                    </span>
                    <div
                      id={`${idPrefix}${row.id}`}
                      style={{ display: 'contents' }} // ui-standard-ignore: IM-2 e: PT-17, the token, the name and the badge are the accessible name of the row header and stay items of the flex group
                    >
                    {row.token !== undefined && <EuiFlexItem grow={false}>{row.token}</EuiFlexItem>}
                    {/* PROTOTYPE #452: from variant A, a name breaks only between words. */}
                    <span data-tree-name="" className={variant === '0' ? 'eui-textBreakWord' : 'eui-textBreakNormal'} style={bold} /* ui-standard-ignore: IM-2 e: PT-17 shows the rows of the first level in bold with the font weight of the theme */>
                      {href !== undefined ? (
                        <EuiLink
                          href={href}
                          color="text"
                          tabIndex={-1}
                          onClick={() => {
                            focusRow(row.id);
                            onSelect?.(row);
                          }}
                        >
                          {row.name}
                        </EuiLink>
                      ) : (
                        row.name
                      )}
                    </span>
                    {row.badge !== undefined && (
                      <EuiFlexItem grow={false}>
                        <EuiBadge color="default">{row.badge}</EuiBadge>
                      </EuiFlexItem>
                    )}
                    </div>
                  </EuiFlexGroup>
                </EuiTableRowCell>
                <EuiTableRowCell align="right" textOnly={false} mobileOptions={{ header: texts.amountColumn }}>
                  {variant === '0' ? (
                    <span className="eui-textNumber eui-textNoWrap" style={bold} /* ui-standard-ignore: IM-2 e: PT-17 shows the rows of the first level in bold with the font weight of the theme */>
                      {row.amount !== undefined && row.amount !== null && formatAmount(row.amount)}
                      {row.amountNote !== undefined && (
                        <>
                          <br />
                          <EuiTextColor color="subdued">{row.amountNote}</EuiTextColor>
                        </>
                      )}
                    </span>
                  ) : (
                    // PROTOTYPE #452: the amount stays on one line. The note can wrap between
                    // positions; a position stays whole (PG-5, F-6).
                    <span className="eui-textNumber" style={bold} /* ui-standard-ignore: IM-2 e: PT-17 shows the rows of the first level in bold with the font weight of the theme */>
                      <span className="eui-textNoWrap">{row.amount !== undefined && row.amount !== null && formatAmount(row.amount)}</span>
                      {positions.length > 0 && !(variant === 'B' && isParent) && (
                        <>
                          <br />
                          {variant === 'C' && isParent && positions.length > 1 ? (
                            <EuiToolTip content={positions.join(', ')}>
                              <EuiTextColor color="subdued" className="eui-textNoWrap" tabIndex={0}>
                                {positions.length} Positionen
                              </EuiTextColor>
                            </EuiToolTip>
                          ) : (
                            <EuiTextColor color="subdued" data-tree-note="">
                              {positions.map((position, at) => (
                                <span key={position}>
                                  <span className="eui-textNoWrap">
                                    {position}
                                    {at < positions.length - 1 ? ',' : ''}
                                  </span>{' '}
                                </span>
                              ))}
                            </EuiTextColor>
                          )}
                        </>
                      )}
                    </span>
                  )}
                </EuiTableRowCell>
              </EuiTableRow>
            );
          })}
        </EuiTableBody>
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
  );
}
