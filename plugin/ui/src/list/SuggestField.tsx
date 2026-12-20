// PROTOTYPE of spec #458 (branch proto/2026-12-20-search-suggestions). Throwaway code: phase B
// writes it again. The search field of a table with a list of suggestions below it.
// EUI pages (read 2026-12-20, CR-15, IM-1):
//   components/containers/popover/, section "Popover attached to input element"
//     (EuiInputPopover: input, isOpen, closePopover, disableFocusTrap, fullWidth; "consumers
//     should provide specific key event handlers")
//   components/forms/search-and-filter/search/ (EuiFieldSearch: inputRef, isClearable, isInvalid)
//   components/forms/selection/selectable/ (EuiSelectableListItem: the row of a list of options)
// Roles and keys: the combobox pattern of the WAI-ARIA APG (CR-14, PG-12). The focus stays in the
// field. Down and Up move the active row, Enter selects it, Escape closes the list.
import { useEffect, useId, useRef, useState } from 'react';
import { EuiFieldSearch, EuiInputPopover, EuiPopoverTitle, EuiSelectableListItem, EuiText } from '@elastic/eui';
import type { QueryField } from './querySyntax';
import { applySuggestion, suggest, type Suggestion } from './suggestions';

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
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [hasFocus, setHasFocus] = useState(false);
  const [isClosed, setIsClosed] = useState(false);
  const [cursor, setCursor] = useState(value.length);
  const [activeIndex, setActive] = useState(-1);
  // The cursor after a selection: set it when the field has the new text.
  const nextCursor = useRef<number | null>(null);

  const suggestions = hasFocus && !isClosed ? suggest(value, Math.min(cursor, value.length), fields, items) : null;
  const rows = suggestions?.rows ?? [];
  const isOpen = rows.length > 0;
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
    inputRef.current.setSelectionRange(nextCursor.current, nextCursor.current);
    setCursor(nextCursor.current);
    nextCursor.current = null;
  }, [value]);

  const select = (row: Suggestion) => {
    if (!suggestions) return;
    const result = applySuggestion(value, suggestions, row);
    if (!result) return;
    nextCursor.current = result.cursor;
    onChange(result.text);
    setIsClosed(false);
  };
  const readCursor = () => setCursor(inputRef.current?.selectionStart ?? value.length);

  return (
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
          aria-activedescendant={isOpen && active >= 0 ? `${listId}-${rows[active].id}` : undefined}
          autoComplete="off"
          onChange={(event) => {
            onChange(event.target.value);
            setCursor(event.target.selectionStart ?? event.target.value.length);
            setIsClosed(false);
          }}
          onFocus={() => {
            setHasFocus(true);
            setIsClosed(false);
          }}
          onBlur={() => setHasFocus(false)}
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
              const step = event.key === 'ArrowDown' ? 1 : -1;
              setActive((current) => (current + step + rows.length + (current < 0 && step < 0 ? 1 : 0)) % rows.length);
            } else if (event.key === 'Enter' && isOpen && active >= 0) {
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
    </EuiInputPopover>
  );
}
