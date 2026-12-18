// SyntaxHelp: the reference of the search syntax of one list, in a pushed flyout next to the list
// (pattern PT-10, ADR 0009, spec #81 Q6), and `SyntaxHelpButton`, the button under the search
// field that opens it (spec #132 V31).
// EUI pages (read December 2026, CR-15, IM-1):
//   components/containers/flyout/ (EuiFlyout with type="push", size="s", ownFocus={false} and
//     aria-labelledby with the id of the title; EuiFlyoutHeader, EuiFlyoutBody; a push flyout has
//     no focus trap, no Escape, no dialog role and does not move the focus into itself;
//     focusTrapProps.returnFocus sets the element that gets the focus after the close; below the
//     breakpoint "l" the flyout is an overlay; `resizable` with `minWidth` and `maxWidth` in
//     pixels: the user drags the handle or moves it with the arrow keys)
//   components/display/description-list/ (listItems, type="column", columnWidths, compressed)
//   components/display/code/ (EuiCode: static inline code in a read-only context)
//   getting-started/theming/utilities/typography/ (eui-textNoWrap: code on one line, IM-2)
//   components/display/title/ (EuiTitle with a heading tag), components/display/text/,
//   components/navigation/buttons/button/ (EuiButtonEmpty with iconType, size="xs" and flush:
//     the button under the search field)
// Rules: H-11 (pushed flyout; its `maxWidth` keeps the page behind usable), H-15 and H-24 with the
// exception V31 of spec #132 (no footer: the close button at the upper right and Escape close the
// flyout), H-21 (a documentation icon in the primary color under the field, with link text), H-22
// (the title tells the scope; sections for scanning; code that the end user can find and copy; a
// value with a space is code in quotes), H-28 to H-30 and H-34 (the fields, the operators and the
// formats of the values), BU-11 (3 sections), CR-2 and V-10 ("Suchsyntax schließen"), CR-1 (the
// German name of the resize handle, src/i18n.ts), F-3 (the sign of an expense), F-13 (values
// through src/format.ts).
import { Fragment, useEffect, useId, useRef, type ReactElement, type RefObject } from 'react';
import {
  EuiButtonEmpty,
  EuiCode,
  EuiDescriptionList,
  EuiFlyout,
  EuiFlyoutBody,
  EuiFlyoutHeader,
  EuiSpacer,
  EuiText,
  EuiTitle,
  keys,
} from '@elastic/eui';
import { formatCount, formatWholeAmount } from '../format';
import type { QueryField } from './querySyntax';
import type { ColumnType, SearchSchema } from './types';

/** The name of the close button at the upper right (CR-2, V-10). */
export const CLOSE_SYNTAX_HELP_LABEL = 'Suchsyntax schließen';
/** The text of the button under the search field that opens the syntax reference (H-21, CR-2, A-4). */
export const SYNTAX_HELP_BUTTON = 'Suchsyntax anzeigen';
/** The narrowest width of the flyout in pixels (V31). */
export const SYNTAX_HELP_MIN_WIDTH = 320;
/** The widest width of the flyout in pixels: the page behind stays usable (H-11, review T2 of spec #132). */
export const SYNTAX_HELP_MAX_WIDTH = 640;

/** The operators of the search syntax, each with its meaning (H-29, spec #81). */
const OPERATORS: Array<{ sign: string; meaning: string }> = [
  { sign: ':', meaning: 'enthält' },
  { sign: '=', meaning: 'ist genau' },
  { sign: '>', meaning: 'größer als' },
  { sign: '>=', meaning: 'größer oder gleich' },
  { sign: '<', meaning: 'kleiner als' },
  { sign: '<=', meaning: 'kleiner oder gleich' },
  { sign: '-', meaning: 'nicht, vor einem Feld' },
  { sign: 'ODER', meaning: 'eine der Bedingungen' },
  { sign: '( )', meaning: 'gruppiert Bedingungen' },
  // A value with a space needs quotes: `status:"über budget"` (H-22, review T4 of spec #132).
  { sign: '" "', meaning: 'schließen einen Wert mit Leerzeichen ein' },
];

/** One example of the reference: the search text and what it finds. */
export interface SyntaxExample {
  query: string;
  meaning: string;
}

/** Code that the end user can copy. It stays on one line (spec #81, review R9). */
function code(text: string): ReactElement {
  return <EuiCode className="eui-textNoWrap">{text}</EuiCode>;
}

const quote = (text: string) => `„${text}“`;
const lower = (text: string) => text.toLocaleLowerCase('de');

/** A value as the end user types it: lowercase, in quotes if it has a space ("über budget"). */
function typedValue(label: string): string {
  return /\s/.test(label) ? `"${lower(label)}"` : lower(label);
}
const WORD = /[\p{L}\p{N}]+/u;

function columnType<T>(config: SearchSchema<T>, field: QueryField<T>): ColumnType | undefined {
  return config.columns.find((column) => column.field === field.field)?.type;
}

function columnTitle<T>(config: SearchSchema<T>, field: QueryField<T>): string {
  const column = config.columns.find((candidate) => candidate.field === field.field);
  return column?.name ?? config.filters?.find((filter) => filter.field === field.field)?.label ?? field.name;
}

/**
 * The description of a field in the reference: the full column title when the field has a short
 * name (H-28, spec #247 Q11), then the type and the formats of its values.
 */
function fieldDescription<T>(config: SearchSchema<T>, field: QueryField<T>): ReactElement | string {
  const column = config.columns.find((candidate) => candidate.field === field.field);
  if (!column?.searchName) return fieldFormat(config, field);
  return (
    <>
      {`Spalte ${quote(column.name)}. `}
      {fieldFormat(config, field)}
    </>
  );
}

/** The type of a field and the formats of its values (spec #81 Q4, H-30). */
function fieldFormat<T>(config: SearchSchema<T>, field: QueryField<T>): ReactElement | string {
  const type = columnType(config, field);
  if (type === 'amount') {
    return (
      <>
        Betrag: {code('12,50')} oder {code('1.234,56')}. Eine Ausgabe hat ein Minus vor der Zahl.
      </>
    );
  }
  if (type === 'wholeAmount' || type === 'signedAmount') {
    return (
      <>
        Betrag: {code('120')} oder {code('1.234,56')}.
      </>
    );
  }
  if (field.kind === 'number') {
    return (
      <>
        Zahl: {code('12')} oder {code('12,5')}.
      </>
    );
  }
  if (type === 'month') {
    return (
      <>
        Monat: {code('11.2026')}. Jahr: {code('2026')}.
      </>
    );
  }
  if (field.kind === 'date') {
    return (
      <>
        Tag: {code('01.01.2026')}. Monat: {code('11.2026')}. Jahr: {code('2026')}.
      </>
    );
  }
  if (config.status?.field === field.field) {
    // Each value as code that the end user can copy (H-22, review T4 of spec #132).
    const labels = Object.values(config.status.values).map((value) => value.label);
    return (
      <>
        Status:{' '}
        {labels.map((label, index) => (
          <Fragment key={label}>
            {index > 0 && ', '}
            {code(typedValue(label))}
          </Fragment>
        ))}
        .
      </>
    );
  }
  return type === 'tags' ? 'Schlagwort.' : 'Text.';
}

/**
 * 3 examples or fewer from the fields and the data of the list (H-22, H-34). The example
 * of a text field and the example of a number find the first item of the list. The first example is also the placeholder of the search field
 * (H-20b).
 */
export function syntaxExamples<T>(config: SearchSchema<T>, fields: Array<QueryField<T>>, items: T[]): SyntaxExample[] {
  const first = items[0];
  if (first === undefined) return [];
  const examples: SyntaxExample[] = [];
  const word = (value: unknown): string | undefined => {
    const text = Array.isArray(value) ? String(value[0] ?? '') : String(value ?? '');
    const match = WORD.exec(text);
    return match ? lower(match[0]) : undefined;
  };

  // 1. A text field contains a word.
  const textField = fields.find((field) => columnType(config, field) === 'text' && word(field.valueOf(first)) !== undefined);
  const textWord = textField ? word(textField.valueOf(first)) : undefined;
  if (textField && textWord) {
    examples.push({ query: `${textField.name}:${textWord}`, meaning: `${columnTitle(config, textField)} enthält ${quote(textWord)}.` });
  }

  // 2. A number or an amount, compared with a whole number. An expense has a minus (F-3).
  const numberField = fields.find((field) => field.kind === 'number' && typeof field.valueOf(first) === 'number');
  if (numberField) {
    const exact = numberField.valueOf(first) as number;
    // A whole number toward 0, so that the example finds the first item. "|| 0" removes "-0".
    const value = Math.trunc(exact) || 0;
    const isAmount = ['amount', 'wholeAmount', 'signedAmount'].includes(columnType(config, numberField) ?? '');
    const shown = isAmount ? formatWholeAmount(value) : formatCount(value);
    const [operator, words] = exact < 0 ? ['<=', 'kleiner oder gleich'] : ['>=', 'größer oder gleich'];
    examples.push({
      query: `${numberField.name}${operator}${value}`,
      meaning: `${columnTitle(config, numberField)} ist ${words} ${shown}.`,
    });
  }

  // 3. One of 2 values of the status, or "not" before the text field.
  const statusField = config.status ? fields.find((field) => field.field === config.status?.field) : undefined;
  const statusLabels = statusField
    ? [...new Set(items.map((item) => String(statusField.valueOf(item) ?? '')))].filter((label) => /^[\p{L}\p{N}]+$/u.test(label)).slice(0, 2)
    : [];
  if (statusField && statusLabels.length === 2) {
    const [a, b] = statusLabels.map(lower);
    examples.push({
      query: `${statusField.name}:(${a} ODER ${b})`,
      meaning: `${columnTitle(config, statusField)} enthält ${quote(a)} oder ${quote(b)}.`,
    });
  } else if (textField && textWord) {
    examples.push({ query: `-${textField.name}:${textWord}`, meaning: `${columnTitle(config, textField)} enthält nicht ${quote(textWord)}.` });
  }
  return examples;
}

export interface SyntaxHelpProps<T> {
  config: SearchSchema<T>;
  /** The fields of the search syntax of the list (`queryFields`). */
  fields: Array<QueryField<T>>;
  /** The examples of the list (`syntaxExamples`). */
  examples: SyntaxExample[];
  onClose: () => void;
  /** The link that opened the reference. It gets the focus after the close (H-24). */
  triggerRef: RefObject<HTMLElement>;
}

export function SyntaxHelp<T>({ config, fields, examples, onClose, triggerRef }: SyntaxHelpProps<T>) {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const flyoutRef = useRef<HTMLDivElement | null>(null);
  const latestOnClose = useRef(onClose);
  latestOnClose.current = onClose;

  // A push flyout does not move the focus into itself (flyout page). Put it on the title, so that
  // a screen reader reads the title and Tab goes on in the reference.
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  // A push flyout does not close on Escape (flyout page). Escape closes the reference when the
  // focus is in it, on its link or on no element. Escape in the list stays with the list, for
  // example in a filter popover or in the details of a row.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== keys.ESCAPE || event.defaultPrevented) return;
      const active = document.activeElement;
      const inFlyout = active instanceof Node && flyoutRef.current?.contains(active);
      if (inFlyout || !active || active === document.body || active === triggerRef.current) {
        event.preventDefault();
        latestOnClose.current();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [triggerRef]);

  const searchColumns = config.columns.filter((column) => config.searchFields.includes(column.field)).map((column) => column.name);
  const columnList = new Intl.ListFormat('de', { type: 'conjunction' }).format(searchColumns);

  return (
    <EuiFlyout
      ref={flyoutRef}
      type="push"
      size="s"
      // V31: the user can make the reference wider. `maxWidth` keeps the page behind usable (T2).
      resizable
      minWidth={SYNTAX_HELP_MIN_WIDTH}
      maxWidth={SYNTAX_HELP_MAX_WIDTH}
      ownFocus={false}
      onClose={onClose}
      aria-labelledby={titleId}
      closeButtonProps={{ 'aria-label': CLOSE_SYNTAX_HELP_LABEL }}
      focusTrapProps={{
        returnFocus: () => {
          if (triggerRef.current) {
            triggerRef.current.focus();
            return false;
          }
          return true;
        },
      }}
    >
      <EuiFlyoutHeader hasBorder>
        <EuiTitle size="s">
          <h2 id={titleId} ref={titleRef} tabIndex={-1}>
            {`Suchsyntax der ${config.texts.plural}`}
          </h2>
        </EuiTitle>
      </EuiFlyoutHeader>
      <EuiFlyoutBody>
        <EuiTitle size="xxs">
          <h3>Felder</h3>
        </EuiTitle>
        <EuiSpacer size="s" />
        <EuiDescriptionList
          compressed
          type="column"
          columnWidths={[1, 2]}
          listItems={fields.map((field) => ({ title: code(field.name), description: fieldDescription(config, field) }))}
        />
        {searchColumns.length > 0 && (
          <>
            <EuiSpacer size="s" />
            <EuiText size="s">
              <p>{`Ein Wort ohne Feld sucht in ${columnList}.`}</p>
            </EuiText>
          </>
        )}
        <EuiSpacer size="l" />
        <EuiTitle size="xxs">
          <h3>Operatoren</h3>
        </EuiTitle>
        <EuiSpacer size="s" />
        <EuiDescriptionList
          compressed
          type="column"
          columnWidths={[1, 2]}
          listItems={OPERATORS.map(({ sign, meaning }) => ({ title: code(sign), description: meaning }))}
        />
        {examples.length > 0 && (
          <>
            <EuiSpacer size="l" />
            <EuiTitle size="xxs">
              <h3>Beispiele</h3>
            </EuiTitle>
            <EuiSpacer size="s" />
            <EuiDescriptionList
              compressed
              listItems={examples.map(({ query, meaning }) => ({ title: code(query), description: meaning }))}
            />
          </>
        )}
      </EuiFlyoutBody>
      {/* No footer (V31): the close button at the upper right and Escape close the reference. */}
    </EuiFlyout>
  );
}

export interface SyntaxHelpButtonProps {
  isOpen: boolean;
  onClick: () => void;
  /** The button gets the focus after the close of the reference (H-24). */
  buttonRef: RefObject<HTMLButtonElement>;
}

/**
 * The button "Suchsyntax anzeigen" under the search field, with a space of size `s` (V31, H-21).
 * Put it after the `EuiFormRow` of the field. A click opens and closes the reference.
 */
export function SyntaxHelpButton({ isOpen, onClick, buttonRef }: SyntaxHelpButtonProps) {
  return (
    <>
      <EuiSpacer size="s" />
      <div>
        <EuiButtonEmpty buttonRef={buttonRef} size="xs" iconType="documentation" flush="left" onClick={onClick} aria-expanded={isOpen}>
          {SYNTAX_HELP_BUTTON}
        </EuiButtonEmpty>
      </div>
    </>
  );
}
