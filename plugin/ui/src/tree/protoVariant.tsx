// PROTOTYPE of spec #452, branch proto/2026-12-20-account-names-one-line. Throwaway code: do not
// copy it into main. The search parameter before the hash selects the variant:
// "http://localhost:5173/?variant=B#konten/kontenplan".
// EUI pages (read December 2026, CR-15): components/containers/bottom-bar/ (EuiBottomBar,
// `position="fixed"`), components/navigation/buttons/button/ (EuiButtonEmpty with `href`).
import { EuiBottomBar, EuiButtonEmpty, EuiFlexGroup, EuiFlexItem, EuiText } from '@elastic/eui';

export type ProtoVariant = '0' | 'A' | 'B' | 'C';

export const PROTO_VARIANTS: ReadonlyArray<{ id: ProtoVariant; label: string }> = [
  { id: '0', label: 'Heute' },
  { id: 'A', label: 'A: Positionen umbrechen' },
  { id: 'B', label: 'B: Gruppe nur in Euro' },
  { id: 'C', label: 'C: Gruppe mit Anzahl' },
];

/** The variant of the address. Without the parameter: "A", the recommended variant. */
export function protoVariant(): ProtoVariant {
  const value = new URLSearchParams(window.location.search).get('variant');
  return PROTO_VARIANTS.some((variant) => variant.id === value) ? (value as ProtoVariant) : 'A';
}

/** The switch bar of the prototype at the lower edge. The production build does not show it. */
export function ProtoSwitch() {
  if (!import.meta.env.DEV) return null;
  const current = protoVariant();
  return (
    <EuiBottomBar position="fixed" paddingSize="s">
      <EuiFlexGroup gutterSize="s" alignItems="center" responsive={false} wrap>
        <EuiFlexItem grow={false}>
          <EuiText size="xs">Prototyp #452:</EuiText>
        </EuiFlexItem>
        {PROTO_VARIANTS.map((variant) => (
          <EuiFlexItem grow={false} key={variant.id}>
            <EuiButtonEmpty
              size="s"
              color={variant.id === current ? 'primary' : 'text'}
              iconType={variant.id === current ? 'check' : undefined}
              href={`${window.location.pathname}?variant=${variant.id}${window.location.hash}`}
            >
              {variant.label}
            </EuiButtonEmpty>
          </EuiFlexItem>
        ))}
      </EuiFlexGroup>
    </EuiBottomBar>
  );
}
