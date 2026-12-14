// The pages of the section "Plan" that show a draft (spec #134, ADR 0013, PT-14, variant C):
// "Neuer Plan" (#plan/neu) and the page of each draft (#plan/entwurf/<id>).
// The chat with its fields and its send actions is in PlanChat.tsx. The results below the chat
// come with ticket #191, the approval and "Aktiver Plan" with #192.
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
// "Entwurf nicht gefunden" with one action), ST-1, ST-2 and CR-10 (the area of the results has an
// empty state), ST-4 (a skeleton for the first load), HS-10 (the page loads the drafts again
// after a change of the working state, without a toast), V-1 ("du"), V-11 (one word for one
// thing: "Entwurf", "Vorschlag", "Plan erstellen").
import { EuiButton, EuiEmptyPrompt, EuiPageTemplate, EuiSkeletonText, EuiSpacer } from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import { ChatStateBadge, type ChatState } from '../chat/Chat';
import { useWorkingData } from '../data/BookData';
import type { DataSource, PlanDraft } from '../data/DataSource';
import type { MenuConfig } from '../frame/menu';
import { CREATE_PLAN, DraftChat, NewPlanChat } from './PlanChat';

/** The first part of the hash of each page of the section "Plan". */
export const PLAN_HASH = '#plan';
export const NEW_PLAN_HASH = '#plan/neu';
export const NEW_PLAN_TITLE = 'Neuer Plan';
export { CREATE_PLAN };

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

/** True for the sub path of a page of this file: "neu" or "entwurf/<id>" (PG-15). */
export function isPlanPath(subPath: string | undefined): boolean {
  const [path] = (subPath ?? '').split('?');
  return path === 'neu' || draftId(subPath) !== null;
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

function DraftPage({ draft }: { draft: PlanDraft }) {
  const state = DRAFT_STATES[draft.state];
  return (
    <>
      <EuiPageTemplate.Header
        pageTitle={
          <>
            {draft.name} <ChatStateBadge state={state} />
          </>
        }
        description={DRAFT_DESCRIPTION}
      />
      <EuiPageTemplate.Section>
        {/* "Plan freigeben" is the primary action of a draft with a proposal (ticket #192). */}
        <DraftChat draft={draft} state={state} hasPrimaryAction={draft.proposal !== null} />
        {draft.proposal === null && (
          <>
            <EuiSpacer size="l" />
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

function DraftRoute({ id }: { id: string }) {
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
  return draft ? <DraftPage key={draft.id} draft={draft} /> : <DraftNotFoundPage />;
}

/** The page for the sub path of "#plan": "neu" or "entwurf/<id>". See `isPlanPath`. */
export function PlanPages({ subPath }: { subPath?: string }) {
  const id = draftId(subPath);
  return id === null ? <NeuerPlanPage /> : <DraftRoute id={id} />;
}
