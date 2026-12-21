// TermsLegend: the link "Begriffe anzeigen" with a popover that lists the definitions of some
// terms (spec #450, Q10 and Q12b).
// EUI pages (read December 2026, CR-15, IM-1):
//   components/containers/popover/ (opened by a click on a focusable element; EuiPopoverTitle;
//     Escape and a click outside close it),
//   components/display/description-list/ (`listItems` with title and description, `compressed`),
//   components/navigation/buttons/button/ (EuiButtonEmpty with `iconType`).
// Rules: H-25 (a text link with a list icon in the primary color), H-26 and Q12b of spec #450 (the
// popover title is the noun "Begriffe"; one term for each row), A-11 (a button that opens a popover
// has no tooltip), V-11 (one link text on each page), IM-2 (custom CSS only with a marker).
import { useState } from 'react';
import { EuiButtonEmpty, EuiDescriptionList, EuiPopover, EuiPopoverTitle } from '@elastic/eui';
import type { Term } from './terms';

/** The text of the link that opens the legend, on each page (V-11). */
export const TERMS_LINK_TEXT = 'Begriffe anzeigen';

/** The title of the popover of the legend (Q12b of spec #450). */
export const TERMS_TITLE = 'Begriffe';

/** The link "Begriffe anzeigen" with its popover: one definition list for some terms. */
export function TermsLegend({ items }: { items: readonly Term[] }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <EuiPopover
      isOpen={isOpen}
      closePopover={() => setIsOpen(false)}
      anchorPosition="downRight"
      button={
        <EuiButtonEmpty size="xs" iconType="list" onClick={() => setIsOpen((open) => !open)}>
          {TERMS_LINK_TEXT}
        </EuiButtonEmpty>
      }
    >
      <EuiPopoverTitle>{TERMS_TITLE}</EuiPopoverTitle>
      <div style={{ maxWidth: '28em' }} /* ui-standard-ignore: IM-2 c: the definitions of the terms wrap at 28em */>
        <EuiDescriptionList
          compressed
          listItems={items.map((item) => ({ title: item.term, description: item.definition }))}
        />
      </div>
    </EuiPopover>
  );
}
