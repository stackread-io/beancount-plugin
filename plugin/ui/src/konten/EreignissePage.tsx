// Page "Konten › Ereignisse" (PT-18) of the app "Haushaltsbuch": the `event` directives of the
// book as a timeline, the newest first. Put it into AppFrame (PT-11) as a child.
// EUI pages (read December 2026, CR-15, IM-1): components/display/timeline/ (the items are inside
// EuiTimeline, which has an aria-label; each item has an icon of the same size, 40 × 40 at
// maximum; iconAriaLabel for an icon with a meaning; one line of text is in EuiText),
// components/display/empty-prompt/ (a title in a heading element and a description; the vertical
// layout for 1 or 2 sentences), components/navigation/buttons/filter-group/ (EuiFilterButton with
// numFilters, hasActiveFilters and numActiveFilters; a filter with a list of values is the button
// of an EuiPopover with an EuiSelectable; isSelected with the icon chevronSingleDown sets
// aria-expanded), components/templates/page-template/ (a fully empty page uses
// EuiPageTemplate.EmptyPrompt without a page header), components/layout/page-header/,
// components/display/skeleton/, components/display/badge/.
// Rules: PG-1 and R8 of spec #133 (title and a description of one sentence that tells the
// difference to the journal), V-11 (the title is the menu label), TB-2 (the count line), PG-9
// (the newest first), F-8 and F-13 (date and count through format.ts), FL-9 (the filter "Art"
// near the content, with "Filter zurücksetzen"), PG-3 (the filter is in the hash:
// "#konten/ereignisse?art=Wohnort"), ST-1, ST-2, ST-3 and CR-10 (empty states: the book has no
// event, so the description tells what to do in the chat, without a button; no result of the
// filter), ST-4 (a skeleton while the data loads), CR-4, A-2 and A-10 (the icon has an
// accessible name, and the text tells the type), CR-13 and HS-7 (the badge "Testbuch" has the
// default color), AP-15 (no fixed value of a color or a space), E-15 (the state of a page without
// data keeps the page header).
// The page reads the book only through the data layer (ADR 0011, layer L6): `useBookData` with the
// loader of the report.
import { useMemo, useState } from 'react';
import {
  EuiBadge,
  EuiButton,
  EuiButtonEmpty,
  EuiContext,
  EuiEmptyPrompt,
  EuiFilterButton,
  EuiFilterGroup,
  EuiFlexGroup,
  EuiFlexItem,
  EuiPageTemplate,
  EuiPopover,
  EuiSelectable,
  EuiSkeletonRectangle,
  EuiSpacer,
  EuiText,
  EuiTimeline,
  type EuiSelectableOption,
  type EuiTimelineItemProps,
} from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import { useBookData } from '../data/BookData';
import { formatCount, formatDate } from '../format';
import { euiI18nMapping } from '../i18n';
import { LoadErrorBanner } from '../report/LoadErrorBanner';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import type { BookEvent } from '../report/types';

export const EREIGNISSE_HASH = '#konten/ereignisse';
/** The title of the page. It is also the label of its link in the side menu (V-11). */
export const EREIGNISSE_TITLE = 'Ereignisse';

const DESCRIPTION = 'Ereignisse sind Einträge mit Datum, die kein Geld bewegen, zum Beispiel ein Umzug.';
/** The parameter of the hash that holds the selected types. */
const TYPE_PARAM = 'art';

/** "5 Ereignisse", "1 Ereignis", and with a filter "2 von 5 Ereignissen" (TB-2, F-13). */
export function countLine(shown: number, total: number): string {
  if (shown === total) return `${formatCount(total)} ${total === 1 ? 'Ereignis' : 'Ereignisse'}`;
  return `${formatCount(shown)} von ${formatCount(total)} ${total === 1 ? 'Ereignis' : 'Ereignissen'}`;
}

/** The events with the newest first. Events of one day keep the order of the book (PG-9). */
export function newestFirst(events: readonly BookEvent[]): BookEvent[] {
  return events
    .map((event, index) => ({ event, index }))
    .sort((a, b) => b.event.date.localeCompare(a.event.date) || a.index - b.index)
    .map(({ event }) => event);
}

/** The types of the events in the order of the alphabet, each one time. */
export function eventTypes(events: readonly BookEvent[]): string[] {
  return [...new Set(events.map((event) => event.type))].sort((a, b) => a.localeCompare(b, 'de-AT'));
}

/** "?art=Wohnort&art=Arbeitgeber" → the selected types. No parameter: no filter. */
export function parseTypes(subPath?: string): string[] {
  const queryStart = (subPath ?? '').indexOf('?');
  if (queryStart < 0) return [];
  const values = new URLSearchParams((subPath ?? '').slice(queryStart)).getAll(TYPE_PARAM);
  return [...new Set(values.filter((value) => value !== ''))];
}

/** The hash of the page with the selected types. Without a type, the hash has no query (PG-3). */
export function ereignisseHash(types: readonly string[] = []): string {
  if (types.length === 0) return EREIGNISSE_HASH;
  const query = new URLSearchParams(types.map((type) => [TYPE_PARAM, type]));
  return `${EREIGNISSE_HASH}?${query.toString()}`;
}

export interface EreignissePageProps {
  /** The part of the hash after "#konten/ereignisse": the query with the filter "Art". */
  subPath?: string;
  /** Called with the new hash when the user changes the filter. Default: it sets `location.hash`. */
  onNavigate?: (hash: string) => void;
}

export function EreignissePage({
  subPath,
  onNavigate = (hash) => {
    window.location.hash = hash;
  },
}: EreignissePageProps) {
  const report = useBookData(REPORT_KEY, loadReportData);
  const data = report.status === 'ready' ? report.data : null;
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Each book of the data has the events of all years. The newest book has the newest events.
  const events = useMemo(() => {
    const newestBook = [...(data?.books ?? [])].sort((a, b) => b.year - a.year)[0];
    return newestFirst(newestBook?.events ?? []);
  }, [data]);
  const types = useMemo(() => eventTypes(events), [events]);
  const selected = useMemo(() => parseTypes(subPath), [subPath]);

  if (hasNoData(report)) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={EREIGNISSE_TITLE} description={DESCRIPTION} />
        <PageState state={report} />
      </>
    );
  }
  if (!data) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={EREIGNISSE_TITLE} description={DESCRIPTION} />
        <EuiPageTemplate.Section>
          <EuiContext i18n={{ mapping: euiI18nMapping }}>
            <EuiSkeletonRectangle isLoading contentAriaLabel={EREIGNISSE_TITLE} width="100%" height={240} borderRadius="m" />
          </EuiContext>
        </EuiPageTemplate.Section>
      </>
    );
  }

  // A load error gives the demo household, which has events: this state has no error banner.
  // ST-3: the whole page is empty, so the empty state replaces the page header and the content.
  // ST-2: only the chat can add an event, so the empty state has no button.
  if (events.length === 0) {
    return (
      <EuiPageTemplate.EmptyPrompt
        title={<h2>Noch keine Ereignisse</h2>}
        body={<p>Sag im Chat, was sich geändert hat, zum Beispiel „Ich bin am 1. März nach Graz gezogen.“</p>}
      />
    );
  }

  const shown = selected.length === 0 ? events : events.filter((event) => selected.includes(event.type));
  const resetFilter = () => onNavigate(ereignisseHash());
  const options: EuiSelectableOption[] = types.map((type) => ({
    key: type,
    label: type,
    checked: selected.includes(type) ? 'on' : undefined,
  }));
  const activeCount = options.filter((option) => option.checked === 'on').length;

  // CR-4, A-10: each item has the same icon. Its accessible name is "Ereignis"; the text of the
  // item tells the type.
  const items: EuiTimelineItemProps[] = shown.map((event) => ({
    icon: 'calendar',
    iconAriaLabel: 'Ereignis',
    verticalAlign: 'center',
    children: (
      <EuiText size="s">
        <p>
          {formatDate(event.date)} · <strong>{event.type}</strong>: {event.description}
        </p>
      </EuiText>
    ),
  }));

  return (
    <>
      <EuiPageTemplate.Header
        pageTitle={EREIGNISSE_TITLE}
        description={DESCRIPTION}
        rightSideItems={data.isDemo ? [<EuiBadge key="demo">Testbuch</EuiBadge>] : []}
      />
      <EuiPageTemplate.Section>
        {data.loadError && <LoadErrorBanner error={data.loadError} shownBy="die Seite" />}
        {/* FL-9: a filter needs 2 types or more. A filter of the hash always shows its reset. */}
        {(types.length > 1 || selected.length > 0) && (
          <>
            <EuiFlexGroup gutterSize="s" alignItems="center" responsive={false} wrap>
              {types.length > 1 && (
                <EuiFlexItem grow={false}>
                  <EuiFilterGroup>
                    <EuiPopover
                      isOpen={isFilterOpen}
                      closePopover={() => setIsFilterOpen(false)}
                      panelPaddingSize="none"
                      button={
                        <EuiFilterButton
                          iconType="chevronSingleDown"
                          iconSide="right"
                          onClick={() => setIsFilterOpen((open) => !open)}
                          isSelected={isFilterOpen}
                          numFilters={types.length}
                          hasActiveFilters={activeCount > 0}
                          numActiveFilters={activeCount}
                        >
                          Art
                        </EuiFilterButton>
                      }
                    >
                      <EuiSelectable
                        aria-label="Art"
                        listProps={{ isVirtualized: false }}
                        options={options}
                        onChange={(next) =>
                          onNavigate(
                            ereignisseHash(next.filter((option) => option.checked === 'on').map((option) => option.label)),
                          )
                        }
                      >
                        {(list) => <div style={{ minWidth: '14em' }} /* ui-standard-ignore: IM-2 c: the types of the events in the filter list do not wrap at 14em */>{list}</div>}
                      </EuiSelectable>
                    </EuiPopover>
                  </EuiFilterGroup>
                </EuiFlexItem>
              )}
              {selected.length > 0 && (
                <EuiFlexItem grow={false}>
                  <EuiButtonEmpty size="s" onClick={resetFilter}>
                    Filter zurücksetzen
                  </EuiButtonEmpty>
                </EuiFlexItem>
              )}
            </EuiFlexGroup>
            <EuiSpacer size="m" />
          </>
        )}
        {shown.length === 0 ? (
          <EuiEmptyPrompt
            titleSize="xs"
            title={<h2>Keine Ereignisse gefunden</h2>}
            body={<p>Kein Ereignis passt zum Filter.</p>}
            actions={<EuiButton onClick={resetFilter}>Filter zurücksetzen</EuiButton>}
          />
        ) : (
          <>
            <EuiText size="s">
              <p>{countLine(shown.length, events.length)}</p>
            </EuiText>
            <EuiSpacer size="m" />
            <EuiTimeline items={items} gutterSize="m" aria-label="Ereignisse, die neuesten zuerst" />
          </>
        )}
      </EuiPageTemplate.Section>
    </>
  );
}
