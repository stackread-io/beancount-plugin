// PROTOTYPE of spec #458 (branch proto/2026-12-20-search-suggestions). Throwaway code: phase B
// writes it again. The search field of a table with suggestions below it, in 2 variants:
//   A (default): a flat list for the step at the cursor: fields, then operators, then values.
//   B (`?variant=B` before the hash): a tree of the fields with their operators and values.
// A token shows the type of each row: text, number, date, operator, value.
// EUI pages (read 2026-12-20 and 2026-12-21, CR-15, IM-1):
//   components/containers/popover/, section "Popover attached to input element"
//     (EuiInputPopover: input, isOpen, closePopover, disableFocusTrap, fullWidth; "consumers
//     should provide specific key event handlers")
//   components/forms/search-and-filter/search/ (EuiFieldSearch: inputRef, isClearable, isInvalid)
//   components/forms/selection/selectable/ (EuiSelectableListItem: the row of a list of options)
//   components/navigation/tree-view/, section "Optional styling" (EuiTreeView: items,
//     display="compressed", showExpansionArrows, aria-label; EuiToken with size="xs" as the icon
//     of a node; the tree has its own arrow keys, space and return)
//   components/display/icons/, sections "Tokens" and "Custom tokens" (EuiToken: iconType, size)
// Roles and keys of variant A: the combobox pattern of the WAI-ARIA APG (CR-14, PG-12). The focus
// stays in the field. Down and Up move the active row, Enter selects it, Escape closes the list.
// Variant B: Down moves the focus from the field into the tree. The tree has the keys of EUI.
import { useEffect, useId, useRef, useState } from 'react';
import {
  EuiFieldSearch,
  EuiFlexGroup,
  EuiFlexItem,
  EuiInputPopover,
  EuiPanel,
  EuiPopoverTitle,
  EuiSelectableListItem,
  EuiText,
  EuiToken,
  EuiTreeView,
} from '@elastic/eui';
import type { Node } from '@elastic/eui/src/components/tree_view/tree_view';
import type { QueryField } from './querySyntax';
import { applySuggestion, suggest, suggestTree, type Suggestion, type SuggestionNode, type SuggestionType } from './suggestions';

// The token of each type of row, and its meaning for a screen reader and a tooltip (CR-4: the
// description of the row tells the type too).
const TOKEN: Record<SuggestionType, { icon: string; title: string }> = {
  string: { icon: 'tokenString', title: 'Feld mit Text' },
  number: { icon: 'tokenNumber', title: 'Feld mit Betrag oder Zahl' },
  date: { icon: 'tokenDate', title: 'Feld mit Datum' },
  operator: { icon: 'tokenOperator', title: 'Vergleich' },
  value: { icon: 'tokenKeyword', title: 'Wert' },
};

const variant = () => (new URLSearchParams(window.location.search).get('variant') === 'B' ? 'B' : 'A');

export interface SuggestFieldProps<T> {
  value: string;
  onChange: (text: string) => void;
  fields: Array<QueryField<T>>;
  /** The rows of the table. The values of a text field come from them. */
  items: T[];
  placeholder: string;
  'aria-label': string;
  isInvalid: boolean;
}

export function SuggestField<T>({ value, onChange, fields, items, placeholder, isInvalid, ...rest }: SuggestFieldProps<T>) {
  const listId = useId();
  const isTree = variant() === 'B';
  const inputRef = useRef<HTMLInputElement | null>(null);
  const treeRef = useRef<HTMLDivElement | null>(null);
  const [hasFocus, setHasFocus] = useState(false);
  const [isClosed, setIsClosed] = useState(false);
  const [cursor, setCursor] = useState(value.length);
  const [activeIndex, setActive] = useState(-1);
  // The cursor after a selection: set it when the field has the new text.
  const nextCursor = useRef<number | null>(null);

  const position = Math.min(cursor, value.length);
  const isShown = hasFocus && !isClosed;
  const suggestions = isShown && !isTree ? suggest(value, position, fields, items) : null;
  const tree = isShown && isTree ? suggestTree(value, position, fields, items) : null;
  const rows = suggestions?.rows ?? [];
  const isOpen = isTree ? (tree?.nodes.length ?? 0) > 0 : rows.length > 0;
  // The index of an old list can be after the end of a new list, before the effect sets it again.
  const active = activeIndex < rows.length && rows[activeIndex]?.insert !== undefined ? activeIndex : -1;
  const signature = suggestions ? `${suggestions.title}|${suggestions.from}|${rows.map((row) => row.id).join(',')}` : '';
  // A new list: the first row is active when the end user typed a part of the word.
  useEffect(() => {
    setActive(suggestions?.typed && rows[0]?.insert !== undefined ? 0 : -1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  useEffect(() => {
    if (nextCursor.current === null || !inputRef.current) return;
    inputRef.current.focus();
    inputRef.current.setSelectionRange(nextCursor.current, nextCursor.current);
    setCursor(nextCursor.current);
    nextCursor.current = null;
  }, [value]);

  const write = (from: number, to: number, insert: string) => {
    nextCursor.current = from + insert.length;
    onChange(value.slice(0, from) + insert + value.slice(to));
    setIsClosed(false);
  };
  const select = (row: Suggestion) => {
    if (!suggestions) return;
    const result = applySuggestion(value, suggestions, row);
    if (result) write(suggestions.from, suggestions.to, row.insert!);
  };
  const readCursor = () => setCursor(inputRef.current?.selectionStart ?? value.length);

  const label = (text: string, description: string) => (
    <EuiFlexGroup gutterSize="s" responsive={false} justifyContent="spaceBetween">
      <EuiFlexItem grow={false}>{text}</EuiFlexItem>
      {description !== '' && (
        <EuiFlexItem grow={false}>
          <EuiText size="xs" color="subdued">
            {description}
          </EuiText>
        </EuiFlexItem>
      )}
    </EuiFlexGroup>
  );
  const treeNode = (node: SuggestionNode): Node => ({
    id: node.id,
    label: label(node.text, node.description),
    icon: <EuiToken iconType={TOKEN[node.type].icon} size="xs" title={TOKEN[node.type].title} />,
    children: node.children?.map(treeNode),
    callback: () => {
      if (tree && node.insert !== undefined) write(tree.from, tree.to, node.insert);
      return '';
    },
  });

  return (
    // The focus is in the field or in the tree: the panel stays open. React sends the focus
    // events of the panel to this element.
    <div
      onFocus={() => setHasFocus(true)}
      onBlur={() => {
        // The focus can go from the field into the tree: look where it is after the event.
        window.setTimeout(() => {
          const element = document.activeElement;
          if (element !== inputRef.current && !treeRef.current?.contains(element)) setHasFocus(false);
        }, 0);
      }}
    >
      <EuiInputPopover
        fullWidth
        disableFocusTrap
        isOpen={isOpen}
        closePopover={() => setIsClosed(true)}
        panelPaddingSize="none"
        input={
          <EuiFieldSearch
            fullWidth
            inputRef={(element) => {
              inputRef.current = element;
            }}
            value={value}
            placeholder={placeholder}
            aria-label={rest['aria-label']}
            isInvalid={isInvalid}
            isClearable
            role="combobox"
            aria-expanded={isOpen}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={!isTree && isOpen && active >= 0 ? `${listId}-${rows[active].id}` : undefined}
            autoComplete="off"
            onChange={(event) => {
              onChange(event.target.value);
              setCursor(event.target.selectionStart ?? event.target.value.length);
              setIsClosed(false);
            }}
            onFocus={() => setIsClosed(false)}
            onClick={() => {
              readCursor();
              setIsClosed(false);
            }}
            onKeyUp={(event) => {
              if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) readCursor();
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                if (!isOpen) {
                  setIsClosed(false);
                  return;
                }
                event.preventDefault();
                if (isTree) {
                  // Variant B: the focus goes into the tree. The tree has its own keys.
                  if (event.key === 'ArrowDown') treeRef.current?.querySelector('button')?.focus();
                  return;
                }
                const step = event.key === 'ArrowDown' ? 1 : -1;
                setActive((current) => (current + step + rows.length + (current < 0 && step < 0 ? 1 : 0)) % rows.length);
              } else if (event.key === 'Enter' && !isTree && isOpen && active >= 0) {
                event.preventDefault();
                select(rows[active]);
              } else if (event.key === 'Escape' && isOpen) {
                // Escape closes the list. It does not empty the field.
                event.preventDefault();
                event.stopPropagation();
                setIsClosed(true);
              }
            }}
          />
        }
      >
        {isTree ? (
          <>
            <EuiPopoverTitle paddingSize="s">Felder</EuiPopoverTitle>
            <EuiPanel paddingSize="s" hasShadow={false} panelRef={treeRef} id={listId}>
              <EuiTreeView
                // A new set of fields: the tree starts again, open when one field is left.
                key={tree?.nodes.map((node) => node.id).join(',')}
                items={(tree?.nodes ?? []).map(treeNode)}
                display="compressed"
                showExpansionArrows
                expandByDefault={tree?.nodes.length === 1}
                aria-label="Vorschläge für die Suche"
                onKeyDown={(event) => {
                  if (event.key !== 'Escape') return;
                  event.stopPropagation();
                  inputRef.current?.focus();
                  setIsClosed(true);
                }}
              />
            </EuiPanel>
          </>
        ) : (
          <>
            <EuiPopoverTitle paddingSize="s">{suggestions?.title}</EuiPopoverTitle>
            <ul id={listId} role="listbox" aria-label="Vorschläge für die Suche">
              {rows.map((row, index) => (
                <EuiSelectableListItem
                  key={row.id}
                  id={`${listId}-${row.id}`}
                  role="option"
                  aria-selected={index === active}
                  isFocused={index === active}
                  showIcons={false}
                  disabled={row.insert === undefined}
                  // The focus stays in the field (combobox pattern).
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => select(row)}
                  prepend={<EuiToken iconType={TOKEN[row.type].icon} size="s" title={TOKEN[row.type].title} />}
                  append={
                    row.description === '' ? undefined : (
                      <EuiText size="xs" color="subdued">
                        {row.description}
                      </EuiText>
                    )
                  }
                >
                  {row.text}
                </EuiSelectableListItem>
              ))}
            </ul>
          </>
        )}
      </EuiInputPopover>
    </div>
  );
}
