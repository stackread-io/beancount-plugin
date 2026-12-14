import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { FakeSource, planDraft, ruleList, setTabVisible } from '../test/fakeSource';
import { BookDataProvider, POLL_MS, useBookData, useBookWrite, useConnectionLost, useWorkingData, type WriteResult } from './BookData';
import type { ClaudeTask } from './DataSource';
import type { DataSource } from './DataSource';

const loadRules = (source: DataSource) => source.rules();

/** Shows the state of the hook as text: "ready: BILLA, HOFER", "error: tool", "loading". */
function Probe({ dataKey = 'rules' }: { dataKey?: string }) {
  const data = useBookData(dataKey, loadRules);
  const detail =
    data.status === 'ready' ? `: ${data.data.rules.map((rule) => rule.pattern).join(', ')}` : data.status === 'error' ? `: ${data.kind}` : '';
  return <p data-testid="probe">{`${data.status}${detail}`}</p>;
}

function Banner() {
  return <p data-testid="banner">{useConnectionLost() ? 'banner' : 'no banner'}</p>;
}

function renderProbe(source: FakeSource, onNewBuild = vi.fn(), showProbe = true) {
  const tree = (probe: boolean) => (
    <BookDataProvider source={source} onNewBuild={onNewBuild}>
      <Banner />
      {probe && <Probe />}
    </BookDataProvider>
  );
  const view = render(tree(showProbe));
  return { onNewBuild, show: (probe: boolean) => view.rerender(tree(probe)) };
}

const probe = () => screen.queryByTestId('probe')?.textContent;
const banner = () => screen.getByTestId('banner').textContent;
/** Let the promises of the source settle. */
const settle = () => act(async () => vi.advanceTimersByTimeAsync(0));
/** Wait for the next call of bookVersion and its result. */
const nextPoll = () => act(async () => vi.advanceTimersByTimeAsync(POLL_MS));

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  // Unmount first: a mounted provider calls the source when the tab shows again.
  cleanup();
  setTabVisible(true);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('BookDataProvider and useBookData (ADR 0011, layer L5, HS-10)', () => {
  it('gives "loading" for the first load, then the data', async () => {
    const source = new FakeSource();
    renderProbe(source);
    expect(probe()).toBe('loading');
    await settle();
    expect(probe()).toBe('ready: BILLA, HOFER');
    expect(source.calls).toMatchObject({ bookVersion: 1, rules: 1 });
  });

  it(`calls bookVersion each ${POLL_MS} ms and loads the data again only after a change of the version`, async () => {
    const source = new FakeSource();
    renderProbe(source);
    await settle();
    await nextPoll();
    await nextPoll();
    expect(source.calls).toMatchObject({ bookVersion: 3, rules: 1 });
    source.setVersion('v2');
    source.rulesAnswer = ruleList(['BILLA', 'HOFER', 'SPAR']);
    await nextPoll();
    expect(probe()).toBe('ready: BILLA, HOFER, SPAR');
    expect(source.calls).toMatchObject({ bookVersion: 4, rules: 2 });
  });

  it('gives the old data, not "loading", while the new data loads', async () => {
    const source = new FakeSource();
    renderProbe(source);
    await settle();
    let finish: (list: ReturnType<typeof ruleList>) => void = () => undefined;
    source.rules = () => new Promise((resolve) => (finish = resolve));
    source.setVersion('v2');
    await nextPoll();
    expect(probe()).toBe('ready: BILLA, HOFER');
    await act(async () => finish(ruleList(['SPAR'])));
    expect(probe()).toBe('ready: SPAR');
  });

  it('does not call bookVersion while the tab is hidden, and calls at once when the tab shows again', async () => {
    const source = new FakeSource();
    setTabVisible(false);
    renderProbe(source);
    await nextPoll();
    await nextPoll();
    expect(source.calls.bookVersion).toBe(0);
    expect(probe()).toBe('loading');
    act(() => setTabVisible(true));
    await settle();
    expect(source.calls.bookVersion).toBe(1);
    expect(probe()).toBe('ready: BILLA, HOFER');
    act(() => setTabVisible(false));
    await nextPoll();
    expect(source.calls.bookVersion).toBe(1);
  });

  it('calls onNewBuild for a different build, and not for the first answer', async () => {
    const source = new FakeSource();
    const { onNewBuild } = renderProbe(source);
    await settle();
    await nextPoll();
    expect(onNewBuild).not.toHaveBeenCalled();
    source.setVersion('v1', 'b2');
    await nextPoll();
    expect(onNewBuild).toHaveBeenCalledTimes(1);
  });

  it('keeps the data and tells the lost connection when bookVersion gets no answer', async () => {
    const source = new FakeSource();
    renderProbe(source);
    await settle();
    expect(banner()).toBe('no banner');
    source.version = 'noAnswer';
    await nextPoll();
    expect(probe()).toBe('ready: BILLA, HOFER');
    expect(banner()).toBe('banner');
    // The server answers again: the banner goes, and the page loads the new data.
    source.setVersion('v2');
    source.rulesAnswer = ruleList(['SPAR']);
    await nextPoll();
    expect(banner()).toBe('no banner');
    expect(probe()).toBe('ready: SPAR');
  });

  it('keeps the data of a page that the end user left and opens again without a connection', async () => {
    const source = new FakeSource();
    const { show } = renderProbe(source);
    await settle();
    show(false);
    source.version = 'noAnswer';
    source.rulesAnswer = 'noAnswer';
    await nextPoll();
    // No page shows data: no banner.
    expect(banner()).toBe('no banner');
    show(true);
    await settle();
    expect(probe()).toBe('ready: BILLA, HOFER');
    expect(banner()).toBe('banner');
    expect(source.calls.rules).toBe(1);
  });

  it('gives the error "noAnswer" and no banner to a page without data', async () => {
    const source = new FakeSource();
    source.version = 'noAnswer';
    renderProbe(source);
    await settle();
    expect(probe()).toBe('error: noAnswer');
    expect(banner()).toBe('no banner');
    expect(source.calls.rules).toBe(0);
  });

  it('gives the error "noAnswer" when the load of the page gets no answer, and loads again with the next answer', async () => {
    const source = new FakeSource();
    source.rulesAnswer = 'noAnswer';
    renderProbe(source);
    await settle();
    expect(probe()).toBe('error: noAnswer');
    expect(banner()).toBe('no banner');
    source.rulesAnswer = ruleList(['SPAR']);
    await nextPoll();
    expect(probe()).toBe('ready: SPAR');
  });

  it.each(['refused', 'tool'] as const)('gives the error "%s" of bookVersion', async (kind) => {
    const source = new FakeSource();
    source.version = kind;
    renderProbe(source);
    await settle();
    expect(probe()).toBe(`error: ${kind}`);
    expect(banner()).toBe('no banner');
  });

  it.each(['refused', 'tool'] as const)('gives the error "%s" of the load, also for a page that had data', async (kind) => {
    const source = new FakeSource();
    renderProbe(source);
    await settle();
    source.setVersion('v2');
    source.rulesAnswer = kind;
    await nextPoll();
    expect(probe()).toBe(`error: ${kind}`);
    expect(banner()).toBe('no banner');
    // The load runs again with each answer of bookVersion. The error state stays until it gives data.
    await nextPoll();
    expect(source.calls.rules).toBe(3);
    expect(probe()).toBe(`error: ${kind}`);
    source.rulesAnswer = ruleList(['SPAR']);
    await nextPoll();
    expect(probe()).toBe('ready: SPAR');
    await nextPoll();
    expect(source.calls.rules).toBe(4);
  });

  it('writes the message of a tool to the console, and not the other kinds of error', async () => {
    const source = new FakeSource();
    source.rulesAnswer = 'tool';
    renderProbe(source);
    await settle();
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(console.error).mock.calls[0][0])).toContain('The fake source gives the error tool.');
    source.version = 'noAnswer';
    await nextPoll();
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it('gives "noBook" when the book directory has no book, and the data after the book exists', async () => {
    const source = new FakeSource();
    source.version = { has_book: false, version: '', build: 'b1' };
    renderProbe(source);
    await settle();
    expect(probe()).toBe('noBook');
    expect(source.calls.rules).toBe(0);
    source.setVersion('v1');
    await nextPoll();
    expect(probe()).toBe('ready: BILLA, HOFER');
  });

  it('drops the data when the book goes away', async () => {
    const source = new FakeSource();
    renderProbe(source);
    await settle();
    source.version = { has_book: false, version: '', build: 'b1' };
    await nextPoll();
    expect(probe()).toBe('noBook');
    expect(banner()).toBe('no banner');
  });

  it('throws without a provider', () => {
    expect(() => render(<Probe />)).toThrow('BookDataProvider');
  });
});

const loadDrafts = (source: DataSource) => source.planDrafts();

/** Shows the names of the drafts: "ready: A, B". */
function DraftsProbe({ inFrame = false }: { inFrame?: boolean }) {
  const data = useWorkingData('drafts', loadDrafts, { inFrame });
  const detail = data.status === 'ready' ? `: ${data.data.drafts.map((draft) => draft.name).join(', ')}` : data.status === 'error' ? `: ${data.kind}` : '';
  return <p data-testid="drafts">{`${data.status}${detail}`}</p>;
}

function renderDrafts(source: FakeSource, { inFrame = false, withRules = true } = {}) {
  render(
    <BookDataProvider source={source} onNewBuild={vi.fn()}>
      <Banner />
      {withRules && <Probe />}
      <DraftsProbe inFrame={inFrame} />
      {inFrame && <DraftsProbe inFrame />}
    </BookDataProvider>,
  );
}

const drafts = () => screen.getAllByTestId('drafts').map((item) => item.textContent);

describe('useWorkingData: the working state of the book (ADR 0013, HS-10)', () => {
  it('reads the version of the working state with each call of bookVersion', async () => {
    const source = new FakeSource();
    renderDrafts(source);
    await settle();
    await nextPoll();
    expect(source.calls).toMatchObject({ bookVersion: 2, workingStateVersion: 2, planDrafts: 1, rules: 1 });
    expect(drafts()).toEqual(['ready: ']);
  });

  it('loads the drafts again after a change of the working state, and not the data of the book', async () => {
    const source = new FakeSource();
    renderDrafts(source);
    await settle();
    source.setDrafts([planDraft({ name: 'Schuldenfrei' })], 'w2');
    await nextPoll();
    expect(drafts()).toEqual(['ready: Schuldenfrei']);
    expect(source.calls).toMatchObject({ planDrafts: 2, rules: 1 });
  });

  it('loads the drafts again after a change of the book too', async () => {
    const source = new FakeSource();
    renderDrafts(source);
    await settle();
    source.setVersion('v2');
    await nextPoll();
    expect(source.calls).toMatchObject({ planDrafts: 2, rules: 2 });
  });

  it('does not read the working state while the tab is hidden', async () => {
    const source = new FakeSource();
    setTabVisible(false);
    renderDrafts(source);
    await nextPoll();
    expect(source.calls.workingStateVersion).toBe(0);
    act(() => setTabVisible(true));
    await settle();
    expect(source.calls.workingStateVersion).toBe(1);
  });

  it('loads one key one time for two hooks, and data in the frame does not show the banner', async () => {
    const source = new FakeSource();
    renderDrafts(source, { inFrame: true, withRules: false });
    await settle();
    expect(drafts()).toEqual(['ready: ', 'ready: ']);
    expect(source.calls.planDrafts).toBe(1);
    // No answer: the frame keeps its data, and no page shows data, so the banner does not show.
    source.version = 'noAnswer';
    await nextPoll();
    expect(drafts()).toEqual(['ready: ', 'ready: ']);
    expect(banner()).toBe('no banner');
  });

  it('shows the banner for data of the working state in a page after a lost connection', async () => {
    const source = new FakeSource();
    renderDrafts(source, { withRules: false });
    await settle();
    source.version = 'noAnswer';
    await nextPoll();
    expect(drafts()).toEqual(['ready: ']);
    expect(banner()).toBe('banner');
  });

  it('keeps the newer data when an older load ends later, with data or with an error', async () => {
    const source = new FakeSource();
    renderDrafts(source, { withRules: false });
    await settle();
    // Load 2 (w2) does not end. Load 3 (w3) ends first.
    const pending: Array<{ resolve: (value: { drafts: ReturnType<typeof planDraft>[] }) => void; reject: (error: unknown) => void }> = [];
    source.planDrafts = () => new Promise((resolve, reject) => pending.push({ resolve, reject }));
    source.working = { has_book: true, version: 'w2' };
    await nextPoll();
    source.working = { has_book: true, version: 'w3' };
    await nextPoll();
    expect(pending).toHaveLength(2);
    await act(async () => pending[1].resolve({ drafts: [planDraft({ name: 'Neu' })] }));
    expect(drafts()).toEqual(['ready: Neu']);
    await act(async () => pending[0].resolve({ drafts: [planDraft({ name: 'Alt' })] }));
    expect(drafts()).toEqual(['ready: Neu']);
    // The same for an old load that fails.
    source.working = { has_book: true, version: 'w4' };
    await nextPoll();
    source.working = { has_book: true, version: 'w5' };
    await nextPoll();
    await act(async () => pending[3].resolve({ drafts: [planDraft({ name: 'Neuer' })] }));
    await act(async () => pending[2].reject(new Error('old load')));
    expect(drafts()).toEqual(['ready: Neuer']);
  });

  it('keeps the pages of the book when the version of the working state gives an error', async () => {
    const source = new FakeSource();
    renderDrafts(source);
    await settle();
    source.working = 'tool';
    source.setVersion('v2');
    source.rulesAnswer = ruleList(['SPAR']);
    await nextPoll();
    expect(probe()).toBe('ready: SPAR');
    expect(drafts()).toEqual(['ready: ']);
    // The next answer of the working state loads the drafts again.
    source.setDrafts([planDraft({ name: 'Schuldenfrei' })], 'w2');
    await nextPoll();
    expect(drafts()).toEqual(['ready: Schuldenfrei']);
  });
});

describe('useBookWrite (a write of a page, ADR 0013)', () => {
  let write: (text: string, draftId?: string) => Promise<WriteResult<ClaudeTask>>;

  function Writer() {
    const run = useBookWrite();
    write = (text, draftId) => run((source) => source.sendMessage(text, draftId));
    return null;
  }

  function renderWriter(source: FakeSource) {
    render(
      <BookDataProvider source={source} onNewBuild={vi.fn()}>
        <Banner />
        <Probe />
        <DraftsProbe />
        <Writer />
      </BookDataProvider>,
    );
  }

  it('shows the change at once, without a wait for the next interval, and does not load the book again', async () => {
    const source = new FakeSource();
    renderWriter(source);
    await settle();
    expect(drafts()).toEqual(['ready: ']);
    let result: WriteResult<ClaudeTask> | undefined;
    await act(async () => {
      result = await write('Schuldenfrei');
    });
    expect(result).toMatchObject({ ok: true, value: { draft_id: 'neu-1', text: 'Schuldenfrei' } });
    await settle();
    expect(drafts()).toEqual(['ready: Schuldenfrei']);
    expect(source.calls.rules).toBe(1);
    expect(source.calls.bookVersion).toBe(2);
  });

  it('asks for the versions again when a call ran during the write: its answer can be older', async () => {
    const source = new FakeSource();
    renderWriter(source);
    await settle();
    // A call of the interval runs and has the old version. The write ends before its answer.
    let answerOld: () => void = () => undefined;
    const old = { has_book: true, version: 'w1' };
    vi.spyOn(source, 'workingStateVersion').mockImplementationOnce(() => new Promise((resolve) => (answerOld = () => resolve(old))));
    await nextPoll();
    await act(async () => {
      await write('Urlaub');
    });
    expect(drafts()).toEqual(['ready: ']);
    await act(async () => answerOld());
    await settle();
    expect(drafts()).toEqual(['ready: Urlaub']);
  });

  it('gives the kind of the error and stores nothing; without an answer the banner shows', async () => {
    const source = new FakeSource();
    renderWriter(source);
    await settle();
    source.sendError = 'tool';
    let result: WriteResult<ClaudeTask> | undefined;
    await act(async () => {
      result = await write('Ziel');
    });
    expect(result).toEqual({ ok: false, kind: 'tool' });
    expect(banner()).toBe('no banner');
    expect(probe()).toBe('ready: BILLA, HOFER');
    source.sendError = 'refused';
    await act(async () => {
      result = await write('Ziel');
    });
    expect(result).toEqual({ ok: false, kind: 'refused' });
    expect(probe()).toBe('ready: BILLA, HOFER');
    source.sendError = 'noAnswer';
    await act(async () => {
      result = await write('Ziel');
    });
    expect(result).toEqual({ ok: false, kind: 'noAnswer' });
    expect(banner()).toBe('banner');
    expect(drafts()).toEqual(['ready: ']);
    // The next answer of the server removes the banner.
    await nextPoll();
    expect(banner()).toBe('no banner');
  });
});
