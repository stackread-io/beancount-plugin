// Demo data of the catalog page "Zeitverlauf" (PT-12): four charts of an invented household.
// No EUI component and no real book data. The values are invented.
import type { TimePoint } from '../chart/TimeChart';

/** The day of the demo: the last booked day. The values after it are expected. */
export const DEMO_TODAY = '2026-12-12';
/** The overdraft limit of the current account, in euro. */
export const DEMO_OVERDRAFT_LIMIT = -1000;

const pad = (n: number): string => String(n).padStart(2, '0');

/** Each ISO date from the first to the last day, both included. */
function days(from: string, to: string): string[] {
  const result: string[] = [];
  const end = Date.parse(`${to}T00:00:00Z`);
  for (let time = Date.parse(`${from}T00:00:00Z`); time <= end; time += 86_400_000) {
    result.push(new Date(time).toISOString().slice(0, 10));
  }
  return result;
}

// Payments of the current account on a day of each month, in euro.
const MONTHLY_PAYMENTS: { day: number; amount: number }[] = [
  { day: 1, amount: 2700 }, // salary
  { day: 3, amount: -1150 }, // rent
  { day: 10, amount: -320 }, // loan
  { day: 20, amount: -180 }, // energy
];
// Single payments, in euro.
const SINGLE_PAYMENTS: Record<string, number> = {
  '2026-12-18': -620, // presents
  '2027-02-10': -450, // repair
  '2027-03-15': -840, // insurance
};
// Variable spending of each day in a cycle of 10 days, in euro.
const DAILY_SPENDING = [42, 18, 0, 65, 31, 0, 27, 54, 12, 38];

/** The balance of the current account on each day, October 2026–March 2027. */
export const DEMO_BALANCE: TimePoint[] = (() => {
  let balance = 50;
  return days('2026-10-01', '2027-03-31').map((date, index) => {
    const day = Number(date.slice(8, 10));
    for (const payment of MONTHLY_PAYMENTS) if (payment.day === day) balance += payment.amount;
    balance += SINGLE_PAYMENTS[date] ?? 0;
    balance -= DAILY_SPENDING[index % DAILY_SPENDING.length];
    return { date, value: balance };
  });
})();

/** The lowest expected balance and its date. */
export const DEMO_BALANCE_LOW: TimePoint = DEMO_BALANCE.filter((point) => point.date > DEMO_TODAY).reduce(
  (low, point) => (point.value < low.value ? point : low),
);

// Spending on food on each day of November 2026, in euro.
const FOOD_SPENDING = [
  28, 41, 0, 36, 52, 19, 44, 31, 0, 47, 38, 25, 60, 33, 0,
  72, 64, 40, 22, 58, 0, 35, 49, 30, 27, 0, 61, 44, 38, 18,
];

/** Spending on food on each day of November 2026. */
export const DEMO_FOOD_DAILY: TimePoint[] = FOOD_SPENDING.map((value, index) => ({
  date: `2026-11-${pad(index + 1)}`,
  value,
}));

/** The average of the last 7 days (fewer at the start of the month), in whole euros. */
export const DEMO_FOOD_AVERAGE: TimePoint[] = FOOD_SPENDING.map((_, index) => {
  const window = FOOD_SPENDING.slice(Math.max(0, index - 6), index + 1);
  return { date: `2026-11-${pad(index + 1)}`, value: Math.round(window.reduce((a, b) => a + b, 0) / window.length) };
});

/** The budget for leisure per month, in euro. */
export const DEMO_LEISURE_BUDGET = 150;

/** Spending on leisure per month, Jänner–November 2026. */
export const DEMO_LEISURE: TimePoint[] = [118, 96, 172, 141, 205, 133, 188, 164, 122, 139, 128].map((value, index) => ({
  date: `2026-${pad(index + 1)}`,
  value,
}));

/** The budget for all expenses per month, in euro. */
export const DEMO_MONTH_BUDGET = 2400;

/** All expenses per month, Jänner–Dezember 2026. December is expected (from DEMO_TODAY on). */
export const DEMO_EXPENSES: TimePoint[] = [
  2210, 2050, 2640, 2330, 2290, 2710, 2380, 2190, 2350, 2812, 2470, 2520,
].map((value, index) => ({ date: `2026-${pad(index + 1)}`, value }));

/** The number of categories over their budget in each month over the budget of all expenses. */
export const DEMO_OVERRUNS: { month: string; categories: number }[] = [
  { month: '2026-03', categories: 3 },
  { month: '2026-06', categories: 4 },
  { month: '2026-10', categories: 8 },
  { month: '2026-11', categories: 2 },
];
