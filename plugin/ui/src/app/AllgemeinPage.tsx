// The page "Einstellungen > Allgemein" of the app "Haushaltsbuch": the facts of the open book and
// the name of the user, read only (spec #136, R1 to R3, Q2, Q5, Q6, Q16; ADR 0015). Pattern PT-15,
// variant A: one panel for each group of facts.
// The page reads the book only through the data layer (ADR 0011, layer L6): no fetch and no tool
// name here.
// EUI pages (EUI 124.0.0, read December 2026 in the docs source, CR-15, IM-1):
// components/templates/page-template/ (the loading state, the error state and the content keep
// the same page header), components/containers/panel/ (`hasBorder`, no panel inside a panel),
// components/display/description-list/ (`type="responsiveColumn"` returns to rows on a small
// screen, `columnWidths`), utilities/copy/ (`textToCopy`, `beforeMessage`, `afterMessage`, the
// render prop gives the copy function), components/display/code/ (a path and a slash command),
// components/display/tooltip/ (EuiCopy shows its message in a tooltip),
// components/display/skeleton/ (the first load).
// Rules: PT-15, PG-1 and BU-4 (page header with one sentence, no primary action), ST-2 (the chat
// action in a sentence, no button), P-2 and V-11 (the header does not repeat), H-16 and H-20c (a
// hint under a value only for the source of the location), A-11 (the icon button has an
// accessible name and a tooltip), L-22 (a slash command in code format inside the sentence), F-1
// and F-13 (counts), F-7 and F-8 (dates, date and time), ST-4 (a skeleton for the first load),
// E-15 (the error state keeps the page header), spec #71 Q7 (no write action).
import { Fragment, type ReactNode } from 'react';
import {
  EuiButtonIcon,
  EuiCode,
  EuiCopy,
  EuiDescriptionList,
  EuiFlexGroup,
  EuiFlexItem,
  EuiPageTemplate,
  EuiPanel,
  EuiSkeletonText,
  EuiSpacer,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import { useBookData } from '../data/BookData';
import type { BookInfo, DataSource } from '../data/DataSource';
import { formatCount, formatDate, formatDateTime } from '../format';
import { hasNoData, PageState } from './PageState';

export const ALLGEMEIN_HASH = '#einstellungen/allgemein';
export const ALLGEMEIN_TITLE = 'Allgemein';
export const ALLGEMEIN_DESCRIPTION = 'Diese Seite zeigt, welches Haushaltsbuch offen ist und wo seine Dateien liegen.';

/** The key of the facts of the book in the data layer. The header of the app reads the same key. */
export const BOOK_INFO_KEY = 'bookInfo';
export const loadBookInfo = (source: DataSource) => source.bookInfo();

export const COPY_PATH_LABEL = 'Pfad kopieren';
export const PATH_COPIED = 'Pfad kopiert';
export const NO_NAME = 'Kein Name';

/** The hint under the location: what chose it (H-20c). */
export const SOURCE_HINT: Record<BookInfo['locationSource'], string> = {
  env: 'Die Umgebungsvariable BEANCOUNT_BOOK legt diesen Ort fest.',
  config: 'Du hast diesen Ort im Chat festgelegt.',
  default: 'Das ist der Standardort des Plugins.',
};

export const USER_CHAT = {
  withName: 'Einen anderen Namen gibst du im Chat an, zum Beispiel: „Nenn mich Sam.“',
  withoutName: 'Das Haushaltsbuch kennt deinen Namen noch nicht. Sag ihn im Chat, zum Beispiel: „Nenn mich Alex.“',
} as const;

// The names of the currencies that a household book uses. Another currency shows its ISO code.
const CURRENCY_NAMES: Record<string, string> = { EUR: 'Euro', CHF: 'Schweizer Franken', USD: 'US-Dollar' };

/** "Euro (EUR)"; a currency without a name: "SEK"; no currency: "–". */
export function currencyText(code: string): string {
  if (!code) return '–';
  const name = CURRENCY_NAMES[code];
  return name ? `${name} (${code})` : code;
}

const dateOrDash = (value: string | null) => (value ? formatDate(value) : '–');

/** The path with a copy button after it. The button has an accessible name and a tooltip (A-11). */
function PathWithCopy({ path }: { path: string }) {
  return (
    <EuiFlexGroup gutterSize="xs" alignItems="center" responsive={false} wrap>
      <EuiFlexItem grow={false}>
        {/* A long path breaks at any character (IM-2: the EUI utility class, no custom CSS). */}
        <EuiCode className="eui-textBreakAll">{path}</EuiCode>
      </EuiFlexItem>
      <EuiFlexItem grow={false}>
        <EuiCopy textToCopy={path} beforeMessage={COPY_PATH_LABEL} afterMessage={PATH_COPIED}>
          {(copy) => <EuiButtonIcon iconType="copy" onClick={copy} aria-label={COPY_PATH_LABEL} />}
        </EuiCopy>
      </EuiFlexItem>
    </EuiFlexGroup>
  );
}

interface Fact {
  title: string;
  value: NonNullable<ReactNode>;
  /** A fact about the value, for example its source (H-20c). */
  hint?: string;
}

interface Group {
  title: string;
  facts: Fact[];
  /** One sentence with the chat action that changes the group (ST-2). Not set: no chat action. */
  chat?: ReactNode;
}

function groups(info: BookInfo): Group[] {
  return [
    {
      title: 'Haushaltsbuch',
      facts: [
        { title: 'Name', value: info.title ?? NO_NAME },
        { title: 'Ort', value: <PathWithCopy path={info.location} />, hint: SOURCE_HINT[info.locationSource] },
        { title: 'Währung', value: currencyText(info.currency) },
      ],
      chat: (
        <>
          Einen anderen Ort legst du im Chat mit <EuiCode>/beancount:location</EuiCode> fest. Einen neuen Namen gibst du
          dem Haushaltsbuch im Chat.
        </>
      ),
    },
    {
      title: 'Inhalt',
      facts: [
        { title: 'Konten', value: formatCount(info.accounts) },
        { title: 'Buchungen', value: formatCount(info.transactions) },
        { title: 'Erste Buchung', value: dateOrDash(info.firstDate) },
        { title: 'Letzte Buchung', value: dateOrDash(info.lastDate) },
        { title: 'Letzte Änderung', value: info.lastChange ? formatDateTime(info.lastChange) : '–' },
      ],
    },
    {
      title: 'Benutzer',
      facts: [{ title: 'Name', value: info.user ?? NO_NAME }],
      chat: info.user ? USER_CHAT.withName : USER_CHAT.withoutName,
    },
  ];
}

function GroupPanel({ group }: { group: Group }) {
  return (
    <EuiPanel hasBorder paddingSize="l">
      {/* PG-16, D-6a: a panel title on a page without section headings is h2 at size xs. */}
      <EuiTitle size="xs">
        <h2>{group.title}</h2>
      </EuiTitle>
      <EuiSpacer size="m" />
      <EuiDescriptionList
        type="responsiveColumn"
        columnWidths={[1, 3]}
        rowGutterSize="m"
        listItems={group.facts.map((fact) => ({
          title: fact.title,
          description: fact.hint ? (
            <>
              {fact.value}
              <EuiText size="xs" color="subdued">
                <p>{fact.hint}</p>
              </EuiText>
            </>
          ) : (
            fact.value
          ),
        }))}
      />
      {group.chat && (
        <>
          <EuiSpacer size="m" />
          <EuiText size="s" color="subdued">
            <p>{group.chat}</p>
          </EuiText>
        </>
      )}
    </EuiPanel>
  );
}

export function AllgemeinPage() {
  const info = useBookData(BOOK_INFO_KEY, loadBookInfo);
  const header = <EuiPageTemplate.Header pageTitle={ALLGEMEIN_TITLE} description={ALLGEMEIN_DESCRIPTION} />;

  if (hasNoData(info)) {
    return (
      <>
        {header}
        <PageState state={info} />
      </>
    );
  }
  return (
    <>
      {header}
      <EuiPageTemplate.Section restrictWidth={880}>
        {info.status === 'loading' ? (
          <EuiPanel hasBorder paddingSize="l">
            <EuiSkeletonText lines={6} isLoading contentAriaLabel={ALLGEMEIN_TITLE} />
          </EuiPanel>
        ) : (
          groups(info.data).map((group, index) => (
            <Fragment key={group.title}>
              {index > 0 && <EuiSpacer size="l" />}
              <GroupPanel group={group} />
            </Fragment>
          ))
        )}
      </EuiPageTemplate.Section>
    </>
  );
}
