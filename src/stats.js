// -----------------------------------------------------------------------------
// Totals of the kept results (pure functions).
//
// Days are the local days of the Logbook (the end of each workout, as the
// monitor wrote it) compared with "today" in the timezone of Gladys: the two
// agree as long as the rower and Gladys live in the same timezone. Weeks
// start on Monday (ISO). Meters are work meters, rest excluded, like the
// Logbook counts them.
// -----------------------------------------------------------------------------

import { addDays } from './time.js';
import { seasonOf, ofFamily, MILESTONE_STEP } from './concept2.js';

/**
 * @description The Monday of the week of a day.
 * @param {string} day - 'YYYY-MM-DD'.
 * @returns {string} 'YYYY-MM-DD'.
 * @example
 * mondayOf('2026-12-05'); // -> '2026-11-30'
 */
function mondayOf(day) {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

/**
 * @description The totals of the kept results.
 * @param {object[]} results - The records.
 * @param {string} today - 'YYYY-MM-DD'.
 * @param {string} [family] - rower, skierg, bike, other or all.
 * @returns {object} Meters `{ today, week, month, season, lifetime }`, the
 * workouts of the week and of the season, the season number.
 */
function totals(results, today, family = 'all') {
  const monday = mondayOf(today);
  const month = today.slice(0, 7);
  const season = seasonOf(today);
  const sum = { today: 0, week: 0, month: 0, season: 0, lifetime: 0 };
  let weekWorkouts = 0;
  let seasonWorkouts = 0;
  for (const result of results) {
    if (!ofFamily(result, family) || result.day > today) {
      continue;
    }
    sum.lifetime += result.distance;
    if (seasonOf(result.day) === season) {
      sum.season += result.distance;
      seasonWorkouts += 1;
    }
    if (result.day.slice(0, 7) === month) {
      sum.month += result.distance;
    }
    if (result.day >= monday) {
      sum.week += result.distance;
      weekWorkouts += 1;
    }
    if (result.day === today) {
      sum.today += result.distance;
    }
  }
  return { meters: sum, weekWorkouts, seasonWorkouts, season };
}

/**
 * @description The meters of each of the last weeks.
 * @param {object[]} results - The records.
 * @param {string} today - 'YYYY-MM-DD'.
 * @param {number} weeks - How many weeks, the current one included.
 * @param {string} [family] - rower, skierg, bike, other or all.
 * @returns {{ monday: string, meters: number, workouts: number }[]} Oldest first.
 */
function weeklyMeters(results, today, weeks, family = 'all') {
  const current = mondayOf(today);
  const list = Array.from({ length: weeks }, (_, index) => ({
    monday: addDays(current, (index - weeks + 1) * 7),
    meters: 0,
    workouts: 0,
  }));
  const byMonday = new Map(list.map((week) => [week.monday, week]));
  for (const result of results) {
    if (!ofFamily(result, family) || result.day > today) {
      continue;
    }
    const week = byMonday.get(mondayOf(result.day));
    if (week) {
      week.meters += result.distance;
      week.workouts += 1;
    }
  }
  return list;
}

/**
 * @description The milestone levels reached by meter totals.
 * @param {object} meters - `{ season, lifetime }`.
 * @returns {{ lifetime: number, season: number }} How many steps each total crossed.
 */
function milestoneLevels(meters) {
  return {
    lifetime: Math.floor(meters.lifetime / MILESTONE_STEP.lifetime),
    season: Math.floor(meters.season / MILESTONE_STEP.season),
  };
}

export { mondayOf, totals, weeklyMeters, milestoneLevels };
