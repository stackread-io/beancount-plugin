// AppFrame: the frame of each page (pattern PT-11, ADR 0009).
// EUI pages (read December 2026, CR-15, IM-1):
//   components/layout/header/ (EuiHeader with position="fixed" and theme="default";
//   EuiHeaderSectionItemButton for an icon button)
//   components/navigation/side-nav/ (root items with icon and forceOpen; do not mix linked and
//   not linked root items; mobileTitle, toggleOpenOnMobile, isOpenOnMobile)
//   components/templates/page-template/ and its guidelines tab
//   components/containers/popover/ (repositionOnScroll for a fixed anchor; the focus goes back to
//   the button when the popover closes)
//   components/forms/selection/selectable/ (singleSelection="always": one option stays selected)
//   components/display/tooltip/ (disableScreenReaderOutput when the content repeats the name)
//   components/navigation/buttons/button/ (EuiButtonEmpty with iconSide="right")
// Rules: PG-2 (no breadcrumbs), CR-4 (the current link has aria-current="page" and the selected
// style, not only a color), CR-2 (names of controls), A-11 (an icon button has a tooltip with its
// name; the button of a popover has none), A-13 and A-4 (a link that leaves the app opens a new tab
// with rel="noreferrer"), L-22 (the slash command in code format inside the sentence), PG-12
// (keyboard), AP-15 and B-7 (only theme tokens), V-11 and the glossary ("Haushaltsbuch").
// Exception to the side-nav page: no heading. The menu has aria-label="Navigation" (PT-11).

import { useMemo, useState, type ReactNode } from 'react';
import {
  EuiButtonEmpty,
  EuiCode,
  EuiHeader,
  EuiHeaderLink,
  EuiHeaderSection,
  EuiHeaderSectionItem,
  EuiHeaderSectionItemButton,
  EuiIcon,
  EuiPageTemplate,
  EuiPopover,
  EuiPopoverFooter,
  EuiPopoverTitle,
  EuiSelectable,
  EuiSideNav,
  EuiText,
  EuiToolTip,
  useEuiTheme,
  type EuiSideNavItemType,
} from '@elastic/eui';
import type { MenuConfig } from './menu';

export interface AppFrameProps {
  /** The side menu: the sections and their links. */
  menu: MenuConfig;
  /** The hash of the current link of the menu, for example "#rahmen". No link has it: none is current. */
  currentHash: string;
  /** The target of the logo: the start page. */
  homeHash: string;
  /** The name of the open book. The book button shows it. */
  bookName: string;
  /** The page: EuiPageTemplate.Header and EuiPageTemplate.Section elements. */
  children: ReactNode;
}

/** The docs pages and the changelog of the plugin (spec #131, A2). */
export const DOCS_URL = 'https://b0r1sp.github.io/beancount-plugin/';
export const CHANGELOG_URL = 'https://github.com/b0r1sp/beancount-plugin/blob/main/docs/changelog.md';

const BOOKS_TITLE = 'Haushaltsbücher';

/** An icon link of the header that leaves the app (A-11, A-13). */
function HeaderIconLink({ label, icon, href }: { label: string; icon: string; href: string }) {
  return (
    <EuiHeaderSectionItem>
      {/* The tooltip repeats the accessible name, so a screen reader does not read it again. */}
      <EuiToolTip content={label} disableScreenReaderOutput>
        <EuiHeaderSectionItemButton aria-label={label} href={href} target="_blank" rel="noreferrer">
          <EuiIcon type={icon} size="m" aria-hidden="true" />
        </EuiHeaderSectionItemButton>
      </EuiToolTip>
    </EuiHeaderSectionItem>
  );
}

/** The book button and its popover: the list of books and the chat command for a new book. */
function BookButton({ bookName }: { bookName: string }) {
  const { euiTheme } = useEuiTheme();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <EuiPopover
      aria-label={BOOKS_TITLE}
      isOpen={isOpen}
      closePopover={close}
      anchorPosition="downLeft"
      panelPaddingSize="none"
      // The header is fixed (header page, popover page).
      repositionOnScroll
      button={
        // No tooltip: it moves the anchor of the popover (A-11).
        <EuiButtonEmpty
          size="s"
          color="text"
          iconType="chevronSingleDown"
          iconSide="right"
          aria-label={`${bookName}, Haushaltsbuch wechseln`}
          onClick={() => setIsOpen((open) => !open)}
        >
          {bookName}
        </EuiButtonEmpty>
      }
    >
      <EuiPopoverTitle paddingSize="s">{BOOKS_TITLE}</EuiPopoverTitle>
      {/* One book: it stays selected. Spec #37 adds more books and the switch. */}
      <EuiSelectable
        aria-label={BOOKS_TITLE}
        singleSelection="always"
        options={[{ label: bookName, checked: 'on' }]}
        onChange={close}
        // A short list needs no virtual rows; its height follows its options (selectable page).
        listProps={{ bordered: false, isVirtualized: false }}
        css={{ inlineSize: `calc(${euiTheme.size.base} * 18)`, maxInlineSize: '100%' }}
      >
        {(list) => list}
      </EuiSelectable>
      <EuiPopoverFooter paddingSize="s">
        <EuiText size="xs" color="subdued" css={{ maxInlineSize: `calc(${euiTheme.size.base} * 17)` }}>
          <p>
            Ein neues Haushaltsbuch legst du im Chat mit <EuiCode>/beancount:init</EuiCode> an.
          </p>
        </EuiText>
      </EuiPopoverFooter>
    </EuiPopover>
  );
}

export function AppFrame({ menu, currentHash, homeHash, bookName, children }: AppFrameProps) {
  const { euiTheme } = useEuiTheme();
  const [isSideNavOpenOnMobile, setIsSideNavOpenOnMobile] = useState(false);

  // A section has no href and no onClick, so EuiSideNav renders it as text, not as a link.
  // EuiSideNav always shows the items of a root item; forceOpen states it.
  const sideNavItems: Array<EuiSideNavItemType<unknown>> = useMemo(
    () =>
      menu.groups.map((group) => ({
        id: `group-${group.title}`,
        name: group.title,
        icon: <EuiIcon type={group.icon} aria-hidden="true" />,
        forceOpen: true,
        items: group.links.map((link) => {
          const isSelected = link.hash === currentHash;
          return {
            id: link.hash,
            name: link.label,
            href: link.hash,
            isSelected,
            // EuiSideNav passes other item props to the link element.
            'aria-current': isSelected ? ('page' as const) : undefined,
            onClick: () => setIsSideNavOpenOnMobile(false),
          };
        }),
      })),
    [menu, currentHash],
  );

  return (
    <>
      {/* EuiHeader renders a div. The role makes it the banner landmark of the page (PG-12). */}
      <EuiHeader theme="default" position="fixed" role="banner">
        <EuiHeaderSection>
          <EuiHeaderSectionItem>
            {/* EuiHeaderLogo shows only the Elastic logo in EUI 124, so the logo is a header link.
                The icon stands for the logo until the project has one (spec #131, Q8). */}
            <EuiHeaderLink iconType="documents" href={homeHash}>
              Beancount
            </EuiHeaderLink>
          </EuiHeaderSectionItem>
          <EuiHeaderSectionItem
            css={{
              borderInlineStart: euiTheme.border.thin,
              marginInlineStart: euiTheme.size.s,
              paddingInlineStart: euiTheme.size.s,
              display: 'flex',
              alignItems: 'center',
              minInlineSize: 0,
            }}
          >
            <BookButton bookName={bookName} />
          </EuiHeaderSectionItem>
        </EuiHeaderSection>
        <EuiHeaderSection side="right">
          <HeaderIconLink label="Änderungen ansehen" icon="clock" href={CHANGELOG_URL} />
          <HeaderIconLink label="Dokumentation öffnen" icon="documentation" href={DOCS_URL} />
        </EuiHeaderSection>
      </EuiHeader>
      <EuiPageTemplate restrictWidth={false}>
        <EuiPageTemplate.Sidebar sticky>
          <EuiSideNav
            aria-label="Navigation"
            // On a small screen, EuiSideNav names the menu by its mobile button. That name would
            // win over aria-label, so the frame removes it.
            aria-labelledby={undefined}
            mobileTitle={isSideNavOpenOnMobile ? 'Menü schließen' : 'Menü öffnen'}
            toggleOpenOnMobile={() => setIsSideNavOpenOnMobile((open) => !open)}
            isOpenOnMobile={isSideNavOpenOnMobile}
            items={sideNavItems}
          />
        </EuiPageTemplate.Sidebar>
        {children}
      </EuiPageTemplate>
    </>
  );
}
