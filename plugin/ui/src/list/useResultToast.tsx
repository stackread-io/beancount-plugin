// Toast after an action of a list (ST-6, FL-1, BU-8).
// EUI page (read December 2026, CR-15, IM-1): components/display/toast/ (EuiGlobalToastList,
// actionProps.primary, one action, 10 seconds, color "success" for a completed action).
import { useCallback, useState, type ReactElement } from 'react';
import { EuiGlobalToastList, type EuiGlobalToastListToast } from '@elastic/eui';
import type { ActionResult } from './types';

/** A toast stays 10 seconds (EUI toast page: the user reads it in 6 to 7 seconds). */
const TOAST_LIFE_MS = 10000;

/** The label of the undo action in the toast (FL-1, CR-2). */
export const UNDO_LABEL = 'Rückgängig machen';

/**
 * Returns a function that shows the result of an action, and the toast list to render once.
 * One toast at a time (ST-6). The toast has the action "Rückgängig machen" if the result can undo.
 */
export function useResultToast(): [(result: ActionResult | void) => void, ReactElement] {
  const [toasts, setToasts] = useState<EuiGlobalToastListToast[]>([]);

  const showResult = useCallback((result: ActionResult | void) => {
    if (!result) return;
    const { message, undo } = result;
    setToasts([
      {
        id: `toast-${Date.now()}`,
        title: message,
        color: 'success',
        actionProps: undo
          ? {
              primary: {
                children: UNDO_LABEL,
                onClick: () => {
                  undo();
                  setToasts([]);
                },
              },
            }
          : undefined,
      },
    ]);
  }, []);

  const toastList = (
    <EuiGlobalToastList toasts={toasts} dismissToast={() => setToasts([])} toastLifeTimeMs={TOAST_LIFE_MS} />
  );
  return [showResult, toastList];
}
