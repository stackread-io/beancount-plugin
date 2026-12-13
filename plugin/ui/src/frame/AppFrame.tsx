// AppFrame: the frame of each page (pattern PT-11).
// EUI pages (read December 2026, CR-15, IM-1):
//   components/templates/page-template/ and its guidelines tab
//   components/navigation/side-nav/
//   components/layout/header/
//   components/navigation/breadcrumbs/
//   components/templates/sitewide-search/
// Rules: PG-2 (one row of breadcrumbs, the last item is not a link), CR-4 (the current link is
// bold, underlined and has aria-current="page", not only a color), CR-2 (names of controls),
// PG-12 (keyboard), AP-15 and B-7 (only theme tokens, no fixed colors or spacing), E-16 (the
// error banner of the app is at the top of the page, above the page header: `banner`).
// Decisions of spec #41, Q11: two EuiHeader rows, no footer, no hamburger menu.

import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  EuiHeader,
  EuiHeaderBreadcrumbs,
  EuiHeaderLink,
  EuiHeaderLinks,
  EuiHeaderSection,
  EuiHeaderSectionItemButton,
  EuiIcon,
  EuiHeaderSectionItem,
  EuiPageTemplate,
  EuiSelectableTemplateSitewide,
  EuiSideNav,
  type EuiBreadcrumb,
  type EuiSelectableTemplateSitewideOption,
  type EuiSideNavItemType,
} from '@elastic/eui';
import { menuLinks, type Crumb, type MenuConfig, type PageLink } from './menu';

export interface AppFrameProps {
  /** The side menu: heading, groups and links. */
  menu: MenuConfig;
  /** The hash of the current page, for example "#rahmen". It selects the link in the menu. */
  currentHash: string;
  /** The breadcrumbs of the current page. The last item is the current page. */
  breadcrumbs: Crumb[];
  /** The target of the logo. */
  homeHash: string;
  /** One optional link on the right side of header row 2. */
  pageLink?: PageLink;
  /** Called with the hash of a page that the user selects in the sitewide search. */
  onNavigate?: (hash: string) => void;
  /**
   * One optional banner at the top of the page, above the page header: the error banner of the
   * app (E-16). Give an EuiPageTemplate.Section element, or nothing.
   */
  banner?: ReactNode;
  /** The page: EuiPageTemplate.Header and EuiPageTemplate.Section elements. */
  children: ReactNode;
}

// The key of each option is the hash of its page.
type SearchOption = EuiSelectableTemplateSitewideOption;

export function AppFrame({
  menu,
  currentHash,
  breadcrumbs,
  homeHash,
  pageLink,
  onNavigate = (hash) => {
    window.location.hash = hash;
  },
  banner,
  children,
}: AppFrameProps) {
  const [isSideNavOpenOnMobile, setIsSideNavOpenOnMobile] = useState(false);
  // The search text is controlled, so a selected page clears it.
  const [searchValue, setSearchValue] = useState('');
  const searchInput = useRef<HTMLInputElement | null>(null);

  // Group titles have no href and no onClick, so EuiSideNav renders them as text, not as a link.
  const sideNavItems: Array<EuiSideNavItemType<unknown>> = useMemo(
    () =>
      menu.groups.map((group) => ({
        id: `group-${group.title}`,
        name: group.title,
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

  const searchOptions: SearchOption[] = useMemo(
    () =>
      menuLinks(menu).map((link) => ({
        key: link.hash,
        label: link.label,
        meta: [{ text: link.group }],
      })),
    [menu],
  );

  // PG-2: only the items before the current page are links.
  const crumbs: EuiBreadcrumb[] = breadcrumbs.map((crumb, index) => {
    const isLast = index === breadcrumbs.length - 1;
    return isLast || !crumb.hash ? { text: crumb.label } : { text: crumb.label, href: crumb.hash };
  });

  return (
    <>
      <EuiHeader theme="dark" position="fixed">
        <EuiHeaderSection>
          <EuiHeaderSectionItem>
            {/* EuiHeaderLogo shows only the Elastic logo in EUI 124, so the logo is a header link. */}
            <EuiHeaderLink iconType="documents" href={homeHash}>
              Beancount
            </EuiHeaderLink>
          </EuiHeaderSectionItem>
        </EuiHeaderSection>
        <EuiHeaderSection grow>
          <EuiHeaderSectionItem>
            <EuiSelectableTemplateSitewide
              options={searchOptions}
              searchProps={{
                value: searchValue,
                inputRef: (input: HTMLInputElement | null) => {
                  searchInput.current = input;
                },
                onChange: (value: string) => setSearchValue(value),
                placeholder: 'Seiten durchsuchen',
                'aria-label': 'Seiten durchsuchen',
                compressed: true,
              }}
              // Small screens: a search button opens the search in a popover (sitewide-search page).
              popoverButton={
                <EuiHeaderSectionItemButton aria-label="Seiten durchsuchen">
                  <EuiIcon type="search" size="m" />
                </EuiHeaderSectionItemButton>
              }
              popoverButtonBreakpoints={['xs', 's']}
              noMatchesMessage="Keine Seite gefunden"
              emptyMessage="Keine Seiten"
              onChange={(options) => {
                const selected = options.find((option) => option.checked === 'on');
                if (selected?.key) {
                  setSearchValue('');
                  // The popover of the search closes when the field loses the focus.
                  searchInput.current?.blur();
                  onNavigate(selected.key);
                }
              }}
            />
          </EuiHeaderSectionItem>
        </EuiHeaderSection>
      </EuiHeader>
      <EuiHeader position="fixed">
        <EuiHeaderSection grow>
          <EuiHeaderSectionItem>
            <EuiHeaderBreadcrumbs aria-label="Seitenpfad" breadcrumbs={crumbs} />
          </EuiHeaderSectionItem>
        </EuiHeaderSection>
        {pageLink && (
          <EuiHeaderSection side="right">
            <EuiHeaderSectionItem>
              {/* popoverBreakpoints="none": no menu button (spec #41, Q11). */}
              <EuiHeaderLinks popoverBreakpoints="none" aria-label="Seitenlink">
                <EuiHeaderLink href={pageLink.href}>{pageLink.label}</EuiHeaderLink>
              </EuiHeaderLinks>
            </EuiHeaderSectionItem>
          </EuiHeaderSection>
        )}
      </EuiHeader>
      <EuiPageTemplate restrictWidth={false}>
        <EuiPageTemplate.Sidebar sticky>
          <EuiSideNav
            heading={menu.heading}
            mobileTitle="Menü öffnen"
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
