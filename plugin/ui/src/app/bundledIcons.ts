// Icons of the states that show without a server. No EUI component of its own.
// EUI page (read December 2026, CR-15, IM-1): components/display/icons/. EUI loads the file of an
// icon with its own request when the icon shows first. The error banner and the error state show
// when the server gives no answer: the request of their icon fails then, and the icon stays
// empty (spec #71, research P1). `appendIconComponentCache` puts an icon into the bundle.
import { appendIconComponentCache } from '@elastic/eui/es/components/icon/icon';
import { icon as warning } from '@elastic/eui/es/components/icon/assets/warning';

/** The icon of the error banner and of the error state (E-15, E-16). */
export const ERROR_ICON = 'warning';

appendIconComponentCache({ [ERROR_ICON]: warning });
