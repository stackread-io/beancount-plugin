// One provider and one hook give each page the data of the book, the states of the page and the
// reload after a change of the book (ADR 0011, layer L5). No EUI component.
// Rules: HS-10 (a page keeps its data current: it loads the data again without a click after a
// change of the source, it keeps the last data when the source gives no answer, and the error
// banner shows only while the page shows data), ST-4 (a skeleton only for the first load), ST-7
// (no toast when the data loads again), E-15 (the first load failed: an error state), E-16 (the
// connection is lost after the first load: one error banner).
//
// How it works:
// - `BookDataProvider` calls `source.bookVersion()` and `source.workingStateVersion()` when it
//   mounts, then each `POLL_MS` while the tab is visible, and at once when a hidden tab shows again.
// - A different `build` in an answer means that the files of the page changed: the provider
//   loads the page again.
// - `useBookData(key, load)` loads the data of one page after the first answer and again after
//   each change of `version`. The provider keeps the last data of each key, also while no page
//   uses the key. So a page that the end user opens again shows its data at once.
// - `useWorkingData(key, load)` does the same for data of the working state of the book: the
//   drafts of a plan (ADR 0013). It loads again after a change of the book or of the working
//   state. A change of the working state does not load the data of `useBookData` again.
// - No answer: the provider keeps the data. A page with data shows it, and the banner shows.
//   A page without data shows the error state, and the banner does not show.
// - The server refuses a call, or a tool gives an error: the page shows the error state of this
//   kind. The provider drops the data of the key, because the page cannot tell how old it is.
//   The load runs again with each answer of `bookVersion`, until it gives data.
// - `useBookWrite()` gives a page the function for a write: it calls a method of the source that
//   writes and then starts a call of the versions at once, so the page shows the change without a wait
//   for the next interval. A write without an answer shows the banner. Each other error goes to
//   the page: the page shows it and keeps the input of the end user.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  type Dispatch,
  type ReactNode,
} from 'react';
import { ToolError, type ToolErrorKind } from '../api/client';
import type { DataSource } from './DataSource';

export type { ToolErrorKind } from '../api/client';

/** The time between two calls of `bookVersion`, in milliseconds (ADR 0011, Q20). */
export const POLL_MS = 5000;

/** The state of the data of one page. */
export type BookData<T> =
  /** The first load runs. The page shows a skeleton (ST-4). */
  | { status: 'loading' }
  /** The book directory has no book. The page shows the empty state "Noch kein Buch". */
  | { status: 'noBook' }
  /** The page has no data, and the load failed. The page shows the error state of `kind`. */
  | { status: 'error'; kind: ToolErrorKind }
  /** The data of the page. After a lost connection, it is the last data. */
  | { status: 'ready'; data: T };

interface Entry {
  /** The last data of the key. */
  data?: unknown;
  /** The version of the book that `data` or `error` belongs to. */
  version: string;
  /** The server refused the load of this version, or the tool gave an error. */
  error?: Exclude<ToolErrorKind, 'noAnswer'>;
}

interface State {
  /**
   * The last answers of `bookVersion` and `workingStateVersion`. `null` before the first answers.
   * `working` is the version of the book with the version of the working state.
   */
  book: { hasBook: boolean; version: string; working: string } | null;
  /** The last call got no answer. */
  connectionLost: boolean;
  /** The last call of `bookVersion` was refused, or the tool gave an error. */
  pollError: Exclude<ToolErrorKind, 'noAnswer'> | null;
  /** The data of each key. */
  entries: Record<string, Entry>;
  /** The number of mounted hooks whose page shows data. */
  shown: number;
}

type Action =
  | { type: 'version'; hasBook: boolean; version: string; working: string }
  | { type: 'loaded'; key: string; version: string; data: unknown }
  | { type: 'failed'; key?: string; version?: string; kind: ToolErrorKind }
  | { type: 'shown'; delta: 1 | -1 };

/** The version of an entry whose load failed and runs again. No book has this version. */
const RETRY = '\u0000retry';

/** Between the version of the book and the version of the working state. No version has it. */
const VERSION_SEPARATOR = '\u0001';

const INITIAL: State = { book: null, connectionLost: false, pollError: null, entries: {}, shown: 0 };

/** True when `version` is the version of the book or of its working state now. */
function isCurrent(state: State, version: string): boolean {
  return state.book !== null && state.book.hasBook && (version === state.book.version || version === state.book.working);
}

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'version': {
      const same =
        state.book?.hasBook === action.hasBook &&
        state.book.version === action.version &&
        state.book.working === action.working;
      const failed = Object.values(state.entries).some((entry) => entry.error && entry.version !== RETRY);
      if (same && !state.connectionLost && state.pollError === null && !failed) return state;
      // A load that failed runs again with each answer of bookVersion. The page keeps its error
      // state until the load gives data.
      const entries = failed
        ? Object.fromEntries(
            Object.entries(state.entries).map(([key, entry]) => [key, entry.error ? { ...entry, version: RETRY } : entry]),
          )
        : state.entries;
      return {
        ...state,
        book: same ? state.book : { hasBook: action.hasBook, version: action.version, working: action.working },
        connectionLost: false,
        pollError: null,
        // Without a book, the data of the old book is not the data of the page.
        entries: action.hasBook ? entries : {},
      };
    }
    case 'loaded':
      // A load of an old version ended late: the newer load has the data.
      if (!isCurrent(state, action.version)) return state;
      return {
        ...state,
        entries: { ...state.entries, [action.key]: { data: action.data, version: action.version } },
      };
    case 'failed': {
      // No answer: keep the data. The banner or the error state tells the problem.
      if (action.kind === 'noAnswer') return state.connectionLost ? state : { ...state, connectionLost: true };
      if (action.key === undefined || action.version === undefined) return { ...state, pollError: action.kind };
      // A load of an old version failed late: keep the data of the newer load (HS-10).
      if (!isCurrent(state, action.version)) return state;
      return {
        ...state,
        entries: { ...state.entries, [action.key]: { version: action.version, error: action.kind } },
      };
    }
    case 'shown':
      return { ...state, shown: state.shown + action.delta };
  }
}

function errorKind(error: unknown): ToolErrorKind {
  const kind = error instanceof ToolError ? error.kind : 'tool';
  // E-12, L-15: the page does not show the message of a tool. The message goes to the console.
  if (kind === 'tool') console.error(error);
  return kind;
}

interface BookContext {
  source: DataSource;
  state: State;
  dispatch: Dispatch<Action>;
  /** The loads that run: the key with its version. */
  loads: Set<string>;
  /** Ask for the versions now, not at the next interval. */
  refresh: () => Promise<void>;
}

const Context = createContext<BookContext | null>(null);

export interface BookDataProviderProps {
  /** The source of the data: `httpSource` in the built page, `demoSource` in `npm run dev`. */
  source: DataSource;
  /** Called when the files of the page changed. The default loads the page again. */
  onNewBuild?: () => void;
  children: ReactNode;
}

function reloadPage(): void {
  window.location.reload();
}

export function BookDataProvider({ source, onNewBuild = reloadPage, children }: BookDataProviderProps) {
  const [state, dispatch] = useReducer(reduce, INITIAL);
  // The loads that run. A new source starts with no running load.
  const loads = useMemo(() => new Set<string>(), [source]);
  // The function `poll` of the effect below, for `refresh`.
  const pollRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const refresh = useCallback(() => pollRef.current(), []);

  useEffect(() => {
    let stopped = false;
    let busy = false;
    // A call came while a call ran: the answer of the running call can be older than a write.
    let again = false;
    let build: string | null = null;
    // The last version of the working state. A page of the book does not need it: when its call
    // fails, the pages of the book keep their data, and the data of the working state stays.
    let workingVersion = '';
    const readWorking = () =>
      source.workingStateVersion().then(
        (answer) => (workingVersion = answer.version),
        (error: unknown) => {
          errorKind(error);
          return workingVersion;
        },
      );
    const poll = async () => {
      // A hidden tab does not call the server. It calls at once when it shows again.
      if (stopped || document.visibilityState !== 'visible') return;
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      try {
        const [answer, working] = await Promise.all([source.bookVersion(), readWorking()]);
        if (stopped) return;
        // A different build: the plugin got an update. The page loads its new files.
        if (build !== null && build !== answer.build) {
          onNewBuild();
          return;
        }
        build = answer.build;
        dispatch({
          type: 'version',
          hasBook: answer.has_book,
          version: answer.version,
          // Data of the working state can name data of the book, for example an account: it
          // loads again after a change of the book too.
          working: `${answer.version}${VERSION_SEPARATOR}${working}`,
        });
      } catch (error) {
        if (!stopped) dispatch({ type: 'failed', kind: errorKind(error) });
      } finally {
        busy = false;
        if (again) {
          again = false;
          void poll();
        }
      }
    };
    pollRef.current = poll;
    void poll();
    const timer = window.setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', poll);
    return () => {
      stopped = true;
      // A load of this source that ends later does not write into the state.
      loads.clear();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [source, onNewBuild, loads]);

  const context = useMemo(() => ({ source, state, dispatch, loads, refresh }), [source, state, loads, refresh]);
  return <Context.Provider value={context}>{children}</Context.Provider>;
}

function useBook(): BookContext {
  const context = useContext(Context);
  if (!context) throw new Error('useBookData, useWorkingData, useBookWrite and useConnectionLost need a BookDataProvider.');
  return context;
}

function dataOf<T>(
  state: Pick<State, 'pollError' | 'book' | 'connectionLost'>,
  entry: Entry | undefined,
): BookData<T> {
  if (state.pollError) return { status: 'error', kind: state.pollError };
  if (state.book && !state.book.hasBook) return { status: 'noBook' };
  if (entry?.error) return { status: 'error', kind: entry.error };
  if (entry) return { status: 'ready', data: entry.data as T };
  if (state.connectionLost) return { status: 'error', kind: 'noAnswer' };
  return { status: 'loading' };
}

/** What the data of a hook follows, and where it shows. */
interface DataOptions {
  /** `working`: the data loads again after a change of the working state too. */
  follows: 'book' | 'working';
  /** True: the data shows in the frame of the app, not in the page. */
  inFrame: boolean;
}

function useData<T>(key: string, load: (source: DataSource) => Promise<T>, { follows, inFrame }: DataOptions): BookData<T> {
  const { source, state, dispatch, loads } = useBook();
  const entry = state.entries[key];
  const version = state.book?.hasBook ? state.book[follows === 'working' ? 'working' : 'version'] : null;
  // Load after the first answer of bookVersion and after each change of the version. A failed
  // load runs again with the next answer of bookVersion. After a lost connection, wait for the
  // next answer.
  const needsLoad = version !== null && !state.connectionLost && state.pollError === null && entry?.version !== version;
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (!needsLoad || version === null) return;
    // Two hooks can use one key, for example the side menu and a page: one load for both. The
    // provider gets the result, also when the hook that started the load is not mounted any more.
    const running = `${key}${VERSION_SEPARATOR}${version}`;
    if (loads.has(running)) return;
    loads.add(running);
    // `loads.delete` is false after the provider stopped the loads of its source.
    loadRef.current(source).then(
      (data) => {
        if (loads.delete(running)) dispatch({ type: 'loaded', key, version, data });
      },
      (error: unknown) => {
        if (loads.delete(running)) dispatch({ type: 'failed', key, version, kind: errorKind(error) });
      },
    );
  }, [needsLoad, version, source, key, dispatch, loads]);

  const { pollError, book, connectionLost } = state;
  const data = useMemo(
    () => dataOf<T>({ pollError, book, connectionLost }, entry),
    [pollError, book, connectionLost, entry],
  );
  // The banner shows only while a page shows data (HS-10). A layout effect: the banner and the
  // error state of a page without data never show in the same frame. Data in the frame of the
  // app, for example a link of the side menu, does not count: the page tells the state.
  const showsData = data.status === 'ready' && !inFrame;
  useLayoutEffect(() => {
    if (!showsData) return;
    dispatch({ type: 'shown', delta: 1 });
    return () => dispatch({ type: 'shown', delta: -1 });
  }, [showsData, dispatch]);
  return data;
}

/**
 * The data of one page, with its states and the reload after a change of the book.
 *
 * `key` names the data in the provider, for example "rules". Two different loads need two
 * different keys. `load` reads the data from the source: `(source) => source.rules()`.
 *
 * After a change of the book, the hook gives the old data until the new data is there: the page
 * shows no skeleton and keeps its search, its sort and its open row (HS-10, ST-7).
 *
 * `inFrame`: the hook belongs to the frame, not to a page, for example the name of the book in
 * the header. Its data does not count as "the page shows data", so the error banner and the error
 * state of a page never show together (HS-10, E-16).
 */
export function useBookData<T>(
  key: string,
  load: (source: DataSource) => Promise<T>,
  { inFrame = false }: { inFrame?: boolean } = {},
): BookData<T> {
  return useData(key, load, { follows: 'book', inFrame });
}

/**
 * The data of the working state of the book, for example the drafts of a plan (ADR 0013). The
 * same states as `useBookData`. The data loads again after a change of the working state and
 * after a change of the book.
 *
 * `inFrame`: the data shows in the frame of the app, for example as links of the side menu. Then
 * the error banner does not count it as data of the page (HS-10). Two hooks can use one key: the
 * provider loads the data one time.
 */
export function useWorkingData<T>(
  key: string,
  load: (source: DataSource) => Promise<T>,
  { inFrame = false }: { inFrame?: boolean } = {},
): BookData<T> {
  return useData(key, load, { follows: 'working', inFrame });
}

/** The result of a write: the result of the method, or the kind of its error. */
export type WriteResult<T> = { ok: true; value: T } | { ok: false; kind: ToolErrorKind };

/**
 * The function for a write of a page, for example a message for Claude:
 * `write((source) => source.sendMessage(text))`.
 *
 * After a write that worked, the provider asks for the versions at once: the data of
 * `useBookData` and `useWorkingData` loads again when the write changed it. The function does not
 * throw. A write without an answer (`noAnswer`) shows the error banner of the app (E-16). For
 * each kind of error, the page keeps the input of the end user and shows the error.
 */
export function useBookWrite(): <T>(action: (source: DataSource) => Promise<T>) => Promise<WriteResult<T>> {
  const { source, dispatch, refresh } = useBook();
  return useCallback(
    async <T,>(action: (source: DataSource) => Promise<T>): Promise<WriteResult<T>> => {
      let value: T;
      try {
        value = await action(source);
      } catch (error) {
        const kind = errorKind(error);
        if (kind === 'noAnswer') dispatch({ type: 'failed', kind });
        return { ok: false, kind };
      }
      // No wait: the caller can act at once, for example open an app after a click.
      void refresh();
      return { ok: true, value };
    },
    [source, dispatch, refresh],
  );
}

/**
 * True when the server gave no answer to the last call and the page shows data: the app shows
 * the error banner (E-16, HS-10). A page without data shows the error state and no banner.
 */
export function useConnectionLost(): boolean {
  const { state } = useBook();
  return state.connectionLost && state.shown > 0;
}
