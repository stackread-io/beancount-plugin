// Typed configuration of the side menu of AppFrame (PT-11).
// EUI page: components/navigation/side-nav/.
// The configuration has no EUI types, so a page describes its menu without EUI imports.

/** One link of the side menu. `hash` is the target in the URL, for example "#rahmen". */
export interface MenuLink {
  label: string;
  hash: string;
}

/**
 * One section of the side menu (PT-11). The type keeps the name "group" of spec #41. The title labels the section and is not a link: do not mix linked
 * and not linked root items (EuiSideNav page, REF-E8).
 */
export interface MenuGroup {
  title: string;
  /** The name of the EUI icon of the section, for example "gear" (PT-11). */
  icon: string;
  links: MenuLink[];
}

/** The side menu: the sections in their order. It has no visible heading (PT-11). */
export interface MenuConfig {
  groups: MenuGroup[];
}

/** All links of the menu, in the order of the menu. */
export function menuLinks(menu: MenuConfig): Array<MenuLink & { group: string }> {
  return menu.groups.flatMap((group) =>
    group.links.map((link) => ({ ...link, group: group.title })),
  );
}
