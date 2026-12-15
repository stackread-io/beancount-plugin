// The writes of the pages of "Plan" (spec #134, ticket #192, ADR 0013): approve a draft, undo an
// approval, delete a draft.
// EUI pages (read December 2026, CR-15, IM-1): containers/modal/ (EuiConfirmModal: a title as a
// question with context, a body with the consequence, the confirm button names the action,
// `buttonColor="danger"` for a destructive action, always a cancel button; the modal traps the
// focus and gives it back to the button that opened it; `isLoading` on the confirm button),
// components/navigation/buttons/button/ (EuiButton with `fill` for the primary action,
// EuiButtonEmpty with `color="danger"`), components/display/callout/ (a title always; the danger
// color with the warning icon for an error), components/display/toast/ (see src/app/AppToast.tsx).
// Rules: CR-11 and FL-6 (the page of a draft is the preview: "Plan freigeben" writes), FL-1 (an
// approval is a commit: a toast with "Rückgängig machen"; a draft is outside the history of the
// book: a confirmation dialog before the delete), FL-2 and AP-10 (the title of the dialog is a
// question with context, without the name of the draft), FL-3 (the body tells the consequence;
// "Abbrechen" and "Entwurf löschen" in the danger color), PG-12 (the dialog keeps the focus and
// gives it back), ST-6 (a toast with the object: "Plan freigegeben", "Entwurf gelöscht"), BU-8
// (one action in a toast), E-12 to E-14 and E-16 (a write that fails: an error banner with the
// problem, the cause and what to do; the draft stays), CR-2 (verb and noun), V-1 ("du").
import { useCallback, useEffect, useRef, useState } from 'react';
import { EuiButtonEmpty, EuiCallOut, EuiCode, EuiConfirmModal, EuiSpacer, useGeneratedHtmlId } from '@elastic/eui';
import { useAppToast } from '../app/AppToast';
import { ERROR_ICON } from '../app/bundledIcons';
import { useBookWrite, type ToolErrorKind } from '../data/BookData';
import type { PlanDraft } from '../data/DataSource';

export const ACTIVE_PLAN_HASH = '#plan/aktiv';
export const APPROVE_PLAN = 'Plan freigeben';
export const DELETE_DRAFT = 'Entwurf löschen';
export const UNDO_APPROVAL = 'Freigabe rückgängig machen';

/** The kind of a write that failed. Without an answer, the app shows its banner too. */
export type WriteFailure = ToolErrorKind;

/** The texts of an error banner: the problem, and the text for each kind of error (E-12 to E-14). */
interface FailureText {
  title: string;
  /** The cause and what the end user can do, when the book did not accept the write. */
  tool: string;
  /** The command of the chat that helps. */
  command: string;
}

export const APPROVE_FAILED: FailureText = {
  title: 'Der Plan ist nicht freigegeben',
  tool: 'Das Buch hat die Freigabe nicht angenommen. Der Entwurf bleibt, und dein Budget ändert sich nicht. Gib den Entwurf im Chat frei: Claude nennt dir dort den Grund. Oder prüfe das Buch mit',
  command: '/beancount:status',
};

export const DELETE_FAILED: FailureText = {
  title: 'Der Entwurf ist nicht gelöscht',
  tool: 'Das Buch hat das Löschen nicht angenommen. Der Entwurf bleibt. Versuch es noch einmal. Wenn der Fehler bleibt, prüfe das Buch im Chat mit',
  command: '/beancount:status',
};

export const UNDO_FAILED: FailureText = {
  title: 'Die Freigabe ist nicht rückgängig gemacht',
  tool: 'Das Buch kann die Änderung nicht zurücknehmen. Dein Plan bleibt das Budget. Mach die Freigabe im Chat rückgängig mit',
  command: '/beancount:undo',
};

const REFUSED = 'Diese Seite hat keinen Zugang mehr zum Buch. Öffne die Seite im Chat neu mit';
const NO_ANSWER = 'Die Seite erreicht das Buch nicht. Die Claude-App ist geschlossen, oder sie hat das Plugin neu gestartet. Öffne die Seite im Chat neu mit';

/** The text of a failure as plain text, for a toast. */
export function failureText(text: FailureText, kind: WriteFailure): string {
  if (kind === 'refused') return `${REFUSED} /beancount:report.`;
  if (kind === 'noAnswer') return `${NO_ANSWER} /beancount:report.`;
  return `${text.tool} ${text.command}.`;
}

/** The error banner of a write that failed (E-16). Nothing without a failure. */
export function WriteFailed({ text, kind }: { text: FailureText; kind: WriteFailure | null }) {
  if (kind === null) return null;
  const [sentence, command] =
    kind === 'refused' ? [REFUSED, '/beancount:report'] : kind === 'noAnswer' ? [NO_ANSWER, '/beancount:report'] : [text.tool, text.command];
  return (
    <>
      <EuiCallOut
        color="danger"
        iconType={ERROR_ICON}
        title={text.title}
        announceOnMount
        text={
          <p>
            {sentence} <EuiCode>{command}</EuiCode>.
          </p>
        }
      />
      <EuiSpacer size="l" />
    </>
  );
}

/** True while the component is mounted: a write can end after the page changed. */
function useMounted() {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return mounted;
}

function openHash(hash: string): void {
  window.location.hash = hash;
}

/**
 * Undo an approval: revert its commit. The toast of the result has the action "Rückgängig
 * machen", which reverts the revert: the plan is the budget again (FL-1). `undo` gives the kind
 * of the error, or null.
 */
export function useUndoApproval() {
  const write = useBookWrite();
  const toast = useAppToast();
  return useCallback(
    async (commit: string): Promise<WriteFailure | null> => {
      const result = await write((source) => source.revert(commit));
      if (!result.ok) return result.kind;
      const undone = result.value.commit;
      toast({
        kind: 'success',
        title: 'Freigabe rückgängig gemacht',
        undo: () => {
          void write((source) => source.revert(undone)).then((again) => {
            toast(
              again.ok
                ? { kind: 'success', title: 'Plan wieder freigegeben' }
                : { kind: 'error', title: 'Der Plan ist nicht wieder freigegeben', text: failureText(UNDO_FAILED, again.kind) },
            );
          });
        },
      });
      return null;
    },
    [write, toast],
  );
}

/**
 * Approve a draft. After the write: the page "Aktiver Plan" and the toast "Plan freigegeben" with
 * "Rückgängig machen". `error` is the kind of the last error; the draft stays.
 */
export function useApprove(draftId: string) {
  const write = useBookWrite();
  const toast = useAppToast();
  const undoApproval = useUndoApproval();
  const mounted = useMounted();
  const [isApproving, setApproving] = useState(false);
  const [error, setError] = useState<WriteFailure | null>(null);
  const approve = useCallback(async () => {
    setApproving(true);
    setError(null);
    const result = await write((source) => source.approvePlan(draftId));
    if (mounted.current) setApproving(false);
    if (!result.ok) {
      // The app shows the banner for a server without an answer (useBookWrite).
      if (mounted.current && result.kind !== 'noAnswer') setError(result.kind);
      return;
    }
    const commit = result.value.commit;
    openHash(ACTIVE_PLAN_HASH);
    toast({
      kind: 'success',
      title: 'Plan freigegeben',
      undo: commit
        ? () => {
            void undoApproval(commit).then((kind) => {
              if (kind !== null) toast({ kind: 'error', title: UNDO_FAILED.title, text: failureText(UNDO_FAILED, kind) });
            });
          }
        : undefined,
    });
  }, [write, toast, undoApproval, draftId, mounted]);
  return { approve, isApproving, error };
}

interface DeleteDraftButtonProps {
  draft: Pick<PlanDraft, 'id' | 'name'>;
  /** The hash of the page after the delete. */
  afterHash: string;
  /** Called with the kind of an error, or null at the start of a delete. */
  onError: (kind: WriteFailure | null) => void;
}

/**
 * The empty button "Entwurf löschen" in the danger color, and its confirmation dialog. After the
 * delete: the page `afterHash` and the toast "Entwurf gelöscht" (ST-6).
 */
export function DeleteDraftButton({ draft, afterHash, onError }: DeleteDraftButtonProps) {
  const write = useBookWrite();
  const toast = useAppToast();
  const mounted = useMounted();
  const [isOpen, setOpen] = useState(false);
  const [isDeleting, setDeleting] = useState(false);
  const titleId = useGeneratedHtmlId({ prefix: 'deleteDraft' });

  const confirm = async () => {
    setDeleting(true);
    onError(null);
    const result = await write((source) => source.deleteDraft(draft.id));
    if (!mounted.current) return;
    setDeleting(false);
    setOpen(false);
    if (!result.ok) {
      if (result.kind !== 'noAnswer') onError(result.kind);
      return;
    }
    openHash(afterHash);
    toast({ kind: 'success', title: 'Entwurf gelöscht' });
  };

  return (
    <>
      <EuiButtonEmpty color="danger" onClick={() => setOpen(true)}>
        {DELETE_DRAFT}
      </EuiButtonEmpty>
      {isOpen && (
        <EuiConfirmModal
          aria-labelledby={titleId}
          titleProps={{ id: titleId }}
          title="Diesen Entwurf löschen?"
          onCancel={() => setOpen(false)}
          onConfirm={() => void confirm()}
          cancelButtonText="Abbrechen"
          confirmButtonText={DELETE_DRAFT}
          buttonColor="danger"
          defaultFocusedButton="cancel"
          isLoading={isDeleting}
        >
          <p>Du löschst den Entwurf „{draft.name}“ und seinen Chat. Dein Budget ändert sich nicht.</p>
        </EuiConfirmModal>
      )}
    </>
  );
}
