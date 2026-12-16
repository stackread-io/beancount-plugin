// DetailFlyout: the details of one item of a list, next to the list (pattern PT-8).
// EUI pages (read December 2026, CR-15, IM-1):
//   components/containers/flyout/ (type="push": the list stays visible and usable; aria-labelledby
//     with the id of the title; EuiFlyoutHeader, EuiFlyoutBody and EuiFlyoutFooter; a push flyout
//     does not close on Escape, does not move the focus into itself and returns the focus only to
//     its trigger, so this component does these three things itself; focusTrapProps.returnFocus
//     gives the focus back to the row; below the breakpoint "l" the flyout is an overlay)
//   components/containers/tabs/ (EuiTabs size "m", bottomBorder={false} under a flyout header
//     with a border; each tab with id and aria-controls, the content as its tabpanel; no href:
//     the page writes the selected tab into the hash with onTabChange, PG-3)
//   components/containers/accordion/ (one EuiAccordion for each related section, with an id and
//     buttonContent, EuiSpacer between the sections; initialIsOpen opens a section when it is
//     first rendered; EuiAccordion sets the height of the content from its own measurement)
//   components/display/description-list/ (key facts in a row; the field table as type "column")
//   components/display/health/, components/display/badge/ (status and value tokens)
// Rules: H-11 (push flyout), PG-3 and BU-6 (tabs, 6 at maximum, medium size), BU-5 (4 key facts
// at maximum), PG-11, CR-4 and HS-7 (status as a dot with a text, severity colors of the theme),
// CR-8, S-9 and BU-4 (one primary action at the right end of the footer), CR-2 (labels with a verb
// and a noun), PG-12 (keyboard, Escape, the focus goes back to the row), F-13 (the caller formats
// each value with format.ts).
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { css } from '@emotion/css'; // ui-standard-ignore: IM-2 b: EUI 124 EuiAccordion loses its ResizeObserver under React 18 StrictMode
import {
  EuiAccordion,
  EuiBadge,
  EuiButton,
  EuiButtonEmpty,
  EuiDescriptionList,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFlyout,
  EuiFlyoutBody,
  EuiFlyoutFooter,
  EuiFlyoutHeader,
  EuiHealth,
  EuiPanel,
  EuiSpacer,
  EuiTab,
  EuiTabs,
  EuiText,
  EuiTitle,
  keys,
  useEuiTheme,
} from '@elastic/eui';
import { SEVERITY_TOKEN } from '../list/columns';
import type { ActionResult, HeaderAction, Severity } from '../list/types';

/** The maximum of key facts in the row, the status included (BU-5). */
export const MAX_KEY_FACTS = 4;
/** The maximum of tabs, the tab "Übersicht" included (BU-6). */
export const MAX_DETAIL_TABS = 6;
/** The id of the first tab. */
export const DETAIL_OVERVIEW_TAB_ID = 'uebersicht';
/** The accessible name of the close button (CR-2). */
export const CLOSE_DETAILS_LABEL = 'Details schließen';

/** One key fact or one field. The caller formats the value with format.ts (F-13). */
export interface DetailFact {
  title: string;
  description: NonNullable<ReactNode>;
}

/** The status of the item: always a text with the severity color (PG-11, CR-4). */
export interface DetailStatus {
  /** The title of the fact. The default is "Status". */
  title?: string;
  label: string;
  severity: Severity;
}

/**
 * One part of the reason sentence. A string is plain text. `{ value }` is a value token: a box
 * that a screen reader reads as plain text. Put the spaces into the strings.
 */
export type ReasonPart = string | { value: string };

/** One collapsible section with related content, for example related transactions. */
export interface RelatedSection {
  id: string;
  /** The title with the count: "5 weitere Buchungen bei Supermarkt Nord". */
  title: string;
  content: ReactNode;
  /** Opens the section when the flyout opens. Open the first section that has entries (PT-8). */
  initialIsOpen?: boolean;
}

// EuiAccordion measures its content with EuiResizeObserver and sets the result as the block size
// of the content wrapper, in its style attribute. Under StrictMode of React 18 (src/mount.tsx,
// only in `npm run dev`), EUI 124 disconnects this observer in the second run of the effects and
// does not connect it again. The measurement then stays 0, and an open section shows no content.
// This rule gives an open section the height of its content without the measurement of EUI. A
// closed section keeps the block size 0 of EUI. The opacity still changes with a transition; the
// height changes at once.
export const relatedSectionClass = /* ui-standard-ignore: IM-2 b: EUI 124 EuiAccordion loses its ResizeObserver under React 18 StrictMode */ css`
  &.euiAccordion-isOpen > .euiAccordion__childWrapper {
    block-size: auto !important;
  }
`;

/** The content of the tab "Übersicht", from top to bottom. */
export interface DetailOverview {
  status?: DetailStatus;
  /** The key facts after the status. 4 key facts at maximum, the status included (BU-5). */
  keyFacts?: DetailFact[];
  /** The reason sentence, for example why the account is set. */
  reason?: { title: string; parts: ReasonPart[] };
  /** The field table. */
  fields?: { title: string; items: DetailFact[] };
  related?: { title: string; sections: RelatedSection[] };
}

/** One more tab after the tab "Übersicht". */
export interface DetailTab {
  id: string;
  label: string;
  content: ReactNode;
}

export interface DetailFlyoutProps {
  /** The id of the item. A new id opens the tab "Übersicht" and puts the focus on the title. */
  itemId: string;
  /** The title: the name of the item, for example the payee. */
  title: string;
  /** The subtitle, for example the date, formatted with format.ts (F-8). */
  subtitle?: string;
  /** Actions in the header as empty buttons, for example "Regeln anzeigen". */
  headerActions?: Array<{ label: string; href?: string; onClick?: () => void }>;
  overview: DetailOverview;
  /** More tabs after "Übersicht". 6 tabs at maximum in all (BU-6). */
  tabs?: DetailTab[];
  /** The label of the first tab. */
  overviewLabel?: string;
  /**
   * The id of the selected tab, from the URL hash (PG-3). Give it with `onTabChange`. Without
   * both, the flyout keeps the tab itself and a new item opens "Übersicht".
   */
  selectedTabId?: string;
  /** Called with the id of the tab that the user selects, to write it into the hash (PG-3). */
  onTabChange?: (tabId: string) => void;
  /** The one primary action, at the right end of the footer (CR-8, S-9). */
  primaryAction?: HeaderAction;
  /** Shows the result of the primary action, for example in a toast (ST-6). */
  onResult?: (result: ActionResult | void) => void;
  /** Called by the close button and by Escape. */
  onClose: () => void;
  /**
   * The element that gets the focus after the flyout closes, for example the link of the row
   * (PG-12). Without it, EUI gives the focus back to the element that had it before.
   */
  returnFocusTo?: () => HTMLElement | null;
}

/** A value token: a box in the sentence, plain text for a screen reader. */
function ValueToken({ value }: { value: string }) {
  // EuiBadge renders a span with the text; the title attribute repeats the text for a cut value.
  return (
    <EuiBadge color="hollow" title={value}>
      {value}
    </EuiBadge>
  );
}

export function ReasonSentence({ parts }: { parts: ReasonPart[] }) {
  return (
    <EuiText size="s">
      <p>
        {parts.map((part, index) =>
          typeof part === 'string' ? part : <ValueToken key={index} value={part.value} />,
        )}
      </p>
    </EuiText>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <EuiTitle size="xxs">
      <h3>{children}</h3>
    </EuiTitle>
  );
}

function Overview({ overview }: { overview: DetailOverview }) {
  const { euiTheme } = useEuiTheme();
  const { status, keyFacts = [], reason, fields, related } = overview;
  const facts: DetailFact[] = [];
  if (status) {
    facts.push({
      title: status.title ?? 'Status',
      description: (
        <EuiHealth color={euiTheme.colors[SEVERITY_TOKEN[status.severity]]} textSize="s">
          {status.label}
        </EuiHealth>
      ),
    });
  }
  facts.push(...keyFacts);

  return (
    <>
      {facts.length > 0 && (
        <EuiPanel hasBorder paddingSize="m">
          <EuiFlexGroup gutterSize="m" wrap responsive={false}>
            {facts.map((fact) => (
              <EuiFlexItem key={fact.title} style={{ minWidth: '8em' }} /* ui-standard-ignore: IM-2 c: a key fact with its title needs 8em, EuiFlexGrid has no minimum width */>
                <EuiDescriptionList compressed listItems={[fact]} />
              </EuiFlexItem>
            ))}
          </EuiFlexGroup>
        </EuiPanel>
      )}
      {reason && (
        <>
          <EuiSpacer size="l" />
          <section aria-label={reason.title}>
            <SectionTitle>{reason.title}</SectionTitle>
            <EuiSpacer size="s" />
            <ReasonSentence parts={reason.parts} />
          </section>
        </>
      )}
      {fields && fields.items.length > 0 && (
        <>
          <EuiSpacer size="l" />
          <SectionTitle>{fields.title}</SectionTitle>
          <EuiSpacer size="s" />
          <EuiDescriptionList
            type="column"
            compressed
            columnWidths={[1, 2]}
            rowGutterSize="s"
            listItems={fields.items}
          />
        </>
      )}
      {related && related.sections.length > 0 && (
        <>
          <EuiSpacer size="l" />
          <SectionTitle>{related.title}</SectionTitle>
          {related.sections.map((section) => (
            <div key={section.id}>
              <EuiSpacer size="s" />
              <EuiAccordion
                id={section.id}
                className={relatedSectionClass} // ui-standard-ignore: IM-2 b: EUI 124 EuiAccordion loses its ResizeObserver under React 18 StrictMode
                buttonContent={section.title}
                initialIsOpen={section.initialIsOpen}
                paddingSize="s"
                borders="horizontal"
                buttonProps={{ paddingSize: 's' }}
              >
                {section.content}
              </EuiAccordion>
            </div>
          ))}
        </>
      )}
    </>
  );
}

export function DetailFlyout({
  itemId,
  title,
  subtitle,
  headerActions = [],
  overview,
  tabs = [],
  overviewLabel = 'Übersicht',
  selectedTabId,
  onTabChange,
  primaryAction,
  onResult,
  onClose,
  returnFocusTo,
}: DetailFlyoutProps) {
  // BU-5 and BU-6 are limits of the pattern. A wrong configuration is a programming error.
  const factCount = (overview.status ? 1 : 0) + (overview.keyFacts?.length ?? 0);
  if (factCount > MAX_KEY_FACTS) {
    throw new Error(`DetailFlyout shows ${MAX_KEY_FACTS} key facts at maximum (BU-5), got ${factCount}.`);
  }
  if (tabs.length + 1 > MAX_DETAIL_TABS) {
    throw new Error(`DetailFlyout shows ${MAX_DETAIL_TABS} tabs at maximum (BU-6), got ${tabs.length + 1}.`);
  }

  const baseId = useId();
  const titleId = `${baseId}-title`;
  const panelId = `${baseId}-panel`;
  const tabId = (id: string) => `${baseId}-tab-${id}`;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [ownTab, setOwnTab] = useState(DETAIL_OVERVIEW_TAB_ID);
  const isControlled = onTabChange !== undefined;
  const allTabs = [{ id: DETAIL_OVERVIEW_TAB_ID, label: overviewLabel }, ...tabs];
  const wanted = isControlled ? selectedTabId ?? DETAIL_OVERVIEW_TAB_ID : ownTab;
  const selectedTab = allTabs.some((tab) => tab.id === wanted) ? wanted : DETAIL_OVERVIEW_TAB_ID;
  const extraTab = tabs.find((tab) => tab.id === selectedTab);
  const selectTab = (id: string) => (isControlled ? onTabChange(id) : setOwnTab(id));

  // One close for one Escape or click: below the breakpoint "l" the flyout is an overlay, and
  // then EUI also closes it on Escape.
  const closedRef = useRef(false);
  const latestOnClose = useRef(onClose);
  latestOnClose.current = onClose;
  const close = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    latestOnClose.current();
  }, []);

  // A push flyout does not move the focus into itself (flyout page). Put it on the title, so that
  // a screen reader reads the item and Tab goes on in the flyout. A new item opens "Übersicht".
  useEffect(() => {
    closedRef.current = false;
    setOwnTab(DETAIL_OVERVIEW_TAB_ID);
    titleRef.current?.focus();
  }, [itemId]);

  // A push flyout does not close on Escape (flyout page). Escape closes it when the focus is in
  // the flyout or nowhere; Escape in the list stays with the list, for example a filter popover.
  const flyoutRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== keys.ESCAPE || event.defaultPrevented) return;
      const active = document.activeElement;
      const inFlyout = active instanceof Node && flyoutRef.current?.contains(active);
      if (inFlyout || !active || active === document.body) {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [close]);

  return (
    <EuiFlyout
      ref={flyoutRef}
      type="push"
      size="s"
      ownFocus={false}
      onClose={close}
      aria-labelledby={titleId}
      closeButtonProps={{ 'aria-label': CLOSE_DETAILS_LABEL }}
      focusTrapProps={{
        returnFocus: () => {
          const target = returnFocusTo?.();
          if (target) {
            target.focus();
            return false;
          }
          return true;
        },
      }}
    >
      <EuiFlyoutHeader hasBorder>
        <EuiTitle size="s">
          <h2 id={titleId} ref={titleRef} tabIndex={-1}>
            {title}
          </h2>
        </EuiTitle>
        {subtitle && (
          <EuiText size="s" color="subdued">
            <p>{subtitle}</p>
          </EuiText>
        )}
        {headerActions.length > 0 && (
          <>
            <EuiSpacer size="s" />
            <EuiFlexGroup gutterSize="s" responsive={false} wrap>
              {headerActions.map((action) => (
                <EuiFlexItem grow={false} key={action.label}>
                  <EuiButtonEmpty size="s" flush="left" href={action.href} onClick={action.onClick}>
                    {action.label}
                  </EuiButtonEmpty>
                </EuiFlexItem>
              ))}
            </EuiFlexGroup>
          </>
        )}
        <EuiSpacer size="s" />
        <EuiTabs size="m" bottomBorder={false}>
          {allTabs.map((tab) => (
            <EuiTab
              key={tab.id}
              id={tabId(tab.id)}
              aria-controls={panelId}
              isSelected={tab.id === selectedTab}
              onClick={() => selectTab(tab.id)}
            >
              {tab.label}
            </EuiTab>
          ))}
        </EuiTabs>
      </EuiFlyoutHeader>
      <EuiFlyoutBody>
        <div role="tabpanel" id={panelId} aria-labelledby={tabId(selectedTab)}>
          {extraTab ? extraTab.content : <Overview overview={overview} />}
        </div>
      </EuiFlyoutBody>
      {primaryAction && (
        <EuiFlyoutFooter>
          <EuiFlexGroup justifyContent="flexEnd" responsive={false}>
            <EuiFlexItem grow={false}>
              <EuiButton fill iconType={primaryAction.iconType} onClick={() => onResult?.(primaryAction.onClick())}>
                {primaryAction.label}
              </EuiButton>
            </EuiFlexItem>
          </EuiFlexGroup>
        </EuiFlyoutFooter>
      )}
    </EuiFlyout>
  );
}
