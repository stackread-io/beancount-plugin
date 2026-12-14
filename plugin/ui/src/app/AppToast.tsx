// The toast of the app "Haushaltsbuch": the result of an action that opens a different page, for
// example "Plan freigeben" opens "Aktiver Plan" (spec #134, ticket #192).
// EUI page (read December 2026, CR-15, IM-1): components/display/toast/ (EuiGlobalToastList with
// `toasts`, `dismissToast` and `toastLifeTimeMs`; a toast always has a `title`; one toast at a
// time; one action with a short label in `actionProps.primary`; `color="success"` for a completed
// action, `color="danger"` for an error; 10 seconds; no toast when a page opens).
// Rules: ST-6 (one line with the object, no "erfolgreich", one toast at a time, the success
// color), ST-7 (the toast is in the memory of the page: a reload or a new page shows none), BU-8
// (one action), FL-1 (the action "Rückgängig machen" for a change of the book), E-18 and E-12 to
// E-14 (a write in a toast that fails: a toast in the danger color with the warning icon, the
// problem as title and what to do as text).
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { EuiGlobalToastList, type EuiGlobalToastListToast } from '@elastic/eui';
import { UNDO_LABEL } from '../list/useResultToast';
import { ERROR_ICON } from './bundledIcons';

/** A toast stays 10 seconds (EUI toast page: the user reads it in 6 to 7 seconds). */
const TOAST_LIFE_MS = 10000;

export { UNDO_LABEL };

export type AppToast =
  /** The result of an action: one line, and the action "Rückgängig machen" if `undo` is set. */
  | { kind: 'success'; title: string; undo?: () => void }
  /** An action that failed: the problem as title, and what the end user can do. */
  | { kind: 'error'; title: string; text: string };

const Context = createContext<((toast: AppToast) => void) | null>(null);

/** The toast list of the app. Each page below it can show a toast with `useAppToast`. */
export function AppToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<EuiGlobalToastListToast[]>([]);
  const show = useCallback((toast: AppToast) => {
    const id = `app-toast-${Date.now()}`;
    // One toast at a time (ST-6): a new toast replaces the one before it.
    if (toast.kind === 'error') {
      setToasts([{ id, title: toast.title, color: 'danger', iconType: ERROR_ICON, text: <p>{toast.text}</p> }]);
      return;
    }
    const { undo } = toast;
    setToasts([
      {
        id,
        title: toast.title,
        color: 'success',
        actionProps: undo
          ? {
              primary: {
                children: UNDO_LABEL,
                onClick: () => {
                  setToasts([]);
                  undo();
                },
              },
            }
          : undefined,
      },
    ]);
  }, []);
  const value = useMemo(() => show, [show]);
  return (
    <Context.Provider value={value}>
      {children}
      <EuiGlobalToastList toasts={toasts} dismissToast={() => setToasts([])} toastLifeTimeMs={TOAST_LIFE_MS} />
    </Context.Provider>
  );
}

/** The function that shows a toast of the app. Without an `AppToastProvider`: no toast. */
export function useAppToast(): (toast: AppToast) => void {
  return useContext(Context) ?? noToast;
}

function noToast(): void {}
