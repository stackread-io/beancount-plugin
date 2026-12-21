// PROTOTYPE of spec #459 (branch proto/2026-12-20-split-kontenplan-ist). Throwaway code: do not
// copy it into main. The account filter of the page "IST" in 3 variants:
// A: a filter button with a popover and a searchable EuiSelectable,
// B: a filter button with a popover that holds the tree of the accounts with the balances,
// C: a filter button that opens the tree in a push flyout next to the entries.
// EUI pages (read 2026-12-20, CR-15): components/navigation/buttons/filter-group/ (EuiFilterButton
// with numFilters, hasActiveFilters, numActiveFilters, isSelected and the icon chevronSingleDown;
// many values: a popover with a searchable EuiSelectable), components/forms/selection/selectable/
// (searchable, searchProps, isGroupLabel, prepend; a width on the element around the list in a
// popover), components/containers/popover/ (panelPaddingSize; a simple task; no popover in a
// popover), components/containers/flyout/ (type="push", ownFocus={false}, aria-labelledby).
import { useMemo, useState } from 'react';
import {
  EuiButtonEmpty,
  EuiFilterButton,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFlyout,
  EuiFlyoutBody,
  EuiFlyoutHeader,
  EuiIcon,
  EuiPopover,
  EuiPopoverFooter,
  EuiSelectable,
  EuiSpacer,
  EuiSwitch,
  EuiText,
  EuiTitle,
  useGeneratedHtmlId,
  type EuiSelectableOption,
} from '@elastic/eui';
import { formatCount, formatUnits } from '../format';
import { countRows, findNode, hasClosed, shownTree, type AccountNode } from '../konten/accountTree';
import { AccountToken } from '../tree/accountToken';
import { TreeTable, type TreeTableRow } from '../tree/TreeTable';

export type FilterVariant = 'A' | 'B' | 'C';

export const FILTER_LABEL = 'Konto';
export const RESET_ACCOUNTS = 'Alle Konten anzeigen';
const SHOW_CLOSED = 'Geschlossene Konten anzeigen';

/** The ids of the rows below a row. */
function idsBelow(node: AccountNode): string[] {
  return node.children.flatMap((child) => [child.id, ...idsBelow(child)]);
}

/** The ids of the rows above the row `id`. */
function idsAbove(nodes: readonly AccountNode[], id: string, path: string[] = []): string[] {
  for (const node of nodes) {
    if (node.id === id) return path;
    const found = idsAbove(node.children, id, [...path, node.id]);
    if (found.length > 0) return found;
  }
  return [];
}

/**
 * The selection after a click on the row `id`. A selected parent row selects each row below it
 * (Q4): a new row removes the selected rows below it and above it.
 */
export function toggleAccount(tree: readonly AccountNode[], selected: readonly string[], id: string): string[] {
  if (selected.includes(id)) return selected.filter((item) => item !== id);
  const node = findNode(tree, id);
  const related = new Set([...(node ? idsBelow(node) : []), ...idsAbove(tree, id)]);
  return [...selected.filter((item) => !related.has(item)), id];
}

/** The ids that a selected row above them covers. */
function coveredIds(tree: readonly AccountNode[], selected: readonly string[]): Set<string> {
  return new Set(selected.flatMap((id) => {
    const node = findNode(tree, id);
    return node ? idsBelow(node) : [];
  }));
}

/** Variant A: the rows as a flat list. A group is a group label; a row shows its path. */
function selectableOptions(tree: readonly AccountNode[], selected: readonly string[]): EuiSelectableOption[] {
  const options: EuiSelectableOption[] = [];
  const add = (node: AccountNode, path: string[]) => {
    const names = [...path, node.name];
    options.push({
      key: node.id,
      label: names.join(' › '),
      checked: selected.includes(node.id) ? 'on' : undefined,
      prepend: node.tokenType ? <AccountToken type={node.tokenType} inUnits={node.units.length > 0} closed={node.closed} /> : undefined,
    });
    node.children.forEach((child) => add(child, names));
  };
  for (const group of tree) {
    options.push({ label: group.name, isGroupLabel: true });
    group.children.forEach((child) => add(child, []));
  }
  return options;
}

/** Variants B and C: the rows of the tree with a check icon for a selected row (CR-4). */
function pickerRows(nodes: readonly AccountNode[], selected: readonly string[], covered: ReadonlySet<string>): TreeTableRow[] {
  return nodes.map((node) => {
    const isOn = selected.includes(node.id);
    const isCovered = covered.has(node.id);
    return {
      id: node.id,
      name: node.name,
      amount: node.amount,
      amountNote: node.units.length > 0 ? node.units.map((unit) => formatUnits(unit.amount, unit.currency)).join(', ') : undefined,
      token: (
        <EuiFlexGroup gutterSize="xs" alignItems="center" responsive={false}>
          <EuiFlexItem grow={false}>
            <EuiIcon
              type={isOn || isCovered ? 'check' : 'empty'}
              color={isOn ? 'primary' : 'subdued'}
              title={isOn ? 'Ausgewählt' : isCovered ? 'Mit der Zeile darüber ausgewählt' : undefined}
              aria-hidden={isOn || isCovered ? undefined : true}
            />
          </EuiFlexItem>
          {node.tokenType && (
            <EuiFlexItem grow={false}>
              <AccountToken type={node.tokenType} inUnits={node.units.length > 0} closed={node.closed} />
            </EuiFlexItem>
          )}
        </EuiFlexGroup>
      ),
      badge: node.closed ? 'Geschlossen' : undefined,
      children: node.children.length > 0 ? pickerRows(node.children, selected, covered) : undefined,
    };
  });
}

interface PickerProps {
  tree: readonly AccountNode[];
  selected: readonly string[];
  onChange: (ids: string[]) => void;
}

/** The tree of the accounts with the balances. A click or Enter on a row selects it. */
function AccountTreePicker({ tree, selected, onChange }: PickerProps) {
  const [showClosed, setShowClosed] = useState(false);
  const shown = useMemo(() => shownTree(tree, showClosed), [tree, showClosed]);
  const rows = useMemo(() => pickerRows(shown, selected, coveredIds(tree, selected)), [shown, selected, tree]);
  const count = countRows(shown);
  return (
    <>
      {hasClosed(tree) && (
        <>
          <EuiSwitch compressed label={SHOW_CLOSED} checked={showClosed} onChange={(event) => setShowClosed(event.target.checked)} />
          <EuiSpacer size="m" />
        </>
      )}
      <TreeTable
        rows={rows}
        texts={{
          label: 'Konten und Kategorien',
          nameColumn: 'Konto',
          amountColumn: 'Saldo',
          count: `${formatCount(count)} Konten und Kategorien, ${formatCount(selected.length)} ausgewählt`,
          collapse: (name) => `${name} zuklappen`,
          expand: (name) => `${name} aufklappen`,
          empty: { title: 'Keine offenen Konten', body: 'Schalte „Geschlossene Konten anzeigen“ ein.' },
        }}
        onSelect={(row) => onChange(toggleAccount(tree, selected, row.id))}
      />
    </>
  );
}

export interface AccountFilterProps extends PickerProps {
  variant: FilterVariant;
  /** Variant C: the flyout is open. The page keeps the state: one flyout shows next to the list. */
  isFlyoutOpen: boolean;
  onFlyoutChange: (open: boolean) => void;
}

/** The filter button "Konto" for the filter group of the toolbar. */
export function AccountFilter({ variant, tree, selected, onChange, isFlyoutOpen, onFlyoutChange }: AccountFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const total = countRows(tree);
  const open = variant === 'C' ? isFlyoutOpen : isOpen;
  const button = (
    <EuiFilterButton
      iconType="chevronSingleDown"
      iconSide="right"
      onClick={() => (variant === 'C' ? onFlyoutChange(!isFlyoutOpen) : setIsOpen(!isOpen))}
      isSelected={open}
      numFilters={total}
      hasActiveFilters={selected.length > 0}
      numActiveFilters={selected.length}
    >
      {FILTER_LABEL}
    </EuiFilterButton>
  );
  if (variant === 'C') return button;

  const reset = (
    <EuiPopoverFooter paddingSize="s">
      <EuiButtonEmpty size="s" flush="left" isDisabled={selected.length === 0} onClick={() => onChange([])}>
        {RESET_ACCOUNTS}
      </EuiButtonEmpty>
    </EuiPopoverFooter>
  );

  if (variant === 'A') {
    return (
      <EuiPopover isOpen={isOpen} closePopover={() => setIsOpen(false)} panelPaddingSize="none" button={button}>
        <EuiSelectable
          aria-label={FILTER_LABEL}
          height={352}
          searchable
          searchProps={{ placeholder: 'Konten durchsuchen', compressed: true }}
          options={selectableOptions(tree, selected)}
          onChange={(options) => {
            const ids = options.filter((option) => option.checked === 'on').map((option) => String(option.key));
            // A new row removes the selected rows below it and above it (Q4).
            const added = ids.find((id) => !selected.includes(id));
            onChange(added === undefined ? ids : toggleAccount(tree, selected, added));
          }}
        >
          {(list, search) => (
            <div style={{ inlineSize: '24em' }} /* ui-standard-ignore: IM-2 a: the EuiSelectable page sets a width on the element around the list in a popover */>
              {search}
              {list}
            </div>
          )}
        </EuiSelectable>
        {reset}
      </EuiPopover>
    );
  }

  return (
    <EuiPopover isOpen={isOpen} closePopover={() => setIsOpen(false)} panelPaddingSize="s" button={button}>
      <div style={{ inlineSize: '28em', maxBlockSize: '50vh', overflowY: 'auto' }} /* ui-standard-ignore: IM-2 c: the tree with the balances needs 28em in the popover */>
        <AccountTreePicker tree={tree} selected={selected} onChange={onChange} />
      </div>
      {reset}
    </EuiPopover>
  );
}

export interface AccountFlyoutProps extends PickerProps {
  onClose: () => void;
}

/** Variant C: the tree in a push flyout. It stays open while the end user reads the entries. */
export function AccountFlyout({ tree, selected, onChange, onClose }: AccountFlyoutProps) {
  const titleId = useGeneratedHtmlId();
  return (
    <EuiFlyout type="push" size="s" ownFocus={false} onClose={onClose} aria-labelledby={titleId}>
      <EuiFlyoutHeader hasBorder>
        <EuiTitle size="s">
          <h2 id={titleId}>Konten auswählen</h2>
        </EuiTitle>
        <EuiSpacer size="s" />
        <EuiText size="s" color="subdued">
          <p>Das Diagramm und die Einträge zeigen die ausgewählten Konten und Kategorien.</p>
        </EuiText>
        <EuiButtonEmpty size="s" flush="left" isDisabled={selected.length === 0} onClick={() => onChange([])}>
          {RESET_ACCOUNTS}
        </EuiButtonEmpty>
      </EuiFlyoutHeader>
      <EuiFlyoutBody>
        <AccountTreePicker tree={tree} selected={selected} onChange={onChange} />
      </EuiFlyoutBody>
    </EuiFlyout>
  );
}
