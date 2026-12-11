// Demo data of the catalog page "Ereignis" (PT-9): spending on food against the plan, November 2026.
// No EUI component and no real book data. The values are invented.
import type { ThresholdPoint } from '../event/ThresholdChart';

/** The plan for food in November 2026, in euro. */
export const DEMO_PLAN = 600;

// Spending on food on each day of November 2026, in euro.
const DAILY_SPENDING = [
  28, 41, 0, 36, 52, 19, 44, 31, 0, 47, 38, 25, 60, 33, 0,
  72, 64, 40, 22, 58, 0, 35, 49, 30, 27, 0, 61, 44, 38, 18,
];

/** The sum of the spending up to each day: the actual series of the chart. */
export const DEMO_SPENDING: ThresholdPoint[] = (() => {
  let sum = 0;
  return DAILY_SPENDING.map((amount, index) => {
    sum += amount;
    return { date: `2026-11-${String(index + 1).padStart(2, '0')}`, value: sum };
  });
})();

/** The actual spending of the month. */
export const DEMO_ACTUAL = DEMO_SPENDING[DEMO_SPENDING.length - 1].value;

/** The first day with a sum above the plan. */
export const DEMO_OVERRUN_DATE = DEMO_SPENDING.find((point) => point.value > DEMO_PLAN)!.date;

/** Earlier overruns of the plan for food. */
export const DEMO_HISTORY = [
  { id: '2026-07', month: '2026-07', overrun: 85 },
  { id: '2026-03', month: '2026-03', overrun: 140 },
];
