// -----------------------------------------------------------------------------
// Scene triggers and the scene action of the Concept2 Logbook integration.
//
// Triggers (one event per transition, never a periodic snapshot):
//   - `workout_logged`     a new workout reached the Logbook (from ErgData,
//                          the PM5 USB stick, a third-party app or the web);
//   - `personal_best`      that workout is a standard piece (2,000 m, 30 min…)
//                          faster (or longer) than every earlier one of the
//                          same machine family, or the first of its kind;
//   - `milestone_reached`  the lifetime meters crossed a million, or the
//                          season meters a hundred thousand;
//   - `challenge_started`  a new Concept2 challenge opened (public list).
//
// The first reading is a baseline: it announces nothing, so neither the first
// start nor a restart replays the history. A workout whose day is more than
// two days before today is only remembered (a late upload of an old piece is
// not news); five workout events a reading at most. A scene action or a widget
// never fires an event.
// -----------------------------------------------------------------------------

import {
  familyOf,
  paceOf,
  pieceOf,
  better,
  newestFirst,
  challengeId,
  MILESTONE_STEP,
} from './concept2.js';
import { milestoneLevels } from './stats.js';
import { addDays } from './time.js';
import {
  t,
  machineLabel,
  pieceLabel,
  formatTenths,
  formatPace,
  formatMeters,
  paceUnit,
} from './i18n.js';
import { KEEP } from './store.js';

const TRIGGERS = {
  WORKOUT_LOGGED: 'workout_logged',
  PERSONAL_BEST: 'personal_best',
  MILESTONE_REACHED: 'milestone_reached',
  CHALLENGE_STARTED: 'challenge_started',
};
const SCENE_ACTIONS = { GET_SUMMARY: 'get_summary' };
const MAX_WORKOUT_EVENTS = 5;
const RECENT_DAYS = 2;

// The variables of each trigger, exactly as the manifest declares them.
const TRIGGER_VARIABLES = {
  workout_logged: [
    'user',
    'user_name',
    'workout_id',
    'machine',
    'machine_label',
    'workout_type',
    'date',
    'time_of_day',
    'distance',
    'duration_minutes',
    'time_text',
    'pace_seconds',
    'pace_text',
    'calories',
    'heart_rate',
    'stroke_rate',
    'drag_factor',
    'piece',
    'summary',
  ],
  personal_best: [
    'user',
    'user_name',
    'workout_id',
    'machine',
    'machine_label',
    'piece',
    'piece_label',
    'date',
    'distance',
    'time_text',
    'pace_text',
    'previous_text',
    'improvement_text',
    'first',
    'summary',
  ],
  milestone_reached: ['user', 'user_name', 'scope', 'meters', 'kilometers', 'season', 'summary'],
  challenge_started: ['challenge', 'name', 'start', 'end', 'description', 'link', 'summary'],
};

const ACTION_OUTPUTS = [
  'user_name',
  'last_machine',
  'last_date',
  'last_distance',
  'last_time_text',
  'last_pace_text',
  'last_calories',
  'last_heart_rate',
  'last_stroke_rate',
  'today_meters',
  'week_meters',
  'week_workouts',
  'month_meters',
  'season_meters',
  'lifetime_meters',
  'best_2000_text',
  'summary',
];

/**
 * @description The words of a workout: "RowErg · 5 000 m in 20:12.3 (2:01.2 /500 m)".
 * @param {object} result - The record.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function workoutText(result, language) {
  const pace = paceOf(result);
  return t('summaryWorkout', language, {
    machine: machineLabel(result.type, language),
    distance: formatMeters(result.distance, language),
    time: formatTenths(result.time),
    pace: pace === null ? '?' : `${formatPace(pace)} ${paceUnit(result.type)}`,
  });
}

/**
 * @description The payload of a workout_logged event.
 * @param {object} result - The record.
 * @param {object} context - `{ user, userName, language }`.
 * @returns {object} The flat data.
 */
function workoutData(result, { user, userName, language }) {
  const pace = paceOf(result);
  return {
    user,
    user_name: userName,
    workout_id: String(result.id),
    machine: familyOf(result.type),
    machine_label: machineLabel(result.type, language),
    workout_type: result.workoutType,
    date: result.day,
    time_of_day: result.clock ?? '',
    distance: result.distance,
    duration_minutes: Math.round((result.time / 600) * 100) / 100,
    time_text: formatTenths(result.time),
    pace_seconds: pace,
    pace_text: pace === null ? '' : formatPace(pace),
    calories: result.calories,
    heart_rate: result.heartRate,
    stroke_rate: result.strokeRate,
    drag_factor: result.dragFactor,
    piece: pieceOf(result) ?? '',
    summary: workoutText(result, language),
  };
}

/**
 * @description The personal best a new workout sets, if any.
 * @param {object} result - The new record.
 * @param {object[]} others - Every other record.
 * @returns {{ piece: string, previous: object|null }|null} The best.
 */
function bestOf(result, others) {
  const piece = pieceOf(result);
  if (!piece || result.distance <= 0 || result.time <= 0) {
    return null;
  }
  const family = familyOf(result.type);
  let previous = null;
  for (const other of others) {
    if (
      other.id !== result.id &&
      familyOf(other.type) === family &&
      pieceOf(other) === piece &&
      other.distance > 0 &&
      other.time > 0 &&
      (!previous || better(piece, other, previous))
    ) {
      previous = other;
    }
  }
  if (previous && !better(piece, result, previous)) {
    return null;
  }
  return { piece, previous };
}

/**
 * @description The payload of a personal_best event.
 * @param {object} result - The record.
 * @param {object} best - `{ piece, previous }`.
 * @param {object} context - `{ user, userName, language }`.
 * @returns {object} The flat data.
 */
function bestData(result, { piece, previous }, { user, userName, language }) {
  const pace = paceOf(result);
  const byDistance = piece.startsWith('d');
  const value = (record) =>
    byDistance ? formatTenths(record.time) : formatMeters(record.distance, language);
  let improvement = '';
  if (previous) {
    improvement = byDistance
      ? `-${formatTenths(previous.time - result.time)}`
      : `+${formatMeters(result.distance - previous.distance, language)}`;
  }
  const label = pieceLabel(piece, language);
  return {
    user,
    user_name: userName,
    workout_id: String(result.id),
    machine: familyOf(result.type),
    machine_label: machineLabel(result.type, language),
    piece,
    piece_label: label,
    date: result.day,
    distance: result.distance,
    time_text: formatTenths(result.time),
    pace_text: pace === null ? '' : formatPace(pace),
    previous_text: previous ? value(previous) : '',
    improvement_text: improvement,
    first: !previous,
    summary: t(previous ? 'summaryBest' : 'summaryFirstBest', language, {
      machine: machineLabel(result.type, language),
      piece: label,
      value: value(result),
      improvement,
    }),
  };
}

/**
 * @description What is new since the last reading.
 * @param {object} input - Input.
 * @param {object} input.data - The store data, results already merged.
 * @param {Set<number>} input.known - Ids kept before this reading.
 * @param {object} input.totals - The totals of today (stats.totals, all machines).
 * @param {string} input.today - 'YYYY-MM-DD'.
 * @param {object} input.context - `{ user, userName, language }`.
 * @returns {{ events: object[], seen: number[], baseline: boolean, milestones: object }} The events and the new memory.
 */
function detectEvents({ data, known, totals, today, context }) {
  const levels = milestoneLevels(totals.meters);
  const milestones = { ...levels, seasonNumber: totals.season };
  const allIds = () => newestFirst(data.results).map((result) => result.id);
  if (!data.baseline) {
    return {
      events: [],
      seen: allIds().slice(0, KEEP.seen),
      baseline: true,
      milestones,
    };
  }
  const events = [];
  const seen = new Set(data.seen);
  const oldest = addDays(today, -RECENT_DAYS);
  const fresh = newestFirst(
    data.results.filter((result) => !known.has(result.id) && !seen.has(result.id)),
  );
  let announced = 0;
  // Oldest first, so two new bests of a reading compare in the right order.
  for (const result of [...fresh].reverse()) {
    seen.add(result.id);
    if (result.day < oldest || result.day > today || announced >= MAX_WORKOUT_EVENTS) {
      continue;
    }
    announced += 1;
    events.push({ key: TRIGGERS.WORKOUT_LOGGED, data: workoutData(result, context) });
    const earlier = data.results.filter(
      (other) =>
        other.id !== result.id &&
        (known.has(other.id) || newestFirst([other, result])[0] === result),
    );
    const best = bestOf(result, earlier);
    if (best) {
      events.push({ key: TRIGGERS.PERSONAL_BEST, data: bestData(result, best, context) });
    }
  }
  const before = data.milestones;
  if (before) {
    if (levels.lifetime > before.lifetime && levels.lifetime > 0) {
      events.push({
        key: TRIGGERS.MILESTONE_REACHED,
        data: milestoneData('lifetime', levels.lifetime * MILESTONE_STEP.lifetime, totals, context),
      });
    }
    if (
      totals.season === before.seasonNumber &&
      levels.season > before.season &&
      levels.season > 0
    ) {
      events.push({
        key: TRIGGERS.MILESTONE_REACHED,
        data: milestoneData('season', levels.season * MILESTONE_STEP.season, totals, context),
      });
    }
  }
  // Keep the newest ids: older ones are known through the kept results.
  const keepIds = newestFirst(data.results.filter((result) => seen.has(result.id)))
    .map((result) => result.id)
    .slice(0, KEEP.seen);
  return { events, seen: keepIds, baseline: true, milestones };
}

/**
 * @description The payload of a milestone_reached event.
 * @param {string} scope - lifetime or season.
 * @param {number} meters - The milestone, in meters.
 * @param {object} totals - The totals.
 * @param {object} context - `{ user, userName, language }`.
 * @returns {object} The flat data.
 */
function milestoneData(scope, meters, totals, { user, userName, language }) {
  return {
    user,
    user_name: userName,
    scope,
    meters,
    kilometers: meters / 1000,
    season: totals.season,
    summary: t(scope === 'lifetime' ? 'summaryLifetime' : 'summarySeason', language, {
      name: userName,
      meters: formatMeters(meters, language),
      season: `${totals.season - 1}-${totals.season}`,
    }),
  };
}

/**
 * @description The challenges that just opened.
 * @param {object} input - Input.
 * @param {object[]} input.current - The current challenges (parsed).
 * @param {string[]} input.seen - The editions already known.
 * @param {boolean} input.baseline - Whether a list was read before.
 * @param {string} input.language - The language.
 * @returns {{ events: object[], seen: string[] }} The events and the memory.
 */
function detectChallenges({ current, seen, baseline, language }) {
  const known = new Set(seen);
  const events = [];
  for (const challenge of current) {
    const id = challengeId(challenge);
    if (known.has(id)) {
      continue;
    }
    known.add(id);
    if (baseline) {
      events.push({
        key: TRIGGERS.CHALLENGE_STARTED,
        data: {
          challenge: challenge.key,
          name: challenge.name,
          start: challenge.start,
          end: challenge.end,
          description: challenge.description,
          link: challenge.link ?? '',
          summary: t('summaryChallenge', language, {
            name: challenge.name,
            end: challenge.end,
            description: challenge.description,
          }).slice(0, 1000),
        },
      });
    }
  }
  return { events, seen: [...known].slice(-KEEP.challengesSeen) };
}

/**
 * @description The outputs of the get_summary scene action.
 * @param {object} snapshot - `{ last, totals, bests, name }`.
 * @param {object} options - `{ language }`.
 * @returns {object} The outputs (only the declared keys).
 */
function actionOutputs({ last, totals, bests, name }, { language }) {
  const pace = paceOf(last);
  const meters = totals?.meters ?? {};
  const best2k = bests?.get('rower:d2000') ?? null;
  return {
    user_name: name ?? '',
    last_machine: last ? machineLabel(last.type, language) : '',
    last_date: last?.day ?? '',
    last_distance: last?.distance ?? 0,
    last_time_text: last ? formatTenths(last.time) : '',
    last_pace_text: pace === null ? '' : `${formatPace(pace)} ${paceUnit(last.type)}`,
    last_calories: last?.calories ?? 0,
    last_heart_rate: last?.heartRate ?? 0,
    last_stroke_rate: last?.strokeRate ?? 0,
    today_meters: meters.today ?? 0,
    week_meters: meters.week ?? 0,
    week_workouts: totals?.weekWorkouts ?? 0,
    month_meters: meters.month ?? 0,
    season_meters: meters.season ?? 0,
    lifetime_meters: meters.lifetime ?? 0,
    best_2000_text: best2k ? formatTenths(best2k.time) : '',
    summary: last
      ? t('summaryAction', language, {
          workout: workoutText(last, language),
          week: formatMeters(meters.week ?? 0, language),
          season: formatMeters(meters.season ?? 0, language),
        })
      : t('summaryNothing', language),
  };
}

export {
  TRIGGERS,
  SCENE_ACTIONS,
  TRIGGER_VARIABLES,
  ACTION_OUTPUTS,
  MAX_WORKOUT_EVENTS,
  RECENT_DAYS,
  workoutText,
  workoutData,
  bestOf,
  bestData,
  detectEvents,
  detectChallenges,
  milestoneData,
  actionOutputs,
};
