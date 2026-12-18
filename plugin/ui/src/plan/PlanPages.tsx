// The pages of the section "Plan" (spec #134, ADR 0013, PT-14, variant C): "Neuer Plan"
// (#plan/neu), the page of each draft (#plan/entwurf/<id>) and "Aktiver Plan" (#plan/aktiv).
// The chat with its fields and its send actions is in PlanChat.tsx. The results below the chat
// of a draft with a proposal, and the active plan, are in ProposalView.tsx. The writes (approve,
// undo, delete) are in PlanActions.tsx.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab (a page header with `pageTitle` and `description`; a fully empty page uses only
// EuiPageTemplate.EmptyPrompt; the loading state keeps the page header),
// components/display/empty-prompt/ (`title` as a heading, `body`, `actions`, `titleSize`; the
// vertical layout for 1 or 2 sentences), components/display/skeleton/ (`isLoading`,
// `contentAriaLabel`), components/navigation/buttons/button/, components/display/code/ (EuiCode
// for inline code within a text), components/display/title/, components/display/text/; see
// src/chat/Chat.tsx for the chat.
// Rules: PG-1 (page header with the title and one sentence), PG-2 (no breadcrumbs: the title and
// the current link of the menu tell the place), PG-11 and HS-11 (the state of a draft is a badge
// with a text in the page header), PG-15, ST-1 and CR-2 (an address without a draft shows
// "Entwurf nicht gefunden" with one action), E-20 (a goal that is not reachable: a warning
// callout directly under the page header, with both months), PG-3 (the tab and the year of the
// results in the URL hash: "#plan/entwurf/<id>?ansicht=monate&jahr=2028"), ST-1, ST-2 and CR-10
// (the area of the results has an empty state), ST-4 (a skeleton for the first load), HS-10 (the
// page loads the drafts again after a change of the working state, without a toast), V-1 ("du"),
// V-11 (one word for one thing: "Entwurf", "Vorschlag", "Plan erstellen", "Freigabe"),
// BU-4, S-9 and CR-8 (one primary action in the page header: "Plan freigeben"; "Entwurf löschen"
// as an empty button in the danger color; "Freigabe rückgängig machen" as a secondary button, no
// primary action), ST-1 to ST-3 and PG-1 (without an active plan, "#plan/aktiv" shows only the
// empty state, without a page header), F-8 ("Freigegeben am" as 13.12.2026), F-10 (the period of
// the plan as a range of months).
import { useState } from 'react';
import { EuiButton, EuiCallOut, EuiEmptyPrompt, EuiPageTemplate, EuiSkeletonText, EuiSpacer } from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import { ChatStateBadge, type ChatState } from '../chat/Chat';
import { useWorkingData } from '../data/BookData';
import type { ActivePlan, DataSource, PlanDraft } from '../data/DataSource';
import { formatDate, formatMonthRange } from '../format';
import type { MenuConfig } from '../frame/menu';
import {
  ACTIVE_PLAN_HASH,
  APPROVE_FAILED,
  APPROVE_PLAN,
  DELETE_FAILED,
  DeleteDraftButton,
  UNDO_APPROVAL,
  UNDO_FAILED,
  useApprove,
  useUndoApproval,
  WriteFailed,
  type WriteFailure,
} from './PlanActions';
import { CREATE_PLAN, DraftChat, NewPlanChat } from './PlanChat';
import { notReachable, proposalFacts } from './proposal';
import { PROPOSAL_TABS, ProposalView, type ProposalTabId } from './ProposalView';

/** The first part of the hash of each page of the section "Plan". */
export const PLAN_HASH = '#plan';
export const NEW_PLAN_HASH = '#plan/neu';
export const NEW_PLAN_TITLE = 'Neuer Plan';
export const ACTIVE_PLAN_TITLE = 'Aktiver Plan';
export { ACTIVE_PLAN_HASH, CREATE_PLAN };

const DRAFT_PATH = 'entwurf/';

/** The hash of the page of a draft. */
export function draftHash(id: string): string {
  return `${NEW_PLAN_HASH.replace(/neu$/, DRAFT_PATH)}${encodeURIComponent(id)}`;
}

/** "entwurf/urlaub?x=1" → "urlaub". Not the path of a draft → null. */
function draftId(subPath: string | undefined): string | null {
  const [path] = (subPath ?? '').split('?');
  if (!path.startsWith(DRAFT_PATH)) return null;
  const id = path.slice(DRAFT_PATH.length);
  if (id === '' || id.includes('/')) return null;
  try {
    return decodeURIComponent(id);
  } catch {
    return null;
  }
}

const TAB_PARAM = 'ansicht';
const YEAR_PARAM = 'jahr';

/**
 * The hash of the page of a draft with a tab and a year of its results (PG-3). The first tab and
 * the first year of the plan are the defaults: they have no part in the hash.
 */
export function draftViewHash(id: string, tab: ProposalTabId = PROPOSAL_TABS[0].id, year?: number): string {
  return viewHash(draftHash(id), tab, year);
}

/** The hash of a page with the results of a plan, with a tab and a year (PG-3). */
export function viewHash(base: string, tab: ProposalTabId = PROPOSAL_TABS[0].id, year?: number): string {
  const query = new URLSearchParams();
  if (tab !== PROPOSAL_TABS[0].id) query.set(TAB_PARAM, tab);
  if (year !== undefined) query.set(YEAR_PARAM, String(year));
  const text = query.toString();
  return text === '' ? base : `${base}?${text}`;
}

/** "entwurf/e1?ansicht=monate&jahr=2028" → the tab "monate" and the year 2028. An unknown tab gives the first tab. */
export function parseDraftView(subPath: string | undefined): { tab: ProposalTabId; year?: number } {
  const query = new URLSearchParams((subPath ?? '').split('?')[1] ?? '');
  const tab = PROPOSAL_TABS.find((item) => item.id === query.get(TAB_PARAM))?.id ?? PROPOSAL_TABS[0].id;
  const year = Number(query.get(YEAR_PARAM));
  return { tab, year: Number.isInteger(year) && year > 0 ? year : undefined };
}

function setLocationHash(hash: string): void {
  window.location.hash = hash;
}

/** True for the sub path of a page of this file: "neu", "aktiv" or "entwurf/<id>" (PG-15). */
export function isPlanPath(subPath: string | undefined): boolean {
  const [path] = (subPath ?? '').split('?');
  return path === 'neu' || path === 'aktiv' || draftId(subPath) !== null;
}

/** The key of the drafts in the provider: the pages and the side menu read one load. */
export const DRAFTS_KEY = 'planDrafts';
export const loadDrafts = (source: DataSource): Promise<PlanDraft[]> => source.planDrafts().then((answer) => answer.drafts);

/**
 * The side menu with one link for each draft, between "Neuer Plan" and the link after it
 * (spec #134, Q18). The label of a link is the name of the draft.
 */
export function menuWithDrafts(menu: MenuConfig, drafts: ReadonlyArray<Pick<PlanDraft, 'id' | 'name'>>): MenuConfig {
  if (drafts.length === 0) return menu;
  return {
    groups: menu.groups.map((group) => {
      const index = group.links.findIndex((link) => link.hash === NEW_PLAN_HASH);
      if (index < 0) return group;
      const links = drafts.map((draft) => ({ label: draft.name, hash: draftHash(draft.id) }));
      return { ...group, links: [...group.links.slice(0, index + 1), ...links, ...group.links.slice(index + 1)] };
    }),
  };
}

/** The state of the chat for each state of a draft (the model `PlanDraft` of the tool). */
export const DRAFT_STATES: Record<PlanDraft['state'], ChatState> = {
  wartet: 'waiting',
  rechnet: 'answering',
  frage: 'question',
  vorschlag: 'result',
};

const NEW_PLAN_DESCRIPTION = 'Ein Plan zeigt, wie du ein Ziel erreichst, und ist nach der Freigabe dein Budget.';
const DRAFT_DESCRIPTION = 'Dieser Entwurf ändert dein Budget erst nach der Freigabe.';

/** Open the page of a draft: the app follows the hash. */
function openDraft(id: string): void {
  window.location.hash = draftHash(id);
}

function NeuerPlanPage() {
  const drafts = useWorkingData(DRAFTS_KEY, loadDrafts);
  return (
    <>
      <EuiPageTemplate.Header pageTitle={NEW_PLAN_TITLE} description={NEW_PLAN_DESCRIPTION} />
      {hasNoData(drafts) ? (
        <PageState state={drafts} />
      ) : (
        <EuiPageTemplate.Section>
          <NewPlanChat drafts={drafts.status === 'ready' ? drafts.data : []} onOpenDraft={openDraft} />
        </EuiPageTemplate.Section>
      )}
    </>
  );
}

function DraftNotFoundPage() {
  return (
    <EuiPageTemplate.EmptyPrompt
      title={<h2>Entwurf nicht gefunden</h2>}
      body={<p>Das Haushaltsbuch hat keinen Entwurf mit dieser Adresse.</p>}
      actions={
        <EuiButton fill href={NEW_PLAN_HASH}>
          {CREATE_PLAN}
        </EuiButton>
      }
    />
  );
}

function DraftPage({ draft, subPath }: { draft: PlanDraft; subPath?: string }) {
  const state = DRAFT_STATES[draft.state];
  const warning = draft.proposal && notReachable(draft.proposal);
  const view = parseDraftView(subPath);
  const { approve, isApproving, error: approveError } = useApprove(draft.id);
  const [deleteError, setDeleteError] = useState<WriteFailure | null>(null);
  // EuiPageHeader shows the first item of `rightSideItems` at the right end (S-9).
  // Only a proposal that Claude has finished is the preview of the approval (FL-6).
  const actions = [
    ...(draft.proposal && draft.state === 'vorschlag'
      ? [
          <EuiButton key="approve" fill onClick={() => void approve()} isLoading={isApproving}>
            {APPROVE_PLAN}
          </EuiButton>,
        ]
      : []),
    <DeleteDraftButton key="delete" draft={draft} afterHash={NEW_PLAN_HASH} onError={setDeleteError} />,
  ];
  return (
    <>
      <EuiPageTemplate.Header
        pageTitle={
          <>
            {draft.name} <ChatStateBadge state={state} />
          </>
        }
        description={DRAFT_DESCRIPTION}
        rightSideItems={actions}
      />
      <EuiPageTemplate.Section>
        <WriteFailed text={APPROVE_FAILED} kind={approveError} />
        <WriteFailed text={DELETE_FAILED} kind={deleteError} />
        {warning && (
          <>
            {/* E-20: the fact with both months, directly under the page header. */}
            <EuiCallOut color="warning" iconType="warning" title={warning.title} text={<p>{warning.text}</p>} />
            <EuiSpacer size="l" />
          </>
        )}
        {/* "Plan freigeben" in the page header is the primary action of a draft with a proposal. */}
        <DraftChat draft={draft} state={state} hasPrimaryAction={draft.proposal !== null} />
        <EuiSpacer size="l" />
        {draft.proposal ? (
          <ProposalView
            proposal={draft.proposal}
            tab={view.tab}
            year={view.year}
            hashOf={(tab, year) => draftViewHash(draft.id, tab, year)}
            onNavigate={setLocationHash}
          />
        ) : (
          <>
            <EuiEmptyPrompt
              titleSize="xs"
              title={<h2>Noch kein Vorschlag</h2>}
              body={<p>Der Vorschlag mit Diagramm und Tabellen erscheint hier, sobald Claude gerechnet hat.</p>}
            />
          </>
        )}
      </EuiPageTemplate.Section>
    </>
  );
}

function DraftRoute({ id, subPath }: { id: string; subPath?: string }) {
  const drafts = useWorkingData(DRAFTS_KEY, loadDrafts);
  if (hasNoData(drafts)) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle="Entwurf" description={DRAFT_DESCRIPTION} />
        <PageState state={drafts} />
      </>
    );
  }
  if (drafts.status === 'loading') {
    return (
      <>
        <EuiPageTemplate.Header pageTitle="Entwurf" description={DRAFT_DESCRIPTION} />
        <EuiPageTemplate.Section>
          <EuiSkeletonText lines={6} isLoading contentAriaLabel="Entwurf wird geladen" />
        </EuiPageTemplate.Section>
      </>
    );
  }
  const draft = drafts.data.find((item) => item.id === id);
  // The key gives each draft its own chat: the handle and the scroll position start again.
  return draft ? <DraftPage key={draft.id} draft={draft} subPath={subPath} /> : <DraftNotFoundPage />;
}

/** The key of the active plan in the provider. It loads again after a change of the book. */
export const ACTIVE_PLAN_KEY = 'activePlan';
export const loadActivePlan = (source: DataSource): Promise<ActivePlan | null> =>
  source.activePlan().then((answer) => answer.plan);

/** The facts of the panel of the active plan: the goal, the date of the approval, the proposal. */
export function activePlanFacts(plan: ActivePlan) {
  return [
    { title: 'Ziel', description: plan.goal_text },
    { title: 'Freigegeben am', description: formatDate(plan.approved) },
    ...proposalFacts(plan),
  ];
}

function NoActivePlanPage() {
  return (
    <EuiPageTemplate.EmptyPrompt
      title={<h2>Kein Plan aktiv</h2>}
      body={<p>Ein Plan zeigt, wie du ein Ziel erreichst. Erstell einen Plan mit Claude und gib ihn frei, dann ist er dein Budget.</p>}
      actions={
        <EuiButton fill href={NEW_PLAN_HASH}>
          {CREATE_PLAN}
        </EuiButton>
      }
    />
  );
}

function ActivePlanView({ plan, subPath }: { plan: ActivePlan; subPath?: string }) {
  const view = parseDraftView(subPath);
  const undoApproval = useUndoApproval();
  const [isUndoing, setUndoing] = useState(false);
  const [error, setError] = useState<WriteFailure | null>(null);
  const commit = plan.commit;
  const undo = async () => {
    if (!commit) return;
    setUndoing(true);
    setError(null);
    const kind = await undoApproval(commit);
    // After an undo the page shows the empty state, or the plan before. Until the new data comes,
    // the button stays busy: a second click does not revert the same commit again.
    if (kind === null) return;
    setUndoing(false);
    if (kind !== 'noAnswer') setError(kind);
  };
  const warning = notReachable(plan);
  return (
    <>
      <EuiPageTemplate.Header
        pageTitle={ACTIVE_PLAN_TITLE}
        description={`Dieser Plan ist dein Budget von ${formatMonthRange(plan.first_month, plan.goal_month)}.`}
        rightSideItems={
          // The undo is not the primary action of the page: a secondary button (S-9).
          commit
            ? [
                <EuiButton key="undo" onClick={() => void undo()} isLoading={isUndoing}>
                  {UNDO_APPROVAL}
                </EuiButton>,
              ]
            : undefined
        }
      />
      <EuiPageTemplate.Section>
        <WriteFailed text={UNDO_FAILED} kind={error} />
        {warning && (
          <>
            <EuiCallOut color="warning" iconType="warning" title={warning.title} text={<p>{warning.text}</p>} />
            <EuiSpacer size="l" />
          </>
        )}
        <ProposalView
          proposal={plan}
          noun="Plan"
          title={plan.name}
          facts={activePlanFacts(plan)}
          tab={view.tab}
          year={view.year}
          hashOf={(tab, year) => viewHash(ACTIVE_PLAN_HASH, tab, year)}
          onNavigate={setLocationHash}
        />
      </EuiPageTemplate.Section>
    </>
  );
}

function ActivePlanPage({ subPath }: { subPath?: string }) {
  const plan = useWorkingData(ACTIVE_PLAN_KEY, loadActivePlan);
  if (hasNoData(plan)) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={ACTIVE_PLAN_TITLE} />
        <PageState state={plan} />
      </>
    );
  }
  if (plan.status === 'loading') {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={ACTIVE_PLAN_TITLE} />
        <EuiPageTemplate.Section>
          <EuiSkeletonText lines={6} isLoading contentAriaLabel="Aktiver Plan wird geladen" />
        </EuiPageTemplate.Section>
      </>
    );
  }
  // ST-3 and PG-1: a fully empty page shows only the empty state.
  return plan.data ? <ActivePlanView plan={plan.data} subPath={subPath} /> : <NoActivePlanPage />;
}

/** The page for the sub path of "#plan": "neu", "aktiv" or "entwurf/<id>". See `isPlanPath`. */
export function PlanPages({ subPath }: { subPath?: string }) {
  const [path] = (subPath ?? '').split('?');
  if (path === 'aktiv') return <ActivePlanPage subPath={subPath} />;
  const id = draftId(subPath);
  return id === null ? <NeuerPlanPage /> : <DraftRoute id={id} subPath={subPath} />;
}
