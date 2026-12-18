// AppFrame: the frame of each page (pattern PT-11, ADR 0010).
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
//   components/navigation/context-menu/ (EuiContextMenuPanel with items inside EuiPopover; the
//   selected item has aria-current="true")
//   components/display/avatar/ (name gives the initials, the accessible label and a tooltip;
//   initials overrides the initials; size="s"; not interactive)
// Rules: PG-2 (no breadcrumbs), CR-4 (the current link has aria-current="page" and the selected
// style, not only a color), CR-2 (names of controls), A-11 (an icon button has a tooltip with its
// name; the button of a popover has none), A-13 and A-4 (a link that leaves the app opens a new tab
// with rel="noreferrer"), L-22 (the slash command in code format inside the sentence), PG-12
// (keyboard), PG-14 (display modes), A-12 (a toggle that names its action), AP-15 and B-7 (only
// theme tokens), V-11 and the glossary ("Haushaltsbuch"), E-16 (the error banner of the app is at
// the top of the page, above the page header: `banner`, ADR 0011).
// Display modes (PG-14): 2 toggles change the color mode and the high contrast mode. The label
// of a toggle names the action, so it has no aria-pressed (A-12, header page: use isSelected only
// when the text does not change between the states). The state comes from useEuiTheme().
// Language control and user menu (spec #131, Q2, Q6): each opens a popover with a context menu
// and has no tooltip (A-11). On a small screen (breakpoints xs and s), the header shows only the
// logo link, the book button and the user menu. The user menu then also has the items of the
// display modes, the language and the two links (spec #131, A3).
// Exception to the side-nav page: no heading. The menu has aria-label="Navigation" (PT-11).

import { useMemo, useState, type ReactNode } from 'react';
import {
  EuiAvatar,
  EuiButtonEmpty,
  EuiCode,
  EuiContextMenuItem,
  EuiContextMenuPanel,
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
  toInitials,
  useEuiTheme,
  useIsWithinBreakpoints,
  type EuiSideNavItemType,
} from '@elastic/eui';
import { useDisplay } from './display';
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
  /** The name of the user in the user menu. Spec #136 gives the name. */
  userName?: string;
  /** The target of "Einstellungen öffnen" in the user menu. */
  settingsHash?: string;
  /**
   * One optional banner at the top of the page, above the page header: the error banner of the
   * app (E-16). Give an EuiPageTemplate.Section element, or nothing.
   */
  banner?: ReactNode;
  /** The page: EuiPageTemplate.Header and EuiPageTemplate.Section elements. */
  children: ReactNode;
}

/** The docs pages and the changelog of the plugin (spec #131, A2). */
export const DOCS_URL = 'https://b0r1sp.github.io/beancount-plugin/';
export const CHANGELOG_URL = 'https://github.com/b0r1sp/beancount-plugin/blob/main/docs/changelog.md';

/** The page "Einstellungen › Allgemein" of the app. */
export const SETTINGS_HASH = '#einstellungen/allgemein';

const BOOKS_TITLE = 'Haushaltsbücher';
const CHANGELOG_LABEL = 'Änderungen ansehen';
const DOCS_LABEL = 'Dokumentation öffnen';
const LANGUAGE_LABEL = 'Sprache wählen';
/** The one language of the app. Spec #12 adds more languages. */
const LANGUAGE_NAME = 'Deutsch (Österreich)';
const USER_MENU_LABEL = 'Benutzermenü öffnen';
const USER_MENU_TITLE = 'Benutzermenü';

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

/** An icon button of the header with a tooltip that repeats its name (A-11). */
function HeaderIconButton({ label, icon, onClick }: { label: string; icon: string; onClick: () => void }) {
  return (
    <EuiHeaderSectionItem>
      <EuiToolTip content={label} disableScreenReaderOutput>
        <EuiHeaderSectionItemButton aria-label={label} onClick={onClick}>
          <EuiIcon type={icon} size="m" aria-hidden="true" />
        </EuiHeaderSectionItemButton>
      </EuiToolTip>
    </EuiHeaderSectionItem>
  );
}

interface DisplayToggle {
  key: string;
  label: string;
  icon: string;
  onClick: () => void;
}

/**
 * The two toggles of the display modes (PG-14): the color mode, then the high contrast mode. Each
 * label names the action of the next click, so a toggle has no aria-pressed (A-12). The icon shows
 * the mode that the click switches on.
 */
function useDisplayToggles(): DisplayToggle[] {
  const { colorMode, highContrastMode } = useEuiTheme();
  const { setColorMode, setHighContrast } = useDisplay();
  const isDark = colorMode === 'DARK';
  // "preferred" comes from the choice of the user or from the system, "forced" only from the system.
  const isHighContrast = highContrastMode !== false;

  return [
    {
      key: 'colorMode',
      label: isDark ? 'Helle Ansicht einschalten' : 'Dunkle Ansicht einschalten',
      icon: isDark ? 'sun' : 'moon',
      onClick: () => setColorMode(isDark ? 'light' : 'dark'),
    },
    {
      key: 'highContrast',
      label: isHighContrast ? 'Hohen Kontrast ausschalten' : 'Hohen Kontrast einschalten',
      icon: 'contrast',
      onClick: () => setHighContrast(!isHighContrast),
    },
  ];
}

/** The props of a popover that opens under a button at the end of the fixed header. */
const headerPopoverProps = {
  anchorPosition: 'downRight',
  panelPaddingSize: 'none',
  // The header is fixed (header page, popover page).
  repositionOnScroll: true,
  // With the default buffer of 16, a popover at the edge of the window opens beside its button.
  buffer: 4,
} as const;

/** The language control: a popover with the languages of the app. The current one is marked. */
function LanguageControl() {
  const { euiTheme } = useEuiTheme();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <EuiHeaderSectionItem>
      <EuiPopover
        aria-label={LANGUAGE_LABEL}
        isOpen={isOpen}
        closePopover={close}
        {...headerPopoverProps}
        button={
          // No tooltip: it moves the anchor of the popover (A-11).
          <EuiHeaderSectionItemButton aria-label={LANGUAGE_LABEL} onClick={() => setIsOpen((open) => !open)}>
            <EuiIcon type="globe" size="m" aria-hidden="true" />
          </EuiHeaderSectionItemButton>
        }
      >
        <EuiContextMenuPanel
          // Without a minimum width, the labels of a short menu wrap. EuiContextMenuPanel 124 has
          // no size or width prop (context-menu page).
          css={{ minInlineSize: `calc(${euiTheme.size.base} * 14)` }} // ui-standard-ignore: IM-2 c: the labels of the language menu wrap without a minimum width
          items={[
            // The check icon and aria-current mark the current language (context-menu page, CR-4).
            <EuiContextMenuItem key="de-AT" icon="check" aria-current="true" onClick={close}>
              {LANGUAGE_NAME}
            </EuiContextMenuItem>,
          ]}
        />
      </EuiPopover>
    </EuiHeaderSectionItem>
  );
}

/**
 * The user menu: the name of the user and the link to the settings. With `isSmall`, it also has
 * the controls that the header of a small screen does not show.
 */
function UserMenu({ userName, settingsHash, isSmall }: { userName: string; settingsHash: string; isSmall: boolean }) {
  const { euiTheme } = useEuiTheme();
  const toggles = useDisplayToggles();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  const smallScreenItems = [
    // The popover stays open: the item shows its new label, as the toggle of the header does.
    ...toggles.map(({ key, label, icon, onClick }) => (
      <EuiContextMenuItem key={key} icon={icon} onClick={onClick}>
        {label}
      </EuiContextMenuItem>
    )),
    <EuiContextMenuItem key="changelog" icon="clock" href={CHANGELOG_URL} target="_blank" rel="noreferrer" onClick={close}>
      {CHANGELOG_LABEL}
    </EuiContextMenuItem>,
    <EuiContextMenuItem key="docs" icon="documentation" href={DOCS_URL} target="_blank" rel="noreferrer" onClick={close}>
      {DOCS_LABEL}
    </EuiContextMenuItem>,
  ];

  return (
    <EuiHeaderSectionItem>
      <EuiPopover
        aria-label={USER_MENU_TITLE}
        isOpen={isOpen}
        closePopover={close}
        {...headerPopoverProps}
        button={
          // No tooltip: it moves the anchor of the popover (A-11).
          <EuiHeaderSectionItemButton aria-label={USER_MENU_LABEL} onClick={() => setIsOpen((open) => !open)}>
            {/* The button has the name. EuiAvatar 124 shows its name in a tooltip of its own
                (avatar.js: EuiToolTip around the avatar when it has a name). A button of a popover
                has no tooltip (A-11), so the avatar gets no name, only the initials of the user. */}
            <EuiAvatar name="" initials={toInitials(userName)} size="s" aria-hidden="true" />
          </EuiHeaderSectionItemButton>
        }
      >
        <EuiPopoverTitle paddingSize="s">{userName}</EuiPopoverTitle>
        <EuiContextMenuPanel
          css={{ minInlineSize: `calc(${euiTheme.size.base} * 16)` }} // ui-standard-ignore: IM-2 c: the labels of the user menu wrap without a minimum width; EuiContextMenuPanel has no width prop
          items={[
            ...(isSmall ? smallScreenItems : []),
            <EuiContextMenuItem key="settings" icon="gear" href={settingsHash} onClick={close}>
              Einstellungen öffnen
            </EuiContextMenuItem>,
          ]}
        />
        {/* The app has one language, so the language is text and not a control (spec #12 adds
            the choice). The text is outside the list with role="menu": a menu holds only items. */}
        {isSmall && (
          <EuiPopoverFooter paddingSize="s">
            <EuiText size="s">Sprache: {LANGUAGE_NAME}</EuiText>
          </EuiPopoverFooter>
        )}
      </EuiPopover>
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
      // The anchor and the button get narrower with the header section: a long name is cut.
      style={{ minInlineSize: 0, maxInlineSize: '100%' }} // ui-standard-ignore: IM-2 e: spec #131, a long book name gets shorter and the user menu stays visible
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
          css={{ maxInlineSize: '100%' }} // ui-standard-ignore: IM-2 e: spec #131, a long book name gets shorter and the user menu stays visible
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
        // In a popover, the selectable page recommends a width on the element of the list.
        css={{ inlineSize: `calc(${euiTheme.size.base} * 18)`, maxInlineSize: '100%' }} // ui-standard-ignore: IM-2 a: components/forms/selection/selectable/, "Width and height": set a width in EuiPopover
      >
        {(list) => list}
      </EuiSelectable>
      <EuiPopoverFooter paddingSize="s">
        <EuiText size="xs" color="subdued" css={{ maxInlineSize: `calc(${euiTheme.size.base} * 17)` }} /* ui-standard-ignore: IM-2 c: the hint wraps inside the width of the book list; EuiText has no width prop */>
          <p>
            Ein neues Haushaltsbuch legst du im Chat mit <EuiCode>/beancount:onboarding</EuiCode> an.
          </p>
        </EuiText>
      </EuiPopoverFooter>
    </EuiPopover>
  );
}

export function AppFrame({
  menu,
  currentHash,
  homeHash,
  bookName,
  userName = 'Benutzer',
  settingsHash = SETTINGS_HASH,
  banner,
  children,
}: AppFrameProps) {
  const { euiTheme } = useEuiTheme();
  const toggles = useDisplayToggles();
  // The 6 controls of the right side do not fit beside the book button below the breakpoint "m".
  const isSmall = useIsWithinBreakpoints(['xs', 's']);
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
        {/* On a small screen, the left section gets narrower and the name of the book gets
            shorter, so the user menu of the right section stays visible. The style prop adds to
            the styles of EUI. A section item has no style prop, and its css prop replaces the
            styles of EUI (EuiHeaderSectionItem 124 spreads the css prop over its own), so the css
            of an item repeats them: position, display and alignItems. It does not repeat the
            minimum width of EUI on a small screen: the book item needs minInlineSize 0. */}
        <EuiHeaderSection style={{ minInlineSize: 0, flexShrink: 1 }} /* ui-standard-ignore: IM-2 e: spec #131, a long book name gets shorter and the user menu stays visible */>
          <EuiHeaderSectionItem
            css={{ position: 'relative', display: 'flex', alignItems: 'center', flexShrink: 0 }} // ui-standard-ignore: IM-2 e: spec #131, the logo keeps its width when the book name gets shorter
          >
            {/* EuiHeaderLogo shows only the Elastic logo in EUI 124, so the logo is a header link.
                The icon stands for the logo until the project has one (spec #131, Q8). */}
            <EuiHeaderLink iconType="documents" href={homeHash}>
              Beancount
            </EuiHeaderLink>
          </EuiHeaderSectionItem>
          <EuiHeaderSectionItem
            css={{ // ui-standard-ignore: IM-2 e: spec #131, the book name gets shorter, with the border and the spacing of a header section item
              position: 'relative',
              borderInlineStart: euiTheme.border.thin,
              marginInlineStart: euiTheme.size.s,
              paddingInlineStart: euiTheme.size.s,
              display: 'flex',
              alignItems: 'center',
              minInlineSize: 0,
              flexShrink: 1,
            }}
          >
            <BookButton bookName={bookName} />
          </EuiHeaderSectionItem>
        </EuiHeaderSection>
        <EuiHeaderSection side="right">
          {!isSmall && (
            <>
              {toggles.map(({ key, ...toggle }) => (
                <HeaderIconButton key={key} {...toggle} />
              ))}
              <LanguageControl />
              <HeaderIconLink label={CHANGELOG_LABEL} icon="clock" href={CHANGELOG_URL} />
              <HeaderIconLink label={DOCS_LABEL} icon="documentation" href={DOCS_URL} />
            </>
          )}
          <UserMenu userName={userName} settingsHash={settingsHash} isSmall={isSmall} />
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
        {banner}
        {children}
      </EuiPageTemplate>
    </>
  );
}
