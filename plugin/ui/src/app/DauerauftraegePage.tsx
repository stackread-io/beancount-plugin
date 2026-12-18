// The page "Daueraufträge" of the app "Haushaltsbuch": the schedules of the book in a list (PT-10)
// with the status of the next payment (PT-4).
// The page reads the book only through the data layer (ADR 0011, layer L6): no fetch and no tool
// name here. It makes its rows from the data of the book (src/app/dauerauftraege.ts).
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab (the loading state, the error state and the content keep the same page header; a
// fully empty page shows only the empty prompt), components/display/callout/ (`size="s"`, a title,
// the text in a paragraph; the color `primary` for information), components/tables/basic/ and
// components/display/badge/ (through ListTable), components/display/empty-prompt/ (through
// ListPage), components/display/skeleton/ (ListTable shows one skeleton for the list).
// Rules: spec #136 R6 to R10 and Q9 (the callout "Aus den Buchungen erkannt" between the page
// header and the list when the book has no schedule; a callout with `size="s"` and a title), F-7 (no-break
// space in "4 Monaten"), ST-4 (a skeleton for the first load), HS-10 and ST-7 (after a change of
// the book the list shows the new schedules without a skeleton and without a toast), E-15 (the
// error state keeps the page header), spec #71 Q7 (no write action).
import { useMemo } from 'react';
import { EuiCallOut, EuiPageTemplate } from '@elastic/eui';
import { useBookData } from '../data/BookData';
import type { DataSource } from '../data/DataSource';
import { NBSP } from '../format';
import { ListPage } from '../list/ListPage';
import { dauerauftraegeConfig, isFound, scheduleRows } from './dauerauftraege';
import { hasNoData, PageState } from './PageState';

/** The hash of the page (spec #136, ADR 0010). */
export const DAUERAUFTRAEGE_HASH = '#einstellungen/dauerauftraege';

/** The months in which `list_schedules` finds a monthly payment: `MONTHS_TO_FIND` of reportbook.py. */
export const MONTHS_TO_FIND = 4;

export const FOUND_TITLE = 'Aus den Buchungen erkannt';
export const FOUND_BODY =
  'Das Haushaltsbuch hat keine Daueraufträge. Diese Liste zeigt Zahlungen, die sich in den letzten ' +
  `${MONTHS_TO_FIND}${NBSP}Monaten jeden Monat wiederholt haben. Frag im Chat, wenn du einen Dauerauftrag ` +
  'ins Haushaltsbuch schreiben willst.';

const loadSchedules = (source: DataSource) => source.schedules();

export function DauerauftraegePage() {
  const schedules = useBookData('schedules', loadSchedules);
  const rows = useMemo(() => (schedules.status === 'ready' ? scheduleRows(schedules.data) : []), [schedules]);
  const found = schedules.status === 'ready' && isFound(schedules.data);

  if (hasNoData(schedules)) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={dauerauftraegeConfig.title} description={dauerauftraegeConfig.description} />
        <PageState state={schedules} />
      </>
    );
  }
  return (
    <ListPage
      config={dauerauftraegeConfig}
      items={rows}
      isLoading={schedules.status === 'loading'}
      callout={
        found ? (
          <EuiCallOut size="s" title={FOUND_TITLE} iconType="iInCircle">
            <p>{FOUND_BODY}</p>
          </EuiCallOut>
        ) : undefined
      }
    />
  );
}
