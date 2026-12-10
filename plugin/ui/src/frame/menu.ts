// Typed configuration of the side menu and the breadcrumbs of AppFrame (PT-11).
// EUI pages: components/navigation/side-nav/, components/navigation/breadcrumbs/.
// The configuration has no EUI types, so a page describes its menu without EUI imports.

/** One link of the side menu. `hash` is the target in the URL, for example "#rahmen". */
export interface MenuLink {
  label: string;
  hash: string;
}

/**
 * One group of the side menu. The title labels the group and is not a link: do not mix linked
 * and not linked root items (EuiSideNav page, REF-E8).
 */
export interface MenuGroup {
  title: string;
  links: MenuLink[];
}

/** The side menu: a heading and the groups in their order. */
export interface MenuConfig {
  heading: string;
  groups: MenuGroup[];
}

/** One item of the breadcrumbs. The last item is the current page and has no hash (PG-2). */
export interface Crumb {
  label: string;
  hash?: string;
}

/** The optional page link on the right side of header row 2. */
export interface PageLink {
  label: string;
  href: string;
}

/** All links of the menu, in the order of the menu. */
export function menuLinks(menu: MenuConfig): Array<MenuLink & { group: string }> {
  return menu.groups.flatMap((group) =>
    group.links.map((link) => ({ ...link, group: group.title })),
  );
}
